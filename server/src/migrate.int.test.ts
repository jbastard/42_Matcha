import { randomUUID } from 'node:crypto';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from './db.ts';
import { migrate } from './migrate.ts';
import { silentLogger } from '../test/app.ts';
import { testConfig } from '../test/config.ts';

const FIXTURES = join(import.meta.dirname, '../test/fixtures/migrations');

describe('migrate', () => {
  const schema = `migrate_test_${randomUUID().replaceAll('-', '')}`;
  let admin: Db;
  let db: Db;

  before(async () => {
    const { databaseUrl } = testConfig();
    admin = createDb(databaseUrl, silentLogger);
    await admin.query(`CREATE SCHEMA ${schema}`);
    const scoped = new URL(databaseUrl);
    scoped.searchParams.set('options', `-c search_path=${schema}`);
    db = createDb(scoped.href, silentLogger);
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
