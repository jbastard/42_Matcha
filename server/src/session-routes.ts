import { Router } from 'express';
import type { SessionResponse, SessionUser as SessionPayload } from '@matcha/shared/api/session.ts';
import type { ApiHandler } from './api.ts';
import { photoUrl } from './profiles.ts';
import type { SessionUser } from './sessions.ts';

export function sessionPayload(version: string, user: SessionUser): SessionPayload {
  return {
    version,
    user: { id: user.id, username: user.username, profilePictureUrl: user.profilePictureId === null ? null : photoUrl(user.profilePictureId) },
    profileComplete: user.profileComplete,
    counts: { unreadConversations: 0, unreadNotifications: 0 },
  };
}

export function createSessionRouter({ version }: { version: string }): Router {
  const router = Router();

  const read: ApiHandler<'GET /api/session'> = (req, res) => {
    const response: SessionResponse = req.session ? sessionPayload(version, req.session.user) : { version, user: null };
    res.json(response);
  };

  router.get('/', read);
  return router;
}
