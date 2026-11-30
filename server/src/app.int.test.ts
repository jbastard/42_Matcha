import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from './db.ts';
import { readVersion } from './version.ts';
import { silentLogger, startApp, type TestApp } from '../test/app.ts';

const CONTENT_SECURITY_POLICY =
  "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data: blob: https://tile.openstreetmap.org; connect-src 'self'; media-src 'self' blob:; font-src 'self'; object-src 'none'; base-uri 'self'; form-action 'self'; frame-ancestors 'none'";

const PERMISSIONS_POLICY =
  'camera=(self), microphone=(self), geolocation=(self), accelerometer=(), bluetooth=(), display-capture=(), gyroscope=(), hid=(), idle-detection=(), magnetometer=(), midi=(), payment=(), publickey-credentials-get=(), screen-wake-lock=(), serial=(), usb=(), xr-spatial-tracking=()';

const SECURITY_HEADERS = {
  'strict-transport-security': 'max-age=31536000',
  'x-content-type-options': 'nosniff',
  'referrer-policy': 'strict-origin-when-cross-origin',
  'permissions-policy': PERMISSIONS_POLICY,
};

function directives(policy: string | null): string[] {
  return (policy ?? '').split(';').map((directive) => directive.trim());
}

describe('app', () => {
  let app: TestApp;

  before(async () => {
    app = await startApp();
  });

  after(async () => {
    await app.close();
  });

  describe('GET /health', () => {
    it('answers 200 with the package version when the database answers', async () => {
      const response = await fetch(`${app.url}/health`);
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { status: 'ok', version: readVersion() });
    });

    it('answers 503 with the package version when the database cannot be reached', async () => {
      const unreachable = await startApp({
        db: createDb('postgres://matcha:wrong@127.0.0.1:1/matcha_test', silentLogger),
      });
      try {
        const response = await fetch(`${unreachable.url}/health`);
        assert.equal(response.status, 503);
        assert.deepEqual(await response.json(), { status: 'error', version: readVersion() });
      } finally {
        await unreachable.close();
      }
    });
  });

  describe('unknown /api route', () => {
    it('answers 404 not_found JSON that is never cached', async () => {
      const response = await fetch(`${app.url}/api/does-not-exist?token=secret`, { method: 'POST' });
      assert.equal(response.status, 404);
      assert.equal(response.headers.get('cache-control'), 'no-store');
      assert.match(response.headers.get('content-type') ?? '', /^application\/json/);
      const body = (await response.json()) as { error: { code: string; message: string } };
      assert.equal(body.error.code, 'not_found');
      assert.equal(typeof body.error.message, 'string');
    });

    it('answers 404 JSON on /api itself', async () => {
      const response = await fetch(`${app.url}/api`);
      assert.equal(response.status, 404);
      assert.match(response.headers.get('content-type') ?? '', /^application\/json/);
    });
  });

  describe('client', () => {
    it('answers index.html on a deep link', async () => {
      const response = await fetch(`${app.url}/some/deep/link`);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type') ?? '', /^text\/html/);
      assert.match(await response.text(), /<title>Matcha test client<\/title>/);
    });

    it('answers index.html on the root path', async () => {
      const response = await fetch(`${app.url}/`);
      assert.equal(response.status, 200);
      assert.match(await response.text(), /<title>Matcha test client<\/title>/);
    });

    it('serves a built asset with its content type', async () => {
      const response = await fetch(`${app.url}/assets/app.js`);
      assert.equal(response.status, 200);
      assert.match(response.headers.get('content-type') ?? '', /^text\/javascript/);
      assert.match(await response.text(), /textContent = 'Matcha'/);
    });
  });

  describe('security headers', () => {
    let production: TestApp;

    before(async () => {
      production = await startApp({ config: { nodeEnv: 'production' } });
    });

    after(async () => {
      await production.close();
    });

    for (const [name, path] of [
      ['the document', '/'],
      ['an /api response', '/api/does-not-exist'],
    ]) {
      it(`sets every header of the security spec on ${name} in production`, async () => {
        const response = await fetch(`${production.url}${path}`);
        assert.deepEqual(directives(response.headers.get('content-security-policy')), directives(CONTENT_SECURITY_POLICY));
        for (const [header, value] of Object.entries(SECURITY_HEADERS)) {
          assert.equal(response.headers.get(header), value, header);
        }
      });
    }

    it('sets no security header outside production', async () => {
      const response = await fetch(`${app.url}/`);
      for (const header of [...Object.keys(SECURITY_HEADERS), 'content-security-policy']) {
        assert.equal(response.headers.get(header), null, header);
      }
    });

    it('does not reveal Express', async () => {
      const response = await fetch(`${production.url}/`);
      assert.equal(response.headers.get('x-powered-by'), null);
    });
  });
});
