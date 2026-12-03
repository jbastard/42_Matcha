import { describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { resolve } from 'node:path';
import { parseConfig } from './config.ts';

const valid = {
  NODE_ENV: 'development',
  PORT: '3000',
  PUBLIC_URL: 'http://localhost:5173',
  DATABASE_URL: 'postgres://matcha:secret@localhost:5433/matcha',
  SMTP_HOST: 'localhost',
  SMTP_PORT: '1026',
  MAIL_FROM: 'Matcha <no-reply@matcha.localhost>',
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
        rateLimits: { global: 600, registration: 5, login: 10, loginIp: 100, resend: 3, resendIp: 10, passwordReset: 3, passwordResetIp: 10, sensitiveAccount: 5, emailChange: 3, profileWrites: 60, reads: 120, upload: 20, geocoding: 10 },
        smtp: { host: 'localhost', port: 1026, secure: false, user: null, pass: null },
        mailFrom: 'Matcha <no-reply@matcha.localhost>',
        uploadsDir: resolve('data/uploads'),
        nominatim: { url: 'https://nominatim.openstreetmap.org', email: null, intervalMs: 1000, timeoutMs: 5000 },
      },
    });
  });

  it('reads the SMTP settings and the registration rate limit', () => {
    const result = parseConfig({
      ...valid,
      SMTP_SECURE: 'true',
      SMTP_USER: 'mailer',
      SMTP_PASS: 'secret',
      RATE_LIMIT_REGISTRATION: '2',
    });
    assert.ok(result.ok);
    assert.deepEqual(result.config.smtp, { host: 'localhost', port: 1026, secure: true, user: 'mailer', pass: 'secret' });
    assert.equal(result.config.rateLimits.registration, 2);
  });

  it('reads the login and resend rate limits', () => {
    const result = parseConfig({
      ...valid,
      RATE_LIMIT_LOGIN: '4',
      RATE_LIMIT_LOGIN_IP: '40',
      RATE_LIMIT_RESEND: '2',
      RATE_LIMIT_RESEND_IP: '20',
    });
    assert.ok(result.ok);
    assert.deepEqual(result.config.rateLimits, { global: 600, registration: 5, login: 4, loginIp: 40, resend: 2, resendIp: 20, passwordReset: 3, passwordResetIp: 10, sensitiveAccount: 5, emailChange: 3, profileWrites: 60, reads: 120, upload: 20, geocoding: 10 });
  });

  it('reads the password reset rate limits', () => {
    const result = parseConfig({ ...valid, RATE_LIMIT_PASSWORD_RESET: '2', RATE_LIMIT_PASSWORD_RESET_IP: '20' });
    assert.ok(result.ok);
    assert.equal(result.config.rateLimits.passwordReset, 2);
    assert.equal(result.config.rateLimits.passwordResetIp, 20);
  });

  it('reads the sensitive account rate limit', () => {
    const result = parseConfig({ ...valid, RATE_LIMIT_SENSITIVE_ACCOUNT: '2' });
    assert.ok(result.ok);
    assert.equal(result.config.rateLimits.sensitiveAccount, 2);
  });

  it('reads the email change rate limit', () => {
    const result = parseConfig({ ...valid, RATE_LIMIT_EMAIL_CHANGE: '2' });
    assert.ok(result.ok);
    assert.equal(result.config.rateLimits.emailChange, 2);
  });

  it('reads the profile writes rate limit', () => {
    const result = parseConfig({ ...valid, RATE_LIMIT_PROFILE_WRITES: '7' });
    assert.ok(result.ok);
    assert.equal(result.config.rateLimits.profileWrites, 7);
  });

  it('reads the reads rate limit', () => {
    const result = parseConfig({ ...valid, RATE_LIMIT_READS: '9' });
    assert.ok(result.ok);
    assert.equal(result.config.rateLimits.reads, 9);
  });

  it('reads the upload rate limit', () => {
    const result = parseConfig({ ...valid, RATE_LIMIT_UPLOAD: '4' });
    assert.ok(result.ok);
    assert.equal(result.config.rateLimits.upload, 4);
  });

  it('reads the geocoding rate limit and the Nominatim settings', () => {
    const result = parseConfig({ ...valid, RATE_LIMIT_GEOCODING: '3', NOMINATIM_URL: 'http://127.0.0.1:8088', NOMINATIM_EMAIL: 'ops@example.com' });
    assert.ok(result.ok);
    assert.equal(result.config.rateLimits.geocoding, 3);
    assert.equal(result.config.nominatim.url, 'http://127.0.0.1:8088');
    assert.equal(result.config.nominatim.email, 'ops@example.com');
  });

  it('rejects a NOMINATIM_URL that is not an http URL', () => {
    assert.deepEqual(parseConfig({ ...valid, NOMINATIM_URL: 'ftp://example.com' }), {
      ok: false,
      errors: ['NOMINATIM_URL must be a URL starting with http:// or https://'],
    });
  });

  it('resolves UPLOADS_DIR against the working directory', () => {
    const result = parseConfig({ ...valid, UPLOADS_DIR: 'elsewhere/photos' });
    assert.ok(result.ok);
    assert.equal(result.config.uploadsDir, resolve('elsewhere/photos'));
  });

  it('rejects a password reset rate limit that is not a positive whole number', () => {
    assert.deepEqual(parseConfig({ ...valid, RATE_LIMIT_PASSWORD_RESET: '0' }), {
      ok: false,
      errors: ['RATE_LIMIT_PASSWORD_RESET must be a positive whole number'],
    });
  });

  it('rejects a login rate limit that is not a positive whole number', () => {
    const result = parseConfig({ ...valid, RATE_LIMIT_LOGIN: '0' });
    assert.deepEqual(result, { ok: false, errors: ['RATE_LIMIT_LOGIN must be a positive whole number'] });
  });

  it('treats empty SMTP credentials as absent', () => {
    const result = parseConfig({ ...valid, SMTP_USER: '', SMTP_PASS: '' });
    assert.ok(result.ok);
    assert.equal(result.config.smtp.user, null);
    assert.equal(result.config.smtp.pass, null);
  });

  it('rejects an SMTP_SECURE that is not true or false', () => {
    assert.deepEqual(parseConfig({ ...valid, SMTP_SECURE: 'yes' }), {
      ok: false,
      errors: ['SMTP_SECURE must be true or false'],
    });
  });

  it('rejects a registration rate limit that is not a positive whole number', () => {
    assert.deepEqual(parseConfig({ ...valid, RATE_LIMIT_REGISTRATION: '0' }), {
      ok: false,
      errors: ['RATE_LIMIT_REGISTRATION must be a positive whole number'],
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
    assert.equal(parseConfig({ ...valid, TURN_SECRET: 'x', DATABASE_URL_TEST: '' }).ok, true);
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
      errors: [
        'NODE_ENV is missing',
        'PORT is missing',
        'PUBLIC_URL is missing',
        'DATABASE_URL is missing',
        'SMTP_HOST is missing',
        'SMTP_PORT is missing',
        'MAIL_FROM is missing',
      ],
    });
  });

  it('reports every invalid variable at once', () => {
    assert.deepEqual(
      parseConfig({
        NODE_ENV: 'staging',
        PORT: '70000',
        PUBLIC_URL: 'http://localhost:5173/app',
        DATABASE_URL: 'mysql://localhost/matcha',
        SMTP_HOST: 'localhost',
        SMTP_PORT: '0',
        MAIL_FROM: 'Matcha',
      }),
      {
        ok: false,
        errors: [
          'NODE_ENV must be one of development, test, production',
          'PORT must be a port number between 1 and 65535',
          'PUBLIC_URL must be an origin, with no path, query or fragment',
          'DATABASE_URL must be a URL starting with postgres:// or postgresql://',
          'SMTP_PORT must be a port number between 1 and 65535',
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
