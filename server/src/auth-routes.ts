import { Router, type Request } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { normalise, validateLogin, validatePasswordReset, validatePasswordResetRequest, validateRegister, validateVerify } from '@matcha/shared/validation.ts';
import { apiError, businessFailure, type ApiHandler } from './api.ts';
import { now } from './clock.ts';
import type { Config } from './config.ts';
import type { Db } from './db.ts';
import type { Logger } from './logger.ts';
import type { Mailer } from './mailer.ts';
import { consumeToken, deleteTokensOf, issueToken } from './one-time-tokens.ts';
import { hashPassword, passwordPolicyViolation, verifyAgainstDummy, verifyPassword } from './password.ts';
import type { createRateLimiter } from './rate-limit.ts';
import { clearSessionCookie, requireAuth, setSessionCookie } from './session-middleware.ts';
import { sessionPayload } from './session-routes.ts';
import { deleteSession, deleteSessionsOf, insertSession } from './sessions.ts';
import { generateToken } from './tokens.ts';
import {
  applyPendingEmail,
  deleteStaleUnverified,
  findCredentials,
  findByEmail,
  findEmail,
  findPasswordContext,
  findTakenFields,
  insertUser,
  markVerified,
  replacePassword,
  type Credentials,
  type TakenFields,
} from './users.ts';

const HOUR_MS = 3_600_000;
const LOGIN_WINDOW_MS = 15 * 60_000;
const VERIFICATION_TOKEN_TTL_MS = 24 * HOUR_MS;
const PASSWORD_RESET_TOKEN_TTL_MS = HOUR_MS;
const STALE_UNVERIFIED_AGE_MS = 7 * 24 * HOUR_MS;
const UNIQUE_VIOLATION = '23505';

class PasswordPolicyRejection extends Error {}

type AuthDeps = {
  config: Config;
  db: Db;
  logger: Logger;
  mailer: Mailer;
  version: string;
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

export function createAuthRouter({ config, db, logger, mailer, version, limitRate }: AuthDeps): Router {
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

  async function checkCredentials(route: string, ip: string | undefined, username: string, password: string): Promise<Credentials | null> {
    const credentials = await findCredentials(db, username);
    if (credentials?.passwordHash) {
      if (await verifyPassword(credentials.passwordHash, password)) return credentials;
    } else {
      await verifyAgainstDummy(password);
    }
    logger.info('Failed login', { route, username, ip });
    return null;
  }

  const invalidCredentials = () => businessFailure('invalid_credentials', 'Wrong username or password.');

  const login: ApiHandler<'POST /api/auth/login'> = async (req, res) => {
    const parsed = validateLogin(req.body);
    if (!parsed.ok) {
      res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      return;
    }
    const credentials = await checkCredentials('POST /api/auth/login', req.ip, parsed.value.username, parsed.value.password);
    if (credentials === null) {
      res.json(invalidCredentials());
      return;
    }
    if (credentials.verifiedAt === null) {
      res.json(businessFailure('email_not_verified', 'Your email is not verified yet.'));
      return;
    }
    const token = generateToken();
    await insertSession(db, { token, userId: credentials.id, createdAt: now() });
    setSessionCookie(res, token);
    res.json({ ok: true, ...sessionPayload(version, credentials) });
  };

  const resend: ApiHandler<'POST /api/auth/verify/resend'> = async (req, res) => {
    const parsed = validateLogin(req.body);
    if (!parsed.ok) {
      res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      return;
    }
    const credentials = await checkCredentials('POST /api/auth/verify/resend', req.ip, parsed.value.username, parsed.value.password);
    if (credentials === null) {
      res.json(invalidCredentials());
      return;
    }
    if (credentials.verifiedAt !== null) {
      res.json(businessFailure('already_verified', 'Your email is already verified.'));
      return;
    }
    const token = generateToken();
    await issueToken(db, {
      userId: credentials.id,
      purpose: 'email_verification',
      token,
      expiresAt: new Date(now().getTime() + VERIFICATION_TOKEN_TTL_MS),
    });
    const owner = await findEmail(db, credentials.id);
    if (owner) await mailer.sendVerification(owner.email, owner.firstName, token);
    res.json({ ok: true });
  };

  const logout: ApiHandler<'POST /api/auth/logout'> = async (req, res) => {
    if (req.session) await deleteSession(db, req.session.token);
    clearSessionCookie(res);
    res.json({});
  };

  const submittedUsername = (req: Request) => (typeof req.body?.username === 'string' ? req.body.username.trim().toLowerCase() : '');
  const usernameKey = (req: Request) => `${ipKeyGenerator(req.ip ?? '')}|${submittedUsername(req)}`;

  const requestPasswordReset: ApiHandler<'POST /api/auth/password-reset/request'> = async (req, res) => {
    const parsed = validatePasswordResetRequest(req.body);
    if (!parsed.ok) {
      res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      return;
    }
    const user = await findByEmail(db, parsed.value.email);
    if (user) {
      const token = generateToken();
      await issueToken(db, {
        userId: user.id,
        purpose: 'password_reset',
        token,
        expiresAt: new Date(now().getTime() + PASSWORD_RESET_TOKEN_TTL_MS),
      });
      mailer.sendPasswordReset(user.email, user.firstName, token).catch((error: unknown) => {
        logger.error('Password reset email failed', { error: error instanceof Error ? error.message : String(error) });
      });
    }
    res.json({ ok: true });
  };

  const resetPassword: ApiHandler<'POST /api/auth/password-reset'> = async (req, res) => {
    const parsed = validatePasswordReset(req.body);
    if (!parsed.ok) {
      const { password, ...protocolFields } = parsed.fields;
      if (Object.keys(protocolFields).length > 0 || typeof (req.body as { password?: unknown } | undefined)?.password !== 'string') {
        res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      } else {
        res.json(businessFailure('validation_failed', 'Some fields need your attention.', { password }));
      }
      return;
    }
    const { token, password } = parsed.value;
    const instant = now();
    try {
      const reset = await db.transaction(async (tx) => {
        const userId = await consumeToken(tx, { token, purpose: 'password_reset', now: instant });
        if (userId === null) return false;
        const context = await findPasswordContext(tx, userId);
        if (context === null) return false;
        const violation = passwordPolicyViolation(password, context);
        if (violation) throw new PasswordPolicyRejection(violation);
        await replacePassword(tx, userId, await hashPassword(password));
        await deleteSessionsOf(tx, userId);
        await markVerified(tx, userId, instant);
        return true;
      });
      if (!reset) {
        logger.info('Invalid token', { route: 'POST /api/auth/password-reset', ip: req.ip });
        res.json(businessFailure('invalid_token', 'This link is invalid, already used or expired.'));
        return;
      }
      res.json({ ok: true });
    } catch (error) {
      if (!(error instanceof PasswordPolicyRejection)) throw error;
      res.json(businessFailure('validation_failed', 'Some fields need your attention.', { password: error.message }));
    }
  };

  const confirmEmailChange: ApiHandler<'POST /api/auth/email-change/confirm'> = async (req, res) => {
    const parsed = validateVerify(req.body);
    if (!parsed.ok) {
      res.status(400).json(apiError('invalid_request', 'Some fields are not valid.', parsed.fields));
      return;
    }
    let changed: { previousEmail: string; firstName: string; newEmail: string } | null;
    try {
      changed = await db.transaction(async (tx) => {
        const userId = await consumeToken(tx, { token: parsed.value.token, purpose: 'email_change', now: now() });
        if (userId === null) return null;
        const applied = await applyPendingEmail(tx, userId);
        if (applied === null) return null;
        await deleteTokensOf(tx, userId, ['email_change', 'password_reset']);
        return applied;
      });
    } catch (error) {
      if (!isUniqueViolation(error)) throw error;
      res.json(businessFailure('validation_failed', 'Some fields need your attention.', { email: 'This email is already registered.' }));
      return;
    }
    if (changed === null) {
      logger.info('Invalid token', { route: 'POST /api/auth/email-change/confirm', ip: req.ip });
      res.json(businessFailure('invalid_token', 'This link is invalid, already used or expired.'));
      return;
    }
    mailer.sendEmailChangeNotice(changed.previousEmail, changed.firstName, changed.newEmail).catch((error: unknown) => {
      logger.error('Email change notice failed', { error: error instanceof Error ? error.message : String(error) });
    });
    res.json({ ok: true });
  };

  const submittedEmail = (req: Request) => (typeof req.body?.email === 'string' ? normalise(req.body.email).toLowerCase() : '');

  router.post('/register', limitRate({ limit: config.rateLimits.registration, windowMs: HOUR_MS }), register);
  router.post('/verify', verify);
  router.post(
    '/login',
    limitRate({ limit: config.rateLimits.login, windowMs: LOGIN_WINDOW_MS, key: usernameKey }),
    limitRate({ limit: config.rateLimits.loginIp, windowMs: LOGIN_WINDOW_MS }),
    login,
  );
  router.post(
    '/verify/resend',
    limitRate({ limit: config.rateLimits.resend, windowMs: HOUR_MS, key: (req) => `resend|${submittedUsername(req)}` }),
    limitRate({ limit: config.rateLimits.resendIp, windowMs: HOUR_MS }),
    resend,
  );
  router.post(
    '/password-reset/request',
    limitRate({ limit: config.rateLimits.passwordReset, windowMs: HOUR_MS, key: (req) => `reset|${submittedEmail(req)}` }),
    limitRate({ limit: config.rateLimits.passwordResetIp, windowMs: HOUR_MS }),
    requestPasswordReset,
  );
  router.post('/password-reset', resetPassword);
  router.post('/email-change/confirm', confirmEmailChange);
  router.post('/logout', requireAuth, logout);
  return router;
}
