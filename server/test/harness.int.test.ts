import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDb, type Db } from '../src/db.ts';
import { silentLogger } from './app.ts';
import { testConfig } from './config.ts';

function runFixture(name: string) {
  return spawnSync(
    process.execPath,
    ['--import', './test/fail-on-warning.ts', '--import', './test/harness.ts', '--test', join('test', 'fixtures', name)],
    {
      cwd: join(import.meta.dirname, '..'),
      encoding: 'utf8',
      env: { ...process.env, NODE_TEST_CONTEXT: undefined },
    },
  );
}

describe('harness', () => {
  describe('table truncation', () => {
    let db: Db;

    before(async () => {
      db = createDb(testConfig().databaseUrl, silentLogger);
      await db.query('CREATE TABLE IF NOT EXISTS harness_probe (id int PRIMARY KEY)');
    });

    after(async () => {
      await db.query('DROP TABLE harness_probe');
      await db.end();
    });

    it('starts the first test with the data it inserts', async () => {
      await db.query('INSERT INTO harness_probe (id) VALUES (1)');
      assert.equal((await db.many('SELECT id FROM harness_probe')).length, 1);
    });

    it('starts the next test with every table empty', async () => {
      assert.deepEqual(await db.many('SELECT id FROM harness_probe'), []);
    });
  });

  describe('log capture', () => {
    it('fails a test that logs a warn or error line nobody asserted', () => {
      const result = runFixture('logs-error.ts');
      assert.equal(result.status, 1, result.stdout + result.stderr);
      assert.match(result.stdout, /Unasserted failure/);
    });

    it('passes a test that asserts the line it logged', () => {
      const result = runFixture('logs-error-asserted.ts');
      assert.equal(result.status, 0, result.stdout + result.stderr);
    });
  });
});
