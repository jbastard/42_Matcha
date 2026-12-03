import { Router } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import { validateTagPrefix } from '@matcha/shared/validation.ts';
import { businessFailure, type ApiHandler } from './api.ts';
import type { Config } from './config.ts';
import type { Db } from './db.ts';
import type { createRateLimiter } from './rate-limit.ts';
import { requireAuth } from './session-middleware.ts';
import { findTagsByPrefix } from './tags.ts';

const READS_WINDOW_MS = 60_000;

type TagsDeps = {
  config: Config;
  db: Db;
  limitRate: ReturnType<typeof createRateLimiter>;
};

export function createTagsRouter({ config, db, limitRate }: TagsDeps): Router {
  const router = Router();

  const limitReads = limitRate({
    limit: config.rateLimits.reads,
    windowMs: READS_WINDOW_MS,
    key: (req) => (req.session ? `reads|${req.session.user.id}` : ipKeyGenerator(req.ip ?? '')),
  });

  const suggest: ApiHandler<'GET /api/tags'> = async (req, res) => {
    const parsed = validateTagPrefix(req.query);
    if (!parsed.ok) {
      res.json(businessFailure('validation_failed', 'Some fields need your attention.', parsed.fields));
      return;
    }
    res.json(await findTagsByPrefix(db, parsed.value.prefix));
  };

  router.get('/', requireAuth, limitReads, suggest);
  return router;
}
