import type { Request, RequestHandler } from 'express';
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import type { Logger } from './logger.ts';

export type RateLimitOptions = {
  limit: number;
  windowMs: number;
  key?: (req: Request) => string;
};

export function createRateLimiter(logger: Logger): (options: RateLimitOptions) => RequestHandler {
  return ({ limit, windowMs, key = (req) => ipKeyGenerator(req.ip ?? '') }) =>
    rateLimit({
      limit,
      windowMs,
      standardHeaders: 'draft-7',
      legacyHeaders: false,
      keyGenerator: key,
      handler: (req, res) => {
        logger.info('Rate limited', { method: req.method, path: req.originalUrl.split('?')[0], ip: req.ip });
        res.status(200).json({
          ok: false,
          error: { code: 'rate_limited', message: 'Too many attempts. Please wait a moment and try again.' },
        });
      },
    });
}
