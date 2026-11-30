import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
import { describe, it } from 'node:test';
import assert from 'node:assert/strict';

describe('fail-on-warning', () => {
  it('fails a node --test run when a test file emits a process warning', () => {
    const result = spawnSync(
      process.execPath,
      ['--import', './test/fail-on-warning.ts', '--test', join('test', 'fixtures', 'emits-warning.ts')],
      { cwd: join(import.meta.dirname, '..'), encoding: 'utf8', env: { ...process.env, NODE_TEST_CONTEXT: undefined } },
    );
    assert.equal(result.status, 1, result.stdout + result.stderr);
    assert.match(result.stdout, /Deliberate warning from the harness fixture/);
  });
});
