import { loadConfig } from '../src/config.ts';
import { createDb } from '../src/db.ts';
import { createLogger } from '../src/logger.ts';
import { migrate } from '../src/migrate.ts';

const config = loadConfig();
const logger = createLogger();
const db = createDb(config.databaseUrl, logger);
try {
  const applied = await migrate(db, logger);
  logger.info('Migrations up to date', { applied: applied.length });
} catch (error) {
  logger.error('Migration failed', { error: error instanceof Error ? error.message : String(error) });
  process.exitCode = 1;
} finally {
  await db.end();
}
