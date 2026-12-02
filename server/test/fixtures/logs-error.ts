import { test } from 'node:test';
import { testLogger } from '../logs.ts';

test('logs an error nobody asserts', () => {
  testLogger.error('Unasserted failure');
});
