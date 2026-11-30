import { test } from 'node:test';

test('emits a process warning', async () => {
  process.emitWarning('Deliberate warning from the harness fixture');
  await new Promise((resolve) => setTimeout(resolve, 50));
});
