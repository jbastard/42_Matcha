import { Router } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import type { Me } from '@matcha/shared/api/me.ts';
import { validatePasswordChange } from '@matcha/shared/validation.ts';
import { apiError, businessFailure, type ApiHandler } from './api.ts';
import type { Config } from './config.ts';
import type { Db } from './db.ts';
import type { Logger } from './logger.ts';
import { hashPassword, passwordPolicyViolation, verifyAgainstDummy, verifyPassword } from './password.ts';
import type { createRateLimiter } from './rate-limit.ts';
import { requireAuth } from './session-middleware.ts';
import { deleteSessionsOf } from './sessions.ts';
import { findAccount, findPasswordContext, findPasswordHash, replacePassword } from './users.ts';

const SENSITIVE_ACCOUNT_WINDOW_MS = 15 * 60_000;

type MeDeps = {
  config: Config;
  db: Db;
  logger: Logger;
  limitRate: ReturnType<typeof createRateLimiter>;
};

export async function meOf(db: Db, userId: string): Promise<Me | null> {
  const account = await findAccount(db, userId);
  if (account === null) return null;
  return {
    ...account,
    profile: {
      gender: null,
      interestedIn: ['man', 'woman'],
      biography: null,
      birthDate: null,
      tags: [],
      photos: [],
      location: null,
      popularityScore: 0,
    },
    profileComplete: false,
  };
}

export function createMeRouter({ config, db, logger, limitRate }: MeDeps): Router {
  const router = Router();

  const limitSensitiveAccount = limitRate({
    limit: config.rateLimits.sensitiveAccount,
    windowMs: SENSITIVE_ACCOUNT_WINDOW_MS,
    key: (req) => (req.session ? `sensitive|${req.session.user.id}` : ipKeyGenerator(req.ip ?? '')),
  });

  const read: ApiHandler<'GET /api/me'> = async (req, res) => {
    const me = req.session ? await meOf(db, req.session.user.id) : null;
    if (me === null) {
      res.status(401).json(apiError('unauthenticated', 'You need to log in.'));
      return;
    }
    res.json(me);
  };

  const changePassword: ApiHandler<'PUT /api/me/password'> = async (req, res) => {
    const session = req.session;
    if (!session) return;
    const parsed = validatePasswordChange(req.body);
    if (!parsed.ok) {
      const { newPassword, ...protocolFields } = parsed.fields;
      if (Object.keys(protocolFields).length > 0 || typeof (req.body as { newPassword?: unknown } | undefined)?.newPassword !== 'string') {
        res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      } else {
        res.json(businessFailure('validation_failed', 'Some fields need your attention.', { newPassword }));
      }
      return;
    }
    const { currentPassword, newPassword } = parsed.value;
    const currentHash = await findPasswordHash(db, session.user.id);
    if (currentHash === null) {
      await verifyAgainstDummy(currentPassword);
      res.json(businessFailure('password_required', 'Set a password first.'));
      return;
    }
    if (!(await verifyPassword(currentHash, currentPassword))) {
      logger.info('Failed password check', { route: 'PUT /api/me/password', username: session.user.username, ip: req.ip });
      res.json(businessFailure('wrong_password', 'The current password is wrong.', { currentPassword: 'This password is wrong.' }));
      return;
    }
    const context = await findPasswordContext(db, session.user.id);
    const violation = context && passwordPolicyViolation(newPassword, context);
    if (violation) {
      res.json(businessFailure('validation_failed', 'Some fields need your attention.', { newPassword: violation }));
      return;
    }
    const newHash = await hashPassword(newPassword);
    await db.transaction(async (tx) => {
      await replacePassword(tx, session.user.id, newHash);
      await deleteSessionsOf(tx, session.user.id, session.token);
    });
    res.json({ ok: true });
  };

  router.get('/', requireAuth, read);
  router.put('/password', requireAuth, limitSensitiveAccount, changePassword);
  return router;
}
