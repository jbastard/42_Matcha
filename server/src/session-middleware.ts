import type { CookieOptions, Request, RequestHandler, Response } from 'express';
import { apiError } from './api.ts';
import { now } from './clock.ts';
import type { Db } from './db.ts';
import { SESSION_ABSOLUTE_MS, useSession, type SessionUser } from './sessions.ts';

export const SESSION_COOKIE = '__Host-sid';

const COOKIE_OPTIONS: CookieOptions = { httpOnly: true, secure: true, sameSite: 'lax', path: '/' };

export type RequestSession = { token: string; user: SessionUser };

declare module 'express-serve-static-core' {
  interface Request {
    session?: RequestSession;
  }
}

function cookieValue(req: Request, name: string): string | null {
  for (const part of (req.get('Cookie') ?? '').split(';')) {
    const separator = part.indexOf('=');
    if (separator !== -1 && part.slice(0, separator).trim() === name) return part.slice(separator + 1).trim();
  }
  return null;
}

export function setSessionCookie(res: Response, token: string): void {
  res.cookie(SESSION_COOKIE, token, { ...COOKIE_OPTIONS, maxAge: SESSION_ABSOLUTE_MS });
}

export function clearSessionCookie(res: Response): void {
  res.clearCookie(SESSION_COOKIE, COOKIE_OPTIONS);
}

export function loadSession(db: Db): RequestHandler {
  return async (req, _res, next) => {
    try {
      const token = cookieValue(req, SESSION_COOKIE);
      if (token !== null) {
        const user = await useSession(db, { token, now: now() });
        if (user) req.session = { token, user };
      }
      next();
    } catch (error) {
      next(error);
    }
  };
}

export const requireAuth: RequestHandler = (req, res, next) => {
  if (!req.session) {
    res.status(401).json(apiError('unauthenticated', 'You need to log in.'));
    return;
  }
  next();
};

export const requireComplete: RequestHandler = (req, res, next) => {
  if (!req.session) {
    res.status(401).json(apiError('unauthenticated', 'You need to log in.'));
    return;
  }
  if (!req.session.user.profileComplete) {
    res.status(403).json(apiError('profile_incomplete', 'Complete your profile to browse, search and chat.'));
    return;
  }
  next();
};
