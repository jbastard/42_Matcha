import { randomBytes } from 'node:crypto';
import { readFileSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';

export type Secrets = {
  postgresPassword: string;
  seedDemoPassword: string;
  turnSecret: string;
};

export function generateSecrets(): Secrets {
  return {
    postgresPassword: randomBytes(24).toString('hex'),
    seedDemoPassword: randomBytes(18).toString('base64url'),
    turnSecret: randomBytes(32).toString('hex'),
  };
}

const ENV_ASSIGNMENT = /^([A-Z][A-Z0-9_]*)=(.*)$/;

export function parseEnvLine(line: string): [name: string, value: string] | null {
  const match = ENV_ASSIGNMENT.exec(line);
  return match ? [match[1], match[2]] : null;
}

export function renderEnv(example: string, secrets: Secrets): string {
  const lines = example.split('\n').map((text) => ({ text, entry: parseEnvLine(text) }));
  const values = new Map(lines.map(({ entry }) => entry).filter((entry) => entry !== null));

  function value(name: string): string {
    const found = values.get(name);
    if (!found) throw new Error(`.env.example has no value for ${name}`);
    return found;
  }

  const user = encodeURIComponent(value('POSTGRES_USER'));
  const password = encodeURIComponent(secrets.postgresPassword);
  const databaseServerUrl = `postgres://${user}:${password}@localhost:${value('DB_PORT')}`;
  const generated = new Map([
    ['POSTGRES_PASSWORD', secrets.postgresPassword],
    ['DATABASE_URL', `${databaseServerUrl}/${encodeURIComponent(value('POSTGRES_DB'))}`],
    ['DATABASE_URL_TEST', `${databaseServerUrl}/matcha_test`],
    ['SEED_DEMO_PASSWORD', secrets.seedDemoPassword],
    ['TURN_SECRET', secrets.turnSecret],
  ]);

  for (const name of generated.keys()) {
    if (!values.has(name)) throw new Error(`.env.example has no line for ${name}`);
  }

  return lines
    .map(({ text, entry }) => {
      if (!entry) return text;
      const replacement = generated.get(entry[0]);
      return replacement === undefined ? text : `${entry[0]}=${replacement}`;
    })
    .join('\n');
}

export function initEnv(root: string, secrets: Secrets = generateSecrets()): void {
  const example = readFileSync(join(root, '.env.example'), 'utf8');
  writeFileSync(join(root, '.env'), renderEnv(example, secrets), { flag: 'wx', mode: 0o600 });
}

if (import.meta.main) {
  const root = resolve(import.meta.dirname, '../..');
  try {
    initEnv(root);
    process.stdout.write(`Created ${join(root, '.env')}\n`);
  } catch (error) {
    if (error instanceof Error && 'code' in error && error.code === 'EEXIST') {
      process.stderr.write('.env already exists; delete it first to generate a new one.\n');
    } else {
      process.stderr.write(`${error instanceof Error ? error.message : String(error)}\n`);
    }
    process.exitCode = 1;
  }
}
