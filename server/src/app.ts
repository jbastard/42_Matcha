import compression from 'compression';
import express, { type ErrorRequestHandler, type Request, type RequestHandler } from 'express';
import helmet from 'helmet';
import type { HealthResponse } from '@matcha/shared/api/common.ts';
import { apiError } from './api.ts';
import { createAuthRouter } from './auth-routes.ts';
import type { Config } from './config.ts';
import type { Db } from './db.ts';
import { createGeocoder } from './geocoder.ts';
import { createLocationsRouter } from './locations-routes.ts';
import type { Logger } from './logger.ts';
import type { Mailer } from './mailer.ts';
import { createMeRouter } from './me-routes.ts';
import { createPhotoStorage } from './photo-storage.ts';
import { createPhotosRouter } from './photos-routes.ts';
import { createProfilesRouter } from './profiles-routes.ts';
import { createRateLimiter, perUser } from './rate-limit.ts';
import { loadSession } from './session-middleware.ts';
import { createSessionRouter } from './session-routes.ts';
import { createTagsRouter } from './tags-routes.ts';

export type AppDeps = {
  config: Config;
  db: Db;
  logger: Logger;
  mailer: Mailer;
  version: string;
  clientDir: string;
  testRoutes?: express.Router;
};

const HEALTH_TIMEOUT_MS = 1000;
const GLOBAL_RATE_WINDOW_MS = 60_000;
const GEOCODING_RATE_WINDOW_MS = 60_000;
const JSON_BODY_LIMIT = '16kb';
const SAFE_METHODS = ['GET', 'HEAD'];
const UPLOAD_PATH = '/me/photos';

const BODY_ERRORS: Record<string, { status: number; code: string; message: string }> = {
  'entity.too.large': { status: 413, code: 'payload_too_large', message: 'The request body is too large.' },
  'entity.parse.failed': { status: 400, code: 'invalid_request', message: 'The request body is not valid JSON.' },
  'charset.unsupported': { status: 415, code: 'unsupported_media_type', message: 'The request body must be UTF-8 JSON.' },
  'encoding.unsupported': { status: 415, code: 'unsupported_media_type', message: 'The request body must not be compressed.' },
};

const PERMISSIONS_POLICY = [
  'camera=(self)',
  'microphone=(self)',
  'geolocation=(self)',
  'accelerometer=()',
  'display-capture=()',
  'gyroscope=()',
  'hid=()',
  'idle-detection=()',
  'magnetometer=()',
  'midi=()',
  'payment=()',
  'publickey-credentials-get=()',
  'screen-wake-lock=()',
  'serial=()',
  'usb=()',
  'xr-spatial-tracking=()',
].join(', ');

const securityHeaders = helmet({
  contentSecurityPolicy: {
    useDefaults: false,
    directives: {
      defaultSrc: ["'self'"],
      scriptSrc: ["'self'"],
      styleSrc: ["'self'"],
      imgSrc: ["'self'", 'data:', 'blob:', 'https://tile.openstreetmap.org'],
      connectSrc: ["'self'"],
      mediaSrc: ["'self'", 'blob:'],
      fontSrc: ["'self'"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
      frameAncestors: ["'none'"],
    },
  },
  strictTransportSecurity: { maxAge: 31536000, includeSubDomains: false },
  xContentTypeOptions: true,
  referrerPolicy: { policy: 'strict-origin-when-cross-origin' },
  crossOriginEmbedderPolicy: false,
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: false,
  originAgentCluster: false,
  xDnsPrefetchControl: false,
  xDownloadOptions: false,
  xFrameOptions: false,
  xPermittedCrossDomainPolicies: false,
  xPoweredBy: false,
  xXssProtection: false,
});

function requestPath(req: Request): string {
  return req.originalUrl.split('?')[0];
}

function withTimeout<T>(promise: Promise<T>, ms: number): Promise<T> {
  let timer: NodeJS.Timeout | undefined;
  const timeout = new Promise<never>((_, reject) => {
    timer = setTimeout(() => reject(new Error(`Timed out after ${ms} ms`)), ms);
  });
  return Promise.race([promise, timeout]).finally(() => clearTimeout(timer));
}

export function createApp({ config, db, logger, mailer, version, clientDir, testRoutes }: AppDeps): express.Express {
  const app = express();
  app.set('trust proxy', 1);
  app.disable('x-powered-by');

  app.use(compression());

  if (config.nodeEnv === 'production') {
    app.use(securityHeaders);
    app.use((_req, res, next) => {
      res.set('Permissions-Policy', PERMISSIONS_POLICY);
      next();
    });
  }

  const logRequest: RequestHandler = (req, res, next) => {
    res.on('finish', () => {
      logger.info('Request', { method: req.method, path: requestPath(req), status: res.statusCode });
    });
    next();
  };
  app.use(logRequest);

  app.get('/health', async (_req, res) => {
    try {
      await withTimeout(db.query('SELECT 1'), HEALTH_TIMEOUT_MS);
      res.json({ status: 'ok', version } satisfies HealthResponse);
    } catch (error) {
      logger.error('Health check failed', { error: error instanceof Error ? error.message : String(error) });
      res.status(503).json({ status: 'error', version } satisfies HealthResponse);
    }
  });

  const limitRate = createRateLimiter(logger);
  const api = express.Router();
  api.use((_req, res, next) => {
    res.set('Cache-Control', 'no-store');
    next();
  });
  api.use(limitRate({ limit: config.rateLimits.global, windowMs: GLOBAL_RATE_WINDOW_MS }));
  api.use((req, res, next) => {
    if (!SAFE_METHODS.includes(req.method) && req.get('Origin') !== config.publicUrl) {
      res.status(403).json(apiError('forbidden', 'This request does not come from the application.'));
      return;
    }
    next();
  });
  api.use((req, res, next) => {
    const hasBody = Number(req.get('Content-Length') ?? 0) > 0 || req.get('Transfer-Encoding') !== undefined;
    const expected = req.method === 'POST' && req.path.replace(/\/$/, '') === UPLOAD_PATH ? 'multipart/form-data' : 'application/json';
    if (hasBody && !req.is(expected)) {
      res.status(415).json(apiError('unsupported_media_type', `The request body must be ${expected}.`));
      return;
    }
    next();
  });
  api.use(express.json({ limit: JSON_BODY_LIMIT }));
  api.use(loadSession(db));
  const photos = createPhotoStorage(config.uploadsDir);
  const geocoder = createGeocoder({ db, logger, nominatim: config.nominatim, version });
  const limitGeocoding = limitRate({
    limit: config.rateLimits.geocoding,
    windowMs: GEOCODING_RATE_WINDOW_MS,
    key: perUser('geocoding'),
  });
  api.use('/session', createSessionRouter({ version }));
  api.use('/auth', createAuthRouter({ config, db, logger, mailer, version, limitRate }));
  api.use('/me', createMeRouter({ config, db, logger, mailer, photos, geocoder, limitRate, limitGeocoding }));
  api.use('/locations', createLocationsRouter({ geocoder, limitGeocoding }));
  api.use('/tags', createTagsRouter({ config, db, limitRate }));
  api.use('/photos', createPhotosRouter({ db, storage: photos }));
  api.use('/profiles', createProfilesRouter({ db }));
  if (testRoutes) api.use('/_test', testRoutes);
  api.use((_req, res) => {
    res.status(404).json(apiError('not_found', 'This API route does not exist.'));
  });
  app.use('/api', api);

  app.use(express.static(clientDir, { index: false }));
  app.get('/{*path}', (_req, res, next) => {
    res.sendFile('index.html', { root: clientDir }, (error) => {
      if (error) next(error);
    });
  });

  const handleError: ErrorRequestHandler = (error, req, res, next) => {
    const bodyError = BODY_ERRORS[(error as { type?: string }).type ?? ''];
    if (bodyError && !res.headersSent) {
      res.status(bodyError.status).json(apiError(bodyError.code, bodyError.message));
      return;
    }
    logger.error('Unhandled error', {
      method: req.method,
      path: requestPath(req),
      error: error instanceof Error ? (error.stack ?? error.message) : String(error),
    });
    if (res.headersSent) {
      next(error);
      return;
    }
    res.status(500).json(apiError('internal_error', 'Something went wrong on our side. Please try again.'));
  };
  app.use(handleError);

  return app;
}
