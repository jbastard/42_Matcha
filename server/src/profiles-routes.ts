import { Router } from 'express';
import { isUuid } from '@matcha/shared/validation.ts';
import { apiError, businessFailure, type ApiHandler } from './api.ts';
import { now } from './clock.ts';
import type { Db } from './db.ts';
import { findProfileDetail } from './profile-projection.ts';
import { requireComplete } from './session-middleware.ts';

type ProfilesDeps = {
  db: Db;
};

const UNAVAILABLE_MESSAGE = 'This profile is not available.';

export function createProfilesRouter({ db }: ProfilesDeps): Router {
  const router = Router();

  const view: ApiHandler<'GET /api/profiles/:id'> = async (req, res) => {
    const { id } = req.params;
    if (!isUuid(id)) {
      res.status(404).json(apiError('not_found', 'This profile does not exist.'));
      return;
    }
    const viewerId = req.session!.user.id;
    const profile = await findProfileDetail(db, viewerId, id, now());
    res.json(profile ? { ok: true, profile } : businessFailure('unavailable', UNAVAILABLE_MESSAGE));
  };

  router.get('/:id', requireComplete, view);
  return router;
}
