import pg from 'pg';
import { loadConfig } from '../src/config.ts';
import { createDb } from '../src/db.ts';
import { createLogger } from '../src/logger.ts';
import { migrate } from '../src/migrate.ts';

const config = loadConfig();
const logger = createLogger();

if (config.nodeEnv === 'production') {
  logger.error('db:reset refuses to run when NODE_ENV=production');
  process.exit(1);
}

const target = new URL(config.databaseUrl);
const database = decodeURIComponent(target.pathname.slice(1));
const maintenance = new URL(target);
maintenance.pathname = '/postgres';

const admin = new pg.Client({ connectionString: maintenance.href });
await admin.connect();
try {
  const name = admin.escapeIdentifier(database);
  await admin.query(`DROP DATABASE IF EXISTS ${name} WITH (FORCE)`);
  await admin.query(`CREATE DATABASE ${name} TEMPLATE template_postgis`);
  logger.info('Database recreated', { database });
} finally {
  await admin.end();
}

const db = createDb(config.databaseUrl, logger);
try {
  await migrate(db, logger);
} finally {
  await db.end();
}
