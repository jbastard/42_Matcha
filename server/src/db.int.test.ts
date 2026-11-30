import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from './db.ts';
import { silentLogger } from '../test/app.ts';
import { testConfig } from '../test/config.ts';

describe('db.transaction', () => {
  let db: Db;

  before(() => {
    db = createDb(testConfig().databaseUrl, silentLogger);
  });

  after(async () => {
    await db.end();
  });

  it('rethrows the original error when ROLLBACK itself fails', async () => {
    const original = new Error('work failed');
    await assert.rejects(
      db.transaction(async (tx) => {
        await tx.query('SELECT pg_terminate_backend(pg_backend_pid())').catch(() => undefined);
        throw original;
      }),
      (error) => error === original,
    );
    assert.deepEqual(await db.one('SELECT 1 AS alive'), { alive: 1 });
  });
});
