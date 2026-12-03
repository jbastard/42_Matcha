import type { AddressInfo } from 'node:net';
import { join } from 'node:path';
import { Router } from 'express';
import { createApp } from '../src/app.ts';
import { createDb, type Db } from '../src/db.ts';
import { createLogger, type Logger } from '../src/logger.ts';
import { createMailer } from '../src/mailer.ts';
import { requireComplete } from '../src/session-middleware.ts';
import { readVersion } from '../src/version.ts';
import { testConfig, type ConfigOverrides } from './config.ts';
import { testLogger } from './logs.ts';

export const silentLogger: Logger = createLogger({ write: () => true });

export type TestApp = {
  db: Db;
  url: string;
  origin: string;
  close(): Promise<void>;
};

export type TestAppOptions = {
  config?: ConfigOverrides;
  db?: Db;
};

function testRoutes(): Router {
  const router = Router();
  router.get('/complete', requireComplete, (_req, res) => {
    res.json({ ok: true });
  });
  return router;
}

export async function startApp(options: TestAppOptions = {}): Promise<TestApp> {
  const config = testConfig(options.config);
  const db = options.db ?? createDb(config.databaseUrl, testLogger);
  const app = createApp({
    config,
    db,
    logger: testLogger,
    mailer: createMailer(config),
    version: readVersion(),
    clientDir: join(import.meta.dirname, 'fixtures/client'),
    testRoutes: testRoutes(),
  });
  const server = app.listen(0, '127.0.0.1');
  await new Promise<void>((resolve, reject) => {
    server.once('listening', resolve);
    server.once('error', reject);
  });
  const { port } = server.address() as AddressInfo;
  return {
    db,
    url: `http://127.0.0.1:${port}`,
    origin: config.publicUrl,
    async close() {
      server.closeAllConnections();
      await new Promise<void>((resolve, reject) => server.close((error) => (error ? reject(error) : resolve())));
      await db.end();
    },
  };
}
