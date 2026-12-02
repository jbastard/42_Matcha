import { Router } from 'express';
import { validateRegister, validateVerify } from '@matcha/shared/validation.ts';
import { apiError, businessFailure, type ApiHandler } from './api.ts';
import { now } from './clock.ts';
import type { Config } from './config.ts';
import type { Db } from './db.ts';
import type { Logger } from './logger.ts';
import type { Mailer } from './mailer.ts';
import { consumeToken, issueToken } from './one-time-tokens.ts';
import { hashPassword, passwordPolicyViolation } from './password.ts';
import type { createRateLimiter } from './rate-limit.ts';
import { generateToken } from './tokens.ts';
import { deleteStaleUnverified, findTakenFields, insertUser, markVerified, type TakenFields } from './users.ts';

const HOUR_MS = 3_600_000;
const VERIFICATION_TOKEN_TTL_MS = 24 * HOUR_MS;
const STALE_UNVERIFIED_AGE_MS = 7 * 24 * HOUR_MS;
const UNIQUE_VIOLATION = '23505';

type AuthDeps = {
  config: Config;
  db: Db;
  logger: Logger;
  mailer: Mailer;
  limitRate: ReturnType<typeof createRateLimiter>;
};

function takenMessages(taken: TakenFields): Record<string, string> {
  return {
    ...(taken.username && { username: 'This username is already taken.' }),
    ...(taken.email && { email: 'This email is already registered.' }),
  };
}

function isUniqueViolation(error: unknown): boolean {
  return typeof error === 'object' && error !== null && (error as { code?: unknown }).code === UNIQUE_VIOLATION;
}

export function createAuthRouter({ config, db, logger, mailer, limitRate }: AuthDeps): Router {
  const router = Router();

  const register: ApiHandler<'POST /api/auth/register'> = async (req, res) => {
    const parsed = validateRegister(req.body);
    if (!parsed.ok) {
      res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      return;
    }
    const { email, username, firstName, lastName, password } = parsed.value;

    const fields: Record<string, string> = {};
    const violation = passwordPolicyViolation(password, { username, firstName, lastName, email });
    if (violation) fields.password = violation;

    const instant = now();
    let created: { userId: string; token: string } | null = null;
    try {
      created = await db.transaction(async (tx) => {
        await deleteStaleUnverified(tx, {
          username,
          email,
          createdBefore: new Date(instant.getTime() - STALE_UNVERIFIED_AGE_MS),
        });
        Object.assign(fields, takenMessages(await findTakenFields(tx, { username, email })));
        if (Object.keys(fields).length > 0) return null;

        const userId = await insertUser(tx, {
          username,
          email,
          firstName,
          lastName,
          passwordHash: await hashPassword(password),
          createdAt: instant,
        });
        const token = generateToken();
        await issueToken(tx, {
          userId,
          purpose: 'email_verification',
          token,
          expiresAt: new Date(instant.getTime() + VERIFICATION_TOKEN_TTL_MS),
        });
        return { userId, token };
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      Object.assign(fields, takenMessages(await findTakenFields(db, { username, email })));
    }

    if (created === null) {
      res.json(businessFailure('validation_failed', 'Some fields need your attention.', fields));
      return;
    }
    await mailer.sendVerification(email, firstName, created.token);
    res.json({ ok: true });
  };

  const verify: ApiHandler<'POST /api/auth/verify'> = async (req, res) => {
    const parsed = validateVerify(req.body);
    if (!parsed.ok) {
      res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      return;
    }
    const instant = now();
    const verified = await db.transaction(async (tx) => {
      const userId = await consumeToken(tx, { token: parsed.value.token, purpose: 'email_verification', now: instant });
      if (userId === null) return false;
      await markVerified(tx, userId, instant);
      return true;
    });
    if (!verified) {
      logger.info('Invalid token', { route: 'POST /api/auth/verify', ip: req.ip });
      res.json(businessFailure('invalid_token', 'This link is invalid, already used or expired.'));
      return;
    }
    res.json({ ok: true });
  };

  router.post('/register', limitRate({ limit: config.rateLimits.registration, windowMs: HOUR_MS }), register);
  router.post('/verify', verify);
  return router;
}
