import { readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { commonPasswordKeys } from '@matcha/shared/password-keys.ts';

const MIN_KEY_LENGTH = 3;
const OUTPUT = join(import.meta.dirname, '../src/common-passwords.txt');

const sources = process.argv.slice(2);
if (sources.length === 0) {
  process.stderr.write('Usage: node server/scripts/build-common-passwords.ts <commonWords.json> <passwords.json>\n');
  process.exit(1);
}

const keys = new Set<string>();
for (const source of sources) {
  const entries: unknown = JSON.parse(readFileSync(source, 'utf8'));
  if (!Array.isArray(entries)) throw new Error(`${source} is not a JSON array`);
  for (const entry of entries) {
    if (typeof entry !== 'string') continue;
    const [key] = commonPasswordKeys(entry);
    if (key !== undefined && [...key].length >= MIN_KEY_LENGTH) keys.add(key);
  }
}

writeFileSync(OUTPUT, `${[...keys].sort().join('\n')}\n`);
process.stdout.write(`${keys.size} entries written to ${OUTPUT}\n`);
