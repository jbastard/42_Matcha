import { test } from 'node:test';
import assert from 'node:assert/strict';
import { expectLog, testLogger } from '../logs.ts';

test('logs an error and asserts it', () => {
  testLogger.error('Asserted failure', { reason: 'because' });
  assert.deepEqual(expectLog('error', 'Asserted failure'), { reason: 'because' });
});
