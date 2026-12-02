import { join } from 'node:path';
import { createApp } from './app.ts';
import { loadConfig } from './config.ts';
import { createDb } from './db.ts';
import { createLogger } from './logger.ts';
import { createMailer } from './mailer.ts';
import { readVersion } from './version.ts';

const config = loadConfig();
const logger = createLogger();
const db = createDb(config.databaseUrl, logger);
const app = createApp({
  config,
  db,
  logger,
  mailer: createMailer(config),
  version: readVersion(),
  clientDir: join(import.meta.dirname, '../../client/dist'),
});

const server = app.listen(config.port, (error) => {
  if (error) {
    logger.error('Server failed to start', { error: error.message });
    process.exit(1);
  }
  logger.info('Server listening', { port: config.port, nodeEnv: config.nodeEnv });
});

function shutdown(signal: string): void {
  logger.info('Server stopping', { signal });
  server.close(() => {
    void db.end().then(() => process.exit(0));
  });
}

process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
