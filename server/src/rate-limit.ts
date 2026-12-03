import type { Request, RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Logger } from './logger.ts';

const MAX_LOGGED_USERNAME = 64;

export type RateLimitOptions = {
  limit: number;
  windowMs: number;
  key?: (req: Request) => string;
};

export function perUser(bucket: string): (req: Request) => string {
  return (req) => (req.session ? `${bucket}|${req.session.user.id}` : ipKeyGenerator(req.ip ?? ''));
}

export function createRateLimiter(logger: Logger): (options: RateLimitOptions) => RequestHandler {
  return ({ limit, windowMs, key = (req) => ipKeyGenerator(req.ip ?? '') }) =>
    rateLimit({
      limit,
      windowMs,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      keyGenerator: key,
      handler: (req, res) => {
        const username = typeof req.body?.username === 'string' ? req.body.username.slice(0, MAX_LOGGED_USERNAME) : undefined;
        logger.info('Rate limited', { method: req.method, path: req.originalUrl.split('?')[0], ip: req.ip, ...(username && { username }) });
        res.status(200).json({
          ok: false,
          error: { code: 'rate_limited', message: 'Too many attempts. Please wait a moment and try again.' },
        });
      },
    });
}
