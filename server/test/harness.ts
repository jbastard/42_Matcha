import { afterEach, beforeEach } from 'node:test';
import { setNow } from '../src/clock.ts';
import { createDb } from '../src/db.ts';
import { silentLogger } from './app.ts';
import { testConfig } from './config.ts';
import { takeUnexpectedLogs } from './logs.ts';

async function truncateEveryTable(): Promise<void> {
  const db = createDb(testConfig().databaseUrl, silentLogger);
  try {
    const tables = await db.many<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = 'public' AND tablename <> 'schema_migrations'",
    );
    if (tables.length > 0) {
      await db.query(`TRUNCATE ${tables.map(({ tablename }) => `"${tablename}"`).join(', ')} CASCADE`);
    }
  } finally {
    await db.end();
  }
}

beforeEach(async () => {
  takeUnexpectedLogs();
  setNow(null);
  await truncateEveryTable();
});

afterEach(() => {
  const unexpected = takeUnexpectedLogs();
  if (unexpected.length > 0) {
    throw new Error(`Unasserted warn or error log lines: ${JSON.stringify(unexpected)}`);
  }
});
