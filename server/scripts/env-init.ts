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

const LINE = /^([A-Z][A-Z0-9_]*)=(.*)$/;

export function renderEnv(example: string, secrets: Secrets): string {
  const values = new Map<string, string>();
  for (const line of example.split('\n')) {
    const match = LINE.exec(line);
    if (match) values.set(match[1], match[2]);
  }

  function value(name: string): string {
    const found = values.get(name);
    if (!found) throw new Error(`.env.example has no value for ${name}`);
    return found;
  }

  const user = encodeURIComponent(value('POSTGRES_USER'));
  const password = encodeURIComponent(secrets.postgresPassword);
  const server = `postgres://${user}:${password}@localhost:${value('DB_PORT')}`;
  const generated = new Map([
    ['POSTGRES_PASSWORD', secrets.postgresPassword],
    ['DATABASE_URL', `${server}/${encodeURIComponent(value('POSTGRES_DB'))}`],
    ['DATABASE_URL_TEST', `${server}/matcha_test`],
    ['SEED_DEMO_PASSWORD', secrets.seedDemoPassword],
    ['TURN_SECRET', secrets.turnSecret],
  ]);

  for (const name of generated.keys()) {
    if (!values.has(name)) throw new Error(`.env.example has no line for ${name}`);
  }

  return example
    .split('\n')
    .map((line) => {
      const name = LINE.exec(line)?.[1];
      const replacement = name === undefined ? undefined : generated.get(name);
      return replacement === undefined ? line : `${name}=${replacement}`;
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
