import { createDb } from '../src/db.ts';
import { createLogger } from '../src/logger.ts';
import { migrate } from '../src/migrate.ts';
import { testConfig } from './config.ts';

export async function globalSetup(): Promise<void> {
  const logger = createLogger({ write: () => true });
  const db = createDb(testConfig().databaseUrl, logger);
  try {
    await migrate(db, logger);
  } finally {
    await db.end();
  }
}
