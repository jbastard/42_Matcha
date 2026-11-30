import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, readFileSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { generateSecrets, initEnv, renderEnv } from './env-init.ts';

const example = readFileSync(new URL('../../.env.example', import.meta.url), 'utf8');
const secrets = { postgresPassword: 'pg-secret', seedDemoPassword: 'demo-secret', turnSecret: 'turn-secret' };

function parse(text: string): Map<string, string> {
  return new Map(
    text
      .split('\n')
      .filter((line) => /^[A-Z]/.test(line))
      .map((line) => [line.slice(0, line.indexOf('=')), line.slice(line.indexOf('=') + 1)]),
  );
}

describe('renderEnv', () => {
  it('fills every generated secret', () => {
    const env = parse(renderEnv(example, secrets));
    assert.equal(env.get('POSTGRES_PASSWORD'), 'pg-secret');
    assert.equal(env.get('SEED_DEMO_PASSWORD'), 'demo-secret');
    assert.equal(env.get('TURN_SECRET'), 'turn-secret');
  });

  it('builds both connection strings from POSTGRES_PASSWORD and the example values', () => {
    const env = parse(renderEnv(example, secrets));
    const url = new URL(env.get('DATABASE_URL') ?? '');
    const testUrl = new URL(env.get('DATABASE_URL_TEST') ?? '');
    for (const parsed of [url, testUrl]) {
      assert.equal(parsed.protocol, 'postgres:');
      assert.equal(parsed.username, env.get('POSTGRES_USER'));
      assert.equal(decodeURIComponent(parsed.password), env.get('POSTGRES_PASSWORD'));
      assert.equal(parsed.port, env.get('DB_PORT'));
    }
    assert.equal(url.pathname, `/${env.get('POSTGRES_DB')}`);
    assert.equal(testUrl.pathname, '/matcha_test');
  });

  it('escapes the password in the connection strings', () => {
    const env = parse(renderEnv(example, { ...secrets, postgresPassword: 'a@b/c:d' }));
    assert.equal(decodeURIComponent(new URL(env.get('DATABASE_URL') ?? '').password), 'a@b/c:d');
  });

  it('leaves comments and every other line as in the example', () => {
    const rendered = renderEnv(example, secrets).split('\n');
    const original = example.split('\n');
    const generated = ['POSTGRES_PASSWORD', 'DATABASE_URL', 'DATABASE_URL_TEST', 'SEED_DEMO_PASSWORD', 'TURN_SECRET'];
    assert.equal(rendered.length, original.length);
    original.forEach((line, index) => {
      if (!generated.includes(line.slice(0, line.indexOf('=')))) assert.equal(rendered[index], line);
    });
  });

  it('fails when the example lacks a variable it must fill', () => {
    assert.throws(() => renderEnv(example.replace(/^TURN_SECRET=.*$/m, ''), secrets), /TURN_SECRET/);
  });
});

describe('generateSecrets', () => {
  it('returns fresh values that meet the password policy length', () => {
    const first = generateSecrets();
    const second = generateSecrets();
    assert.notEqual(first.postgresPassword, second.postgresPassword);
    assert.ok(first.seedDemoPassword.length >= 10 && first.seedDemoPassword.length <= 128);
    assert.equal(first.turnSecret.length, 64);
  });
});

describe('initEnv', () => {
  function withDirectory(test: (root: string) => void): void {
    const root = mkdtempSync(join(tmpdir(), 'matcha-env-init-'));
    try {
      writeFileSync(join(root, '.env.example'), example);
      test(root);
    } finally {
      rmSync(root, { recursive: true, force: true });
    }
  }

  it('writes .env readable by its owner only', () => {
    withDirectory((root) => {
      initEnv(root, secrets);
      assert.equal(readFileSync(join(root, '.env'), 'utf8'), renderEnv(example, secrets));
      assert.equal(statSync(join(root, '.env')).mode & 0o777, 0o600);
    });
  });

  it('refuses to overwrite an existing .env', () => {
    withDirectory((root) => {
      writeFileSync(join(root, '.env'), 'KEEP=me\n');
      assert.throws(() => initEnv(root, secrets), { code: 'EEXIST' });
      assert.equal(readFileSync(join(root, '.env'), 'utf8'), 'KEEP=me\n');
    });
  });
});
