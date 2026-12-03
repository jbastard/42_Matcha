import { Router, type RequestHandler } from 'express';
import { isUuid } from '@matcha/shared/validation.ts';
import { apiError } from './api.ts';
import type { Db } from './db.ts';
import { PHOTO_CONTENT_TYPE, type PhotoStorage } from './photo-storage.ts';
import { photoExists } from './photos.ts';
import { requireAuth } from './session-middleware.ts';

type PhotosDeps = {
  db: Db;
  storage: PhotoStorage;
};

export function createPhotosRouter({ db, storage }: PhotosDeps): Router {
  const router = Router();

  const serve: RequestHandler<{ id: string }> = async (req, res) => {
    const { id } = req.params;
    const bytes = isUuid(id) && (await photoExists(db, id)) ? await storage.read(id) : null;
    if (bytes === null) {
      res.status(404).json(apiError('not_found', 'This photo does not exist.'));
      return;
    }
    res.set({ 'Content-Type': PHOTO_CONTENT_TYPE, 'X-Content-Type-Options': 'nosniff', 'Cache-Control': 'private, max-age=3600' });
    res.send(bytes);
  };

  router.get('/:id', requireAuth, serve);
  return router;
}
