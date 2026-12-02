import { Router } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import type { Me } from '@matcha/shared/api/me.ts';
import { validateDeleteAccount, validateEmailChange, validatePasswordChange } from '@matcha/shared/validation.ts';
import { apiError, businessFailure, type ApiHandler } from './api.ts';
import type { Config } from './config.ts';
import { now } from './clock.ts';
import type { Db } from './db.ts';
import type { Logger } from './logger.ts';
import type { Mailer } from './mailer.ts';
import { deleteTokensOf, issueToken } from './one-time-tokens.ts';
import { hashPassword, passwordPolicyViolation, verifyAgainstDummy, verifyPassword } from './password.ts';
import type { createRateLimiter } from './rate-limit.ts';
import { clearSessionCookie, requireAuth } from './session-middleware.ts';
import { deleteSessionsOf } from './sessions.ts';
import { generateToken } from './tokens.ts';
import { deleteUser, findAccount, findByEmail, findPasswordContext, findPasswordHash, replacePassword, setPendingEmail } from './users.ts';

const SENSITIVE_ACCOUNT_WINDOW_MS = 15 * 60_000;
const HOUR_MS = 3_600_000;
const EMAIL_CHANGE_TOKEN_TTL_MS = 24 * HOUR_MS;

type MeDeps = {
  config: Config;
  db: Db;
  logger: Logger;
  mailer: Mailer;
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

export function createMeRouter({ config, db, logger, mailer, limitRate }: MeDeps): Router {
  const router = Router();

  const limitSensitiveAccount = limitRate({
    limit: config.rateLimits.sensitiveAccount,
    windowMs: SENSITIVE_ACCOUNT_WINDOW_MS,
    key: (req) => (req.session ? `sensitive|${req.session.user.id}` : ipKeyGenerator(req.ip ?? '')),
  });

  const limitEmailChange = limitRate({
    limit: config.rateLimits.emailChange,
    windowMs: HOUR_MS,
    key: (req) => (req.session ? `email-change|${req.session.user.id}` : ipKeyGenerator(req.ip ?? '')),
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

  const changeEmail: ApiHandler<'PUT /api/me/email'> = async (req, res) => {
    const session = req.session;
    if (!session) return;
    const parsed = validateEmailChange(req.body);
    if (!parsed.ok) {
      res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      return;
    }
    const { email, currentPassword } = parsed.value;
    const currentHash = await findPasswordHash(db, session.user.id);
    if (currentHash === null) {
      await verifyAgainstDummy(currentPassword);
      res.json(businessFailure('password_required', 'Set a password first.'));
      return;
    }
    if (!(await verifyPassword(currentHash, currentPassword))) {
      logger.info('Failed password check', { route: 'PUT /api/me/email', username: session.user.username, ip: req.ip });
      res.json(businessFailure('wrong_password', 'The current password is wrong.', { currentPassword: 'This password is wrong.' }));
      return;
    }
    if ((await findByEmail(db, email)) !== null) {
      res.json(businessFailure('validation_failed', 'Some fields need your attention.', { email: 'This email is already registered.' }));
      return;
    }
    const token = generateToken();
    await db.transaction(async (tx) => {
      await setPendingEmail(tx, session.user.id, email);
      await issueToken(tx, {
        userId: session.user.id,
        purpose: 'email_change',
        token,
        expiresAt: new Date(now().getTime() + EMAIL_CHANGE_TOKEN_TTL_MS),
      });
    });
    const owner = await findAccount(db, session.user.id);
    await mailer.sendEmailChange(email, owner?.firstName ?? '', token);
    const me = await meOf(db, session.user.id);
    if (me === null) {
      res.status(401).json(apiError('unauthenticated', 'You need to log in.'));
      return;
    }
    res.json({ ok: true, me });
  };

  const cancelPendingEmail: ApiHandler<'DELETE /api/me/email/pending'> = async (req, res) => {
    const session = req.session;
    if (!session) return;
    await db.transaction(async (tx) => {
      await setPendingEmail(tx, session.user.id, null);
      await deleteTokensOf(tx, session.user.id, ['email_change']);
    });
    const me = await meOf(db, session.user.id);
    if (me === null) {
      res.status(401).json(apiError('unauthenticated', 'You need to log in.'));
      return;
    }
    res.json(me);
  };

  const deleteAccount: ApiHandler<'DELETE /api/me'> = async (req, res) => {
    const session = req.session;
    if (!session) return;
    const parsed = validateDeleteAccount(req.body);
    if (!parsed.ok) {
      res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      return;
    }
    const { currentPassword } = parsed.value;
    const currentHash = await findPasswordHash(db, session.user.id);
    if (currentHash === null) {
      await verifyAgainstDummy(currentPassword);
      res.json(businessFailure('password_required', 'Set a password first.'));
      return;
    }
    if (!(await verifyPassword(currentHash, currentPassword))) {
      logger.info('Failed password check', { route: 'DELETE /api/me', username: session.user.username, ip: req.ip });
      res.json(businessFailure('wrong_password', 'The current password is wrong.', { currentPassword: 'This password is wrong.' }));
      return;
    }
    await db.transaction((tx) => deleteUser(tx, session.user.id));
    clearSessionCookie(res);
    res.json({ ok: true });
  };

  router.get('/', requireAuth, read);
  router.delete('/', requireAuth, limitSensitiveAccount, deleteAccount);
  router.put('/email', requireAuth, limitEmailChange, changeEmail);
  router.delete('/email/pending', requireAuth, cancelPendingEmail);
  router.put('/password', requireAuth, limitSensitiveAccount, changePassword);
  return router;
}
