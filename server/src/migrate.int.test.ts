import { randomUUID } from 'node:crypto';
import { copyFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from './db.ts';
import { migrate } from './migrate.ts';
import { silentLogger } from '../test/app.ts';
import { testConfig } from '../test/config.ts';

const FIXTURES = join(import.meta.dirname, '../test/fixtures/migrations');
const MIGRATIONS = join(import.meta.dirname, '../migrations');

async function scopedDb(admin: Db, schema: string): Promise<Db> {
  await admin.query(`CREATE SCHEMA ${schema}`);
  const scoped = new URL(testConfig().databaseUrl);
  scoped.searchParams.set('options', `-c search_path=${schema},public`);
  return createDb(scoped.href, silentLogger);
}

describe('migrate', () => {
  const schema = `migrate_test_${randomUUID().replaceAll('-', '')}`;
  let admin: Db;
  let db: Db;

  before(async () => {
    admin = createDb(testConfig().databaseUrl, silentLogger);
    db = await scopedDb(admin, schema);
  });

  after(async () => {
    await db.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  });

  it('applies a pending migration once and records it', async () => {
    assert.deepEqual(await migrate(db, silentLogger, FIXTURES), ['0001_create_fixture.sql']);
    assert.deepEqual(await db.many('SELECT name FROM schema_migrations'), [{ name: '0001_create_fixture.sql' }]);
    assert.deepEqual(await db.one('SELECT count(*)::int AS rows FROM fixture'), { rows: 1 });
  });

  it('does nothing on a second run', async () => {
    assert.deepEqual(await migrate(db, silentLogger, FIXTURES), []);
    assert.deepEqual(await db.one('SELECT count(*)::int AS rows FROM fixture'), { rows: 1 });
  });
});

describe('slice migrations', () => {
  const schema = `migrate_test_${randomUUID().replaceAll('-', '')}`;
  let admin: Db;
  let db: Db;
  let accountsOnly: string;

  before(async () => {
    admin = createDb(testConfig().databaseUrl, silentLogger);
    db = await scopedDb(admin, schema);
    accountsOnly = await mkdtemp(join(tmpdir(), 'matcha-migrations-'));
    await copyFile(join(MIGRATIONS, '0001_accounts.sql'), join(accountsOnly, '0001_accounts.sql'));
  });

  after(async () => {
    await rm(accountsOnly, { recursive: true });
    await db.end();
    await admin.query(`DROP SCHEMA ${schema} CASCADE`);
    await admin.end();
  });

  it('gives every accounts-slice user an empty profile', async () => {
    await migrate(db, silentLogger, accountsOnly);
    const { id } = (await db.one<{ id: string }>(
      "INSERT INTO users (username, email, first_name, last_name) VALUES ('before_profiles', 'before@example.test', 'Ada', 'Lovelace') RETURNING id",
    ))!;

    await copyFile(join(MIGRATIONS, '0002_profiles.sql'), join(accountsOnly, '0002_profiles.sql'));
    assert.deepEqual(await migrate(db, silentLogger, accountsOnly), ['0002_profiles.sql']);
    assert.deepEqual(await db.many('SELECT user_id, gender, seeks_men, seeks_women, is_complete FROM profiles'), [
      { user_id: id, gender: null, seeks_men: true, seeks_women: true, is_complete: false },
    ]);
  });

  it('adds the relations tables on a database holding profile-slice data', async () => {
    assert.deepEqual(await migrate(db, silentLogger, MIGRATIONS), ['0003_relations.sql']);
    const tables = await db.many<{ tablename: string }>(
      "SELECT tablename FROM pg_tables WHERE schemaname = $1 AND tablename IN ('crushes', 'uncrushes', 'blocks', 'fake_reports', 'visits') ORDER BY tablename",
      [schema],
    );
    assert.deepEqual(
      tables.map(({ tablename }) => tablename),
      ['blocks', 'crushes', 'fake_reports', 'uncrushes', 'visits'],
    );
  });
});
