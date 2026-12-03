import { Router } from 'express';
import { validateTagPrefix } from '@matcha/shared/validation.ts';
import { invalidRequest, type ApiHandler } from './api.ts';
import type { Config } from './config.ts';
import type { Db } from './db.ts';
import { perUser, type createRateLimiter } from './rate-limit.ts';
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
    key: perUser('reads'),
  });

  const suggest: ApiHandler<'GET /api/tags'> = async (req, res) => {
    const parsed = validateTagPrefix(req.query);
    if (!parsed.ok) {
      res.status(400).json(invalidRequest(parsed.fields));
      return;
    }
    res.json(await findTagsByPrefix(db, parsed.value.prefix));
  };

  router.get('/', requireAuth, limitReads, suggest);
  return router;
}
