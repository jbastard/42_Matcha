import { readFileSync } from 'node:fs';
import { join } from 'node:path';
import { checkPairs } from '../src/styles/contrast.ts';
import { readTokenSheet } from '../src/styles/token-sheet.ts';

const TOKENS = join(import.meta.dirname, '../src/styles/tokens.css');

const results = checkPairs(readTokenSheet(readFileSync(TOKENS, 'utf8')));
const failures = results.filter((result) => !result.passes);

for (const { theme, foreground, background, ratio, minimum } of failures) {
  console.error(`${theme}: ${foreground} on ${background} is ${ratio.toFixed(2)}:1, needs ${minimum}:1`);
}
console.log(`${results.length - failures.length} of ${results.length} token pairs meet WCAG AA in both themes`);
if (failures.length > 0) process.exitCode = 1;
