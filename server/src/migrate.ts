import { readdir, readFile } from 'node:fs/promises';
import { join } from 'node:path';
import type { Db } from './db.ts';
import type { Logger } from './logger.ts';

export const MIGRATIONS_DIR = join(import.meta.dirname, '../migrations');

const MIGRATION_FILE = /^(\d{4})_[a-z0-9_]+\.sql$/;

async function migrationFiles(dir: string): Promise<string[]> {
  const sqlFiles = (await readdir(dir)).filter((name) => name.endsWith('.sql')).sort();
  const numbers = new Set<string>();
  for (const name of sqlFiles) {
    const match = MIGRATION_FILE.exec(name);
    if (!match) throw new Error(`Migration ${name} does not match NNNN_name.sql`);
    if (numbers.has(match[1])) throw new Error(`Migration number ${match[1]} is used twice`);
    numbers.add(match[1]);
  }
  return sqlFiles;
}

export async function migrate(db: Db, logger: Logger, dir: string = MIGRATIONS_DIR): Promise<string[]> {
  await db.query(
    'CREATE TABLE IF NOT EXISTS schema_migrations (name text PRIMARY KEY, applied_at timestamptz NOT NULL DEFAULT now())',
  );
  const applied = new Set(
    (await db.many<{ name: string }>('SELECT name FROM schema_migrations')).map(({ name }) => name),
  );
  const pending = (await migrationFiles(dir)).filter((name) => !applied.has(name));

  for (const name of pending) {
    const sql = await readFile(join(dir, name), 'utf8');
    await db.transaction(async (tx) => {
      await tx.query(sql);
      await tx.query('INSERT INTO schema_migrations (name) VALUES ($1)', [name]);
    });
    logger.info('Migration applied', { migration: name });
  }
  return pending;
}
