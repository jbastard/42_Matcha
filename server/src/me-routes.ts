import { Router, type Request, type RequestHandler, type Response } from 'express';
import { ipKeyGenerator } from 'express-rate-limit';
import multer from 'multer';
import type { Me } from '@matcha/shared/api/me.ts';
import {
  isUuid,
  validateDeleteAccount,
  validateEmailChange,
  validateLocation,
  validatePasswordChange,
  validateProfilePatch,
  validateProfilePicture,
  validateTags,
} from '@matcha/shared/validation.ts';
import { apiError, businessFailure, invalidRequest, type ApiHandler } from './api.ts';
import type { Config } from './config.ts';
import { now } from './clock.ts';
import type { Db } from './db.ts';
import type { Geocoder } from './geocoder.ts';
import type { Logger } from './logger.ts';
import type { Mailer } from './mailer.ts';
import { deleteTokensOf, issueToken } from './one-time-tokens.ts';
import { hashPassword, passwordPolicyViolation, verifyAgainstDummy, verifyPassword } from './password.ts';
import { reencodePhoto, type PhotoStorage } from './photo-storage.ts';
import { deletePhoto, insertPhoto, MAX_PHOTOS, photoIdsOf, setProfilePicture } from './photos.ts';
import { findProfile, recomputeCompleteness, setLocation, updateProfile } from './profiles.ts';
import type { createRateLimiter } from './rate-limit.ts';
import { clearSessionCookie, requireAuth, type RequestSession } from './session-middleware.ts';
import { deleteSessionsOf } from './sessions.ts';
import { replaceTags } from './tags.ts';
import { generateToken } from './tokens.ts';
import { deleteUser, findAccount, findByEmail, findPasswordContext, findPasswordHash, replacePassword, setPendingEmail } from './users.ts';

const SENSITIVE_ACCOUNT_WINDOW_MS = 15 * 60_000;
const PROFILE_WRITES_WINDOW_MS = 10 * 60_000;
const HOUR_MS = 3_600_000;
const EMAIL_CHANGE_TOKEN_TTL_MS = 24 * HOUR_MS;
const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const parsePhoto = multer({ storage: multer.memoryStorage(), limits: { fileSize: MAX_PHOTO_BYTES, files: 1, fields: 0 } }).single('photo');

const receivePhoto: RequestHandler = (req, res, next) => {
  parsePhoto(req, res, (error: unknown) => {
    if (error === undefined) {
      next();
    } else if (error instanceof multer.MulterError && error.code === 'LIMIT_FILE_SIZE') {
      res.status(413).json(apiError('payload_too_large', 'The photo is over 10 MB.'));
    } else {
      res.status(400).json(invalidRequest({ photo: 'Send one photo in the photo field.' }));
    }
  });
};

type MeDeps = {
  config: Config;
  db: Db;
  logger: Logger;
  mailer: Mailer;
  photos: PhotoStorage;
  geocoder: Geocoder;
  limitRate: ReturnType<typeof createRateLimiter>;
  limitGeocoding: RequestHandler;
};

export async function meOf(db: Db, userId: string): Promise<Me | null> {
  const account = await findAccount(db, userId);
  const found = account && (await findProfile(db, userId));
  if (!account || !found) return null;
  const { complete, ...profile } = found;
  return { ...account, profile, profileComplete: complete };
}

function unauthenticated(res: Response): void {
  res.status(401).json(apiError('unauthenticated', 'You need to log in.'));
}

export function createMeRouter({ config, db, logger, mailer, photos, geocoder, limitRate, limitGeocoding }: MeDeps): Router {
  const router = Router();

  const limitSensitiveAccount = limitRate({
    limit: config.rateLimits.sensitiveAccount,
    windowMs: SENSITIVE_ACCOUNT_WINDOW_MS,
    key: (req) => (req.session ? `sensitive|${req.session.user.id}` : ipKeyGenerator(req.ip ?? '')),
  });

  const limitEmailChange = limitRate({
    limit: config.rateLimits.emailChange,
    windowMs: HOUR_MS,
    key: (req) => (req.session ? `email-change|${req.session.user.id}` : ipKeyGenerator(req.ip ?? '')),
  });

  const limitProfileWrites = limitRate({
    limit: config.rateLimits.profileWrites,
    windowMs: PROFILE_WRITES_WINDOW_MS,
    key: (req) => (req.session ? `profile-writes|${req.session.user.id}` : ipKeyGenerator(req.ip ?? '')),
  });

  const limitUpload = limitRate({
    limit: config.rateLimits.upload,
    windowMs: HOUR_MS,
    key: (req) => (req.session ? `upload|${req.session.user.id}` : ipKeyGenerator(req.ip ?? '')),
  });

  async function checkCurrentPassword(
    route: string,
    req: Request,
    session: RequestSession,
    currentPassword: string,
  ): Promise<ReturnType<typeof businessFailure> | null> {
    const currentHash = await findPasswordHash(db, session.user.id);
    if (currentHash === null) {
      await verifyAgainstDummy(currentPassword);
      return businessFailure('password_required', 'Set a password first.');
    }
    if (!(await verifyPassword(currentHash, currentPassword))) {
      logger.info('Failed password check', { route, username: session.user.username, ip: req.ip });
      return businessFailure('wrong_password', 'The current password is wrong.', { currentPassword: 'This password is wrong.' });
    }
    return null;
  }

  const read: ApiHandler<'GET /api/me'> = async (req, res) => {
    const me = req.session ? await meOf(db, req.session.user.id) : null;
    if (me === null) {
      unauthenticated(res);
      return;
    }
    res.json(me);
  };

  const updateMe: ApiHandler<'PATCH /api/me'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    const parsed = validateProfilePatch(req.body, now());
    if (!parsed.ok) {
      res.status(400).json(invalidRequest(parsed.fields));
      return;
    }
    await db.transaction(async (tx) => {
      await updateProfile(tx, session.user.id, parsed.value);
      await recomputeCompleteness(tx, session.user.id);
    });
    const me = await meOf(db, session.user.id);
    if (me === null) {
      unauthenticated(res);
      return;
    }
    res.json(me);
  };

  const updateTags: ApiHandler<'PUT /api/me/tags'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    const parsed = validateTags(req.body);
    if (!parsed.ok) {
      res.status(400).json(invalidRequest(parsed.fields));
      return;
    }
    await db.transaction(async (tx) => {
      await replaceTags(tx, session.user.id, parsed.value.tags);
      await recomputeCompleteness(tx, session.user.id);
    });
    const me = await meOf(db, session.user.id);
    if (me === null) {
      unauthenticated(res);
      return;
    }
    res.json(me);
  };

  const uploadPhoto: ApiHandler<'POST /api/me/photos'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    if (!req.file) {
      res.status(400).json(invalidRequest({ photo: 'Send one photo in the photo field.' }));
      return;
    }
    const photo = await reencodePhoto(req.file.buffer);
    if (photo === null) {
      res.json(businessFailure('invalid_image', 'This file is not a JPEG, PNG or WebP photo we can read.'));
      return;
    }
    let storedId: string | null = null;
    let limitReached = false;
    try {
      await db.transaction(async (tx) => {
        const id = await insertPhoto(tx, session.user.id);
        if (id === null) {
          limitReached = true;
          return;
        }
        await recomputeCompleteness(tx, session.user.id);
        await photos.write(id, photo);
        storedId = id;
      });
    } catch (error) {
      if (storedId !== null) await photos.remove(storedId);
      throw error;
    }
    if (limitReached) {
      res.json(businessFailure('photo_limit_reached', `You already have ${MAX_PHOTOS} photos. Delete one to add another.`));
      return;
    }
    const me = await meOf(db, session.user.id);
    if (me === null) {
      unauthenticated(res);
      return;
    }
    res.json({ ok: true, me });
  };

  const removePhoto: ApiHandler<'DELETE /api/me/photos/:id'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    const { id } = req.params;
    const removed =
      isUuid(id) &&
      (await db.transaction(async (tx) => {
        if (!(await deletePhoto(tx, session.user.id, id))) return false;
        await recomputeCompleteness(tx, session.user.id);
        return true;
      }));
    if (!removed) {
      res.status(404).json(apiError('not_found', 'This photo does not exist.'));
      return;
    }
    await photos.remove(id);
    const me = await meOf(db, session.user.id);
    if (me === null) {
      unauthenticated(res);
      return;
    }
    res.json(me);
  };

  const chooseProfilePicture: ApiHandler<'PUT /api/me/profile-picture'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    const parsed = validateProfilePicture(req.body);
    if (!parsed.ok) {
      res.status(400).json(invalidRequest(parsed.fields));
      return;
    }
    if (!(await db.transaction((tx) => setProfilePicture(tx, session.user.id, parsed.value.photoId)))) {
      res.status(404).json(apiError('not_found', 'This photo does not exist.'));
      return;
    }
    const me = await meOf(db, session.user.id);
    if (me === null) {
      unauthenticated(res);
      return;
    }
    res.json(me);
  };

  const updateLocation: ApiHandler<'PUT /api/me/location'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    const parsed = validateLocation(req.body);
    if (!parsed.ok) {
      res.status(400).json(invalidRequest(parsed.fields));
      return;
    }
    const place = await geocoder.reverse(parsed.value.lat, parsed.value.lng);
    if (!place.ok) {
      res.json(
        place.code === 'location_unknown'
          ? businessFailure('location_unknown', 'We could not find a city at this place. Search for it by hand.')
          : businessFailure('geocoding_unavailable', 'Location search is unavailable, try again.'),
      );
      return;
    }
    await db.transaction(async (tx) => {
      await setLocation(tx, session.user.id, parsed.value, place.label, now());
      await recomputeCompleteness(tx, session.user.id);
    });
    const me = await meOf(db, session.user.id);
    if (me === null) {
      unauthenticated(res);
      return;
    }
    res.json({ ok: true, me });
  };

  const changePassword: ApiHandler<'PUT /api/me/password'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    const parsed = validatePasswordChange(req.body);
    if (!parsed.ok) {
      const { newPassword, ...protocolFields } = parsed.fields;
      if (Object.keys(protocolFields).length > 0 || typeof (req.body as { newPassword?: unknown } | undefined)?.newPassword !== 'string') {
        res.status(400).json(invalidRequest(parsed.fields));
      } else {
        res.json(businessFailure('validation_failed', 'Some fields need your attention.', { newPassword }));
      }
      return;
    }
    const { currentPassword, newPassword } = parsed.value;
    const failure = await checkCurrentPassword('PUT /api/me/password', req, session, currentPassword);
    if (failure) {
      res.json(failure);
      return;
    }
    const context = await findPasswordContext(db, session.user.id);
    const violation = context && passwordPolicyViolation(newPassword, context);
    if (violation) {
      res.json(businessFailure('validation_failed', 'Some fields need your attention.', { newPassword: violation }));
      return;
    }
    const newHash = await hashPassword(newPassword);
    await db.transaction(async (tx) => {
      await replacePassword(tx, session.user.id, newHash);
      await deleteSessionsOf(tx, session.user.id, session.token);
    });
    res.json({ ok: true });
  };

  const changeEmail: ApiHandler<'PUT /api/me/email'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    const parsed = validateEmailChange(req.body);
    if (!parsed.ok) {
      res.status(400).json(invalidRequest(parsed.fields));
      return;
    }
    const { email, currentPassword } = parsed.value;
    const failure = await checkCurrentPassword('PUT /api/me/email', req, session, currentPassword);
    if (failure) {
      res.json(failure);
      return;
    }
    if ((await findByEmail(db, email)) !== null) {
      res.json(businessFailure('validation_failed', 'Some fields need your attention.', { email: 'This email is already registered.' }));
      return;
    }
    const token = generateToken();
    await db.transaction(async (tx) => {
      await setPendingEmail(tx, session.user.id, email);
      await issueToken(tx, {
        userId: session.user.id,
        purpose: 'email_change',
        token,
        expiresAt: new Date(now().getTime() + EMAIL_CHANGE_TOKEN_TTL_MS),
      });
    });
    const owner = await findAccount(db, session.user.id);
    await mailer.sendEmailChange(email, owner?.firstName ?? '', token);
    const me = await meOf(db, session.user.id);
    if (me === null) {
      unauthenticated(res);
      return;
    }
    res.json({ ok: true, me });
  };

  const cancelPendingEmail: ApiHandler<'DELETE /api/me/email/pending'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    await db.transaction(async (tx) => {
      await setPendingEmail(tx, session.user.id, null);
      await deleteTokensOf(tx, session.user.id, ['email_change']);
    });
    const me = await meOf(db, session.user.id);
    if (me === null) {
      unauthenticated(res);
      return;
    }
    res.json(me);
  };

  const deleteAccount: ApiHandler<'DELETE /api/me'> = async (req, res) => {
    const session = req.session;
    if (!session) {
      unauthenticated(res);
      return;
    }
    const parsed = validateDeleteAccount(req.body);
    if (!parsed.ok) {
      res.status(400).json(invalidRequest(parsed.fields));
      return;
    }
    const { currentPassword } = parsed.value;
    const failure = await checkCurrentPassword('DELETE /api/me', req, session, currentPassword);
    if (failure) {
      res.json(failure);
      return;
    }
    const photoIds = await db.transaction(async (tx) => {
      const ids = await photoIdsOf(tx, session.user.id);
      await deleteUser(tx, session.user.id);
      return ids;
    });
    await Promise.all(photoIds.map((id) => photos.remove(id)));
    clearSessionCookie(res);
    res.json({ ok: true });
  };

  router.get('/', requireAuth, read);
  router.patch('/', requireAuth, limitProfileWrites, updateMe);
  router.delete('/', requireAuth, limitSensitiveAccount, deleteAccount);
  router.put('/email', requireAuth, limitEmailChange, changeEmail);
  router.delete('/email/pending', requireAuth, cancelPendingEmail);
  router.put('/tags', requireAuth, limitProfileWrites, updateTags);
  router.post('/photos', requireAuth, limitUpload, receivePhoto, uploadPhoto);
  router.delete('/photos/:id', requireAuth, limitProfileWrites, removePhoto);
  router.put('/profile-picture', requireAuth, limitProfileWrites, chooseProfilePicture);
  router.put('/location', requireAuth, limitGeocoding, updateLocation);
  router.put('/password', requireAuth, limitSensitiveAccount, changePassword);
  return router;
}
