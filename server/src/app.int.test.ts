import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createDb } from './db.ts';
import { readVersion } from './version.ts';
import { CONTENT_SECURITY_POLICY, cspDirectives, SECURITY_HEADERS } from '@matcha/shared/test/security-headers.ts';
import { silentLogger, startApp, type TestApp } from '../test/app.ts';
import { expectLog } from '../test/logs.ts';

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
        assert.equal(typeof expectLog('error', 'Health check failed').error, 'string');
      } finally {
        await unreachable.close();
      }
    });
  });

  describe('unknown /api route', () => {
    it('answers 404 not_found JSON that is never cached', async () => {
      const response = await fetch(`${app.url}/api/does-not-exist?token=secret`, {
        method: 'POST',
        headers: { Origin: app.origin },
      });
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

  describe('/api request plumbing', () => {
    type ApiResult = { status: number; body: { error?: { code: string; message: string } }; headers: Headers };

    async function post(
      path: string,
      { origin = app.origin as string | null, headers = {}, body }: { origin?: string | null; headers?: Record<string, string>; body?: string } = {},
    ): Promise<ApiResult> {
      const response = await fetch(`${app.url}${path}`, {
        method: 'POST',
        headers: { ...(origin === null ? {} : { Origin: origin }), ...headers },
        body,
      });
      return { status: response.status, body: await response.json(), headers: response.headers };
    }

    const json = { 'Content-Type': 'application/json' };

    describe('Origin check', () => {
      it('answers 403 forbidden to a POST without an Origin', async () => {
        const response = await post('/api/does-not-exist', { origin: null });
        assert.equal(response.status, 403);
        assert.equal(response.body.error?.code, 'forbidden');
      });

      it('answers 403 forbidden to a POST with a foreign Origin', async () => {
        for (const origin of ['https://evil.example', `${app.origin}.evil.example`, 'null']) {
          const response = await post('/api/does-not-exist', { origin });
          assert.equal(response.status, 403, origin);
          assert.equal(response.body.error?.code, 'forbidden', origin);
        }
      });

      it('lets a POST with the app origin reach the route', async () => {
        const response = await post('/api/does-not-exist');
        assert.equal(response.status, 404);
        assert.equal(response.body.error?.code, 'not_found');
      });

      it('does not ask a GET for an Origin', async () => {
        const response = await fetch(`${app.url}/api/does-not-exist`);
        assert.equal(response.status, 404);
      });
    });

    describe('request body', () => {
      it('answers 415 unsupported_media_type to a body that is not JSON', async () => {
        for (const contentType of ['text/plain', 'application/x-www-form-urlencoded', 'multipart/form-data; boundary=x']) {
          const response = await post('/api/does-not-exist', { headers: { 'Content-Type': contentType }, body: 'a=1' });
          assert.equal(response.status, 415, contentType);
          assert.equal(response.body.error?.code, 'unsupported_media_type', contentType);
        }
      });

      it('answers 413 payload_too_large to a JSON body over 16 kB', async () => {
        const response = await post('/api/does-not-exist', {
          headers: json,
          body: JSON.stringify({ filler: 'x'.repeat(16 * 1024) }),
        });
        assert.equal(response.status, 413);
        assert.equal(response.body.error?.code, 'payload_too_large');
      });

      it('accepts a JSON body just under 16 kB', async () => {
        const response = await post('/api/does-not-exist', {
          headers: json,
          body: JSON.stringify({ filler: 'x'.repeat(15 * 1024) }),
        });
        assert.equal(response.status, 404);
      });

      it('answers 400 invalid_request to malformed JSON', async () => {
        const response = await post('/api/does-not-exist', { headers: json, body: '{"broken":' });
        assert.equal(response.status, 400);
        assert.equal(response.body.error?.code, 'invalid_request');
      });

      it('lets a POST with no body reach the route', async () => {
        const response = await post('/api/does-not-exist');
        assert.equal(response.status, 404);
      });
    });

    describe('global rate limit', () => {
      let limited: TestApp;

      before(async () => {
        limited = await startApp({ config: { rateLimits: { global: 3 } } });
      });

      after(async () => {
        await limited.close();
      });

      it('answers 200 rate_limited with Retry-After over the per-IP limit', async () => {
        for (let hit = 1; hit <= 3; hit += 1) {
          assert.equal((await fetch(`${limited.url}/api/does-not-exist`)).status, 404, `hit ${hit}`);
        }
        const response = await fetch(`${limited.url}/api/does-not-exist`);
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('cache-control'), 'no-store');
        assert.match(response.headers.get('retry-after') ?? '', /^[1-9]\d*$/);
        const body = (await response.json()) as { ok: boolean; error: { code: string; message: string } };
        assert.equal(body.ok, false);
        assert.equal(body.error.code, 'rate_limited');
        assert.equal(typeof body.error.message, 'string');
      });

      it('counts only /api routes', async () => {
        for (let hit = 1; hit <= 5; hit += 1) {
          assert.equal((await fetch(`${limited.url}/health`)).status, 200, `hit ${hit}`);
        }
      });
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
        assert.deepEqual(cspDirectives(response.headers.get('content-security-policy')), cspDirectives(CONTENT_SECURITY_POLICY));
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
