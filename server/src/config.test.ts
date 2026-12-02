import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { parseConfig } from './config.ts';

const valid = {
  NODE_ENV: 'development',
  PORT: '3000',
  PUBLIC_URL: 'http://localhost:5173',
  DATABASE_URL: 'postgres://matcha:secret@localhost:5433/matcha',
};

describe('parseConfig', () => {
  it('accepts a full valid environment', () => {
    assert.deepEqual(parseConfig(valid), {
      ok: true,
      config: {
        nodeEnv: 'development',
        port: 3000,
        publicUrl: 'http://localhost:5173',
        databaseUrl: 'postgres://matcha:secret@localhost:5433/matcha',
        databaseUrlTest: null,
        rateLimits: { global: 600 },
      },
    });
  });

  it('reads the global rate limit from RATE_LIMIT_GLOBAL', () => {
    const result = parseConfig({ ...valid, RATE_LIMIT_GLOBAL: '5' });
    assert.equal(result.ok && result.config.rateLimits.global, 5);
  });

  it('rejects a rate limit that is not a positive whole number', () => {
    for (const RATE_LIMIT_GLOBAL of ['0', '-1', '1.5', 'abc', '1e3']) {
      assert.deepEqual(parseConfig({ ...valid, RATE_LIMIT_GLOBAL }), {
        ok: false,
        errors: ['RATE_LIMIT_GLOBAL must be a positive whole number'],
      }, RATE_LIMIT_GLOBAL);
    }
  });

  it('ignores variables it does not read', () => {
    assert.equal(parseConfig({ ...valid, SMTP_HOST: 'localhost', DATABASE_URL_TEST: '' }).ok, true);
  });

  it('normalises a trailing slash on PUBLIC_URL', () => {
    const result = parseConfig({ ...valid, PUBLIC_URL: 'https://matcha.dishaah.fr/' });
    assert.equal(result.ok && result.config.publicUrl, 'https://matcha.dishaah.fr');
  });

  it('requires DATABASE_URL_TEST under test', () => {
    assert.deepEqual(parseConfig({ ...valid, NODE_ENV: 'test' }), {
      ok: false,
      errors: ['DATABASE_URL_TEST is missing'],
    });
    const result = parseConfig({
      ...valid,
      NODE_ENV: 'test',
      DATABASE_URL_TEST: 'postgres://matcha:secret@localhost:5433/matcha_test',
    });
    assert.equal(result.ok && result.config.databaseUrlTest, 'postgres://matcha:secret@localhost:5433/matcha_test');
  });

  it('reports every missing variable at once', () => {
    assert.deepEqual(parseConfig({ PORT: '  ' }), {
      ok: false,
      errors: ['NODE_ENV is missing', 'PORT is missing', 'PUBLIC_URL is missing', 'DATABASE_URL is missing'],
    });
  });

  it('reports every invalid variable at once', () => {
    assert.deepEqual(
      parseConfig({
        NODE_ENV: 'staging',
        PORT: '70000',
        PUBLIC_URL: 'http://localhost:5173/app',
        DATABASE_URL: 'mysql://localhost/matcha',
      }),
      {
        ok: false,
        errors: [
          'NODE_ENV must be one of development, test, production',
          'PORT must be a port number between 1 and 65535',
          'PUBLIC_URL must be an origin, with no path, query or fragment',
          'DATABASE_URL must be a URL starting with postgres:// or postgresql://',
        ],
      },
    );
  });

  it('rejects ports that are not whole numbers', () => {
    for (const PORT of ['0', '3000.5', '-1', '3e3', 'abc']) {
      assert.equal(parseConfig({ ...valid, PORT }).ok, false, PORT);
    }
  });

  it('rejects a PUBLIC_URL that is not http or https', () => {
    assert.equal(parseConfig({ ...valid, PUBLIC_URL: 'ftp://localhost' }).ok, false);
    assert.equal(parseConfig({ ...valid, PUBLIC_URL: 'localhost:5173' }).ok, false);
  });
});
