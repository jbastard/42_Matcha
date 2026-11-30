import { createDb } from '../src/db.ts';
import { migrate } from '../src/migrate.ts';
import { silentLogger } from './app.ts';
import { testConfig } from './config.ts';

export async function globalSetup(): Promise<void> {
  const db = createDb(testConfig().databaseUrl, silentLogger);
  try {
    await migrate(db, silentLogger);
  } finally {
    await db.end();
  }
}
