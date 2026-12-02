import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setNow } from './clock.ts';
import { startApp, type TestApp } from '../test/app.ts';
import { getJson, postJson } from '../test/http.ts';
import { uniqueUsername } from '../test/identities.ts';
import { infoLogs } from '../test/logs.ts';
import { linkOf, waitForEmails } from '../test/mailpit.ts';
import { asCookie, logIn, sessionCookieOf, tokenOf } from '../test/session.ts';
import { createUser } from '../test/users.ts';

type Failure = { ok: false; error: { code: string; message: string } };

const DAY_MS = 86_400_000;

async function failureOf(response: Response): Promise<Failure> {
  assert.equal(response.status, 200);
  const body = (await response.json()) as Failure;
  assert.equal(body.ok, false);
  return body;
}

function median(values: number[]): number {
  return [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
}

describe('login, session and logout', () => {
  let app: TestApp;

  before(async () => {
    app = await startApp({
      config: { rateLimits: { registration: 1000, login: 1000, loginIp: 1000, resend: 1000, resendIp: 1000 } },
    });
  });

  after(async () => {
    await app.close();
  });

  describe('POST /api/auth/login', () => {
    it('opens a session for a verified user: cookie flags, hashed storage, session payload', async () => {
      const user = await createUser(app.db);
      const response = await postJson(app, '/api/auth/login', { username: user.username, password: user.password });
      assert.equal(response.status, 200);
      const body = (await response.json()) as Record<string, unknown>;
      assert.deepEqual(body, {
        ok: true,
        version: body.version,
        user: { id: user.id, username: user.username, profilePictureUrl: null },
        profileComplete: false,
        counts: { unreadConversations: 0, unreadNotifications: 0 },
      });
      assert.equal(typeof body.version, 'string');

      const header = response.headers.getSetCookie().find((cookie) => cookie.startsWith('__Host-sid='));
      assert.ok(header);
      const attributes = header.split(';').slice(1).map((attribute) => attribute.trim().toLowerCase());
      for (const required of ['httponly', 'secure', 'samesite=lax', 'path=/']) assert.ok(attributes.includes(required), required);
      assert.ok(!attributes.some((attribute) => attribute.startsWith('domain')));

      const token = tokenOf(sessionCookieOf(response));
      assert.match(token, /^[A-Za-z0-9_-]{43}$/);
      const rows = await app.db.many<{ token_hash: Buffer; user_id: string }>('SELECT token_hash, user_id FROM sessions');
      assert.equal(rows.length, 1);
      assert.equal(rows[0].user_id, user.id);
      assert.deepEqual(rows[0].token_hash, createHash('sha256').update(token).digest());
    });

    it('issues a different token at every login', async () => {
      const user = await createUser(app.db);
      const first = await logIn(app, user);
      const second = await logIn(app, user);
      assert.notEqual(tokenOf(first), tokenOf(second));
      assert.equal((await app.db.many('SELECT 1 FROM sessions')).length, 2);
    });

    it('answers the same invalid_credentials for an unknown username and a wrong password', async () => {
      const user = await createUser(app.db);
      const wrong = await failureOf(await postJson(app, '/api/auth/login', { username: user.username, password: 'not the password' }));
      const unknown = await failureOf(await postJson(app, '/api/auth/login', { username: uniqueUsername(), password: user.password }));
      assert.equal(wrong.error.code, 'invalid_credentials');
      assert.deepEqual(unknown, wrong);
    });

    it('does not set a cookie on failure', async () => {
      const user = await createUser(app.db);
      const response = await postJson(app, '/api/auth/login', { username: user.username, password: 'not the password' });
      assert.equal(response.headers.get('set-cookie'), null);
      assert.equal((await app.db.many('SELECT 1 FROM sessions')).length, 0);
    });

    it('takes as long for an unknown username as for a wrong password', async () => {
      const user = await createUser(app.db);
      const timings = { wrong: [] as number[], unknown: [] as number[] };
      for (let attempt = 0; attempt < 5; attempt += 1) {
        let started = performance.now();
        await postJson(app, '/api/auth/login', { username: user.username, password: 'not the password' });
        timings.wrong.push(performance.now() - started);
        started = performance.now();
        await postJson(app, '/api/auth/login', { username: uniqueUsername(), password: 'not the password' });
        timings.unknown.push(performance.now() - started);
      }
      assert.ok(median(timings.unknown) > median(timings.wrong) * 0.5, JSON.stringify(timings));
    });

    it('answers email_not_verified only after a correct password', async () => {
      const user = await createUser(app.db, { verified: false });
      const wrong = await failureOf(await postJson(app, '/api/auth/login', { username: user.username, password: 'not the password' }));
      assert.equal(wrong.error.code, 'invalid_credentials');
      const right = await postJson(app, '/api/auth/login', { username: user.username, password: user.password });
      assert.equal((await failureOf(right)).error.code, 'email_not_verified');
      assert.equal(right.headers.get('set-cookie'), null);
    });

    it('lowercases the username and applies the registration normalisation to the password', async () => {
      const user = await createUser(app.db, { password: 'café violet kettle 42' });
      const response = await postJson(app, '/api/auth/login', {
        username: ` ${user.username.toUpperCase()} `,
        password: '  café violet kettle 42 ',
      });
      assert.equal(response.status, 200);
      assert.equal(((await response.json()) as { ok: boolean }).ok, true);
    });

    it('rejects a malformed body with 400 invalid_request and the failing fields', async () => {
      for (const body of [{}, { username: 'a b', password: 'x' }, { username: uniqueUsername(), password: '' }]) {
        const response = await postJson(app, '/api/auth/login', body);
        assert.equal(response.status, 400);
        const { error } = (await response.json()) as { error: { code: string; fields: Record<string, string> } };
        assert.equal(error.code, 'invalid_request');
        assert.ok(Object.keys(error.fields).length > 0);
      }
    });

    it('logs a failed login at info with the route, username and IP, and no password', async () => {
      const username = uniqueUsername();
      await postJson(app, '/api/auth/login', { username, password: 'a secret that must not leak' });
      const [entry] = infoLogs('Failed login');
      assert.equal(entry.route, 'POST /api/auth/login');
      assert.equal(entry.username, username);
      assert.equal(typeof entry.ip, 'string');
      assert.ok(!JSON.stringify(entry).includes('secret'));
    });
  });

  describe('GET /api/session', () => {
    it('answers a null user without a valid cookie', async () => {
      const bare = await getJson(app, '/api/session');
      assert.equal(bare.status, 200);
      const body = (await bare.json()) as { version: string; user: null };
      assert.equal(body.user, null);
      assert.deepEqual(Object.keys(body).sort(), ['user', 'version']);
      const health = (await (await fetch(`${app.url}/health`)).json()) as { version: string };
      assert.equal(body.version, health.version);

      const forged = await getJson(app, '/api/session', asCookie(`__Host-sid=${'A'.repeat(43)}`));
      assert.equal(((await forged.json()) as { user: null }).user, null);
    });

    it('answers the user, an incomplete profile and zero counts with a valid cookie', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const response = await getJson(app, '/api/session', asCookie(cookie));
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        version: ((await (await fetch(`${app.url}/health`)).json()) as { version: string }).version,
        user: { id: user.id, username: user.username, profilePictureUrl: null },
        profileComplete: false,
        counts: { unreadConversations: 0, unreadNotifications: 0 },
      });
    });

    it('is sent with no-store', async () => {
      assert.equal((await getJson(app, '/api/session')).headers.get('cache-control'), 'no-store');
    });
  });

  describe('session expiry', () => {
    const start = new Date('2030-01-01T00:00:00Z');

    async function userOf(cookie: string): Promise<unknown> {
      return ((await (await getJson(app, '/api/session', asCookie(cookie))).json()) as { user: unknown }).user;
    }

    it('rejects a session idle for more than 7 days and accepts one idle for less', async () => {
      const user = await createUser(app.db);
      setNow(start);
      const cookie = await logIn(app, user);
      setNow(new Date(start.getTime() + 7 * DAY_MS - 1000));
      assert.ok(await userOf(cookie));
      setNow(new Date(start.getTime() + 14 * DAY_MS));
      assert.equal(await userOf(cookie), null);
    });

    it('moves the idle expiry on every authenticated request', async () => {
      const user = await createUser(app.db);
      setNow(start);
      const cookie = await logIn(app, user);
      for (const day of [6, 12, 18, 24]) {
        setNow(new Date(start.getTime() + day * DAY_MS));
        assert.ok(await userOf(cookie), `day ${day}`);
      }
    });

    it('rejects a session older than 30 days even when it was just used', async () => {
      const user = await createUser(app.db);
      setNow(start);
      const cookie = await logIn(app, user);
      for (const day of [6, 12, 18, 24, 29]) {
        setNow(new Date(start.getTime() + day * DAY_MS));
        assert.ok(await userOf(cookie), `day ${day}`);
      }
      setNow(new Date(start.getTime() + 30 * DAY_MS + 1000));
      assert.equal(await userOf(cookie), null);
    });
  });

  describe('POST /api/auth/logout', () => {
    it('deletes the session, clears the cookie and makes the old cookie read as logged out', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const other = await logIn(app, user);

      const response = await postJson(app, '/api/auth/logout', undefined, asCookie(cookie));
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {});
      const cleared = response.headers.getSetCookie().find((header) => header.startsWith('__Host-sid='));
      assert.ok(cleared);
      assert.match(cleared, /^__Host-sid=;/);
      assert.match(cleared, /Expires=Thu, 01 Jan 1970/);
      assert.match(cleared, /Path=\//);

      const session = (await (await getJson(app, '/api/session', asCookie(cookie))).json()) as { user: unknown };
      assert.equal(session.user, null);
      assert.equal((await app.db.many('SELECT 1 FROM sessions')).length, 1);
      const kept = (await (await getJson(app, '/api/session', asCookie(other))).json()) as { user: unknown };
      assert.ok(kept.user);
    });

    it('answers 200 and clears the cookie when the session is already gone', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      await postJson(app, '/api/auth/logout', undefined, asCookie(cookie));

      const response = await postJson(app, '/api/auth/logout', undefined, asCookie(cookie));
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {});
      assert.match(response.headers.getSetCookie().find((header) => header.startsWith('__Host-sid=')) ?? '', /^__Host-sid=;/);
    });

    it('answers 200 without any cookie', async () => {
      const response = await postJson(app, '/api/auth/logout');
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {});
    });
  });

  describe('POST /api/auth/verify/resend', () => {
    it('sends a new link and invalidates the previous one', async () => {
      const user = await createUser(app.db, { verified: false });
      const first = await postJson(app, '/api/auth/verify/resend', { username: user.username, password: user.password });
      assert.deepEqual(await first.json(), { ok: true });
      const [firstEmail] = await waitForEmails(user.email, 1);
      const firstToken = linkOf(firstEmail).searchParams.get('token') ?? '';

      await postJson(app, '/api/auth/verify/resend', { username: user.username, password: user.password });
      const emails = await waitForEmails(user.email, 2);
      const secondToken = emails
        .map((email) => linkOf(email).searchParams.get('token') ?? '')
        .find((token) => token !== firstToken);
      assert.ok(secondToken);
      assert.equal((await app.db.many('SELECT 1 FROM one_time_tokens WHERE user_id = $1', [user.id])).length, 1);

      const stale = await failureOf(await postJson(app, '/api/auth/verify', { token: firstToken }));
      assert.equal(stale.error.code, 'invalid_token');
      const fresh = await postJson(app, '/api/auth/verify', { token: secondToken });
      assert.deepEqual(await fresh.json(), { ok: true });
      await logIn(app, user);
    });

    it('answers invalid_credentials for an unknown username and a wrong password, and sends nothing', async () => {
      const user = await createUser(app.db, { verified: false });
      const wrong = await failureOf(await postJson(app, '/api/auth/verify/resend', { username: user.username, password: 'not the password' }));
      const unknown = await failureOf(await postJson(app, '/api/auth/verify/resend', { username: uniqueUsername(), password: user.password }));
      assert.equal(wrong.error.code, 'invalid_credentials');
      assert.deepEqual(unknown, wrong);
      assert.equal((await app.db.many('SELECT 1 FROM one_time_tokens')).length, 0);
    });

    it('answers already_verified for a verified user with the right password', async () => {
      const user = await createUser(app.db);
      const result = await failureOf(await postJson(app, '/api/auth/verify/resend', { username: user.username.toUpperCase(), password: user.password }));
      assert.equal(result.error.code, 'already_verified');
      const wrong = await failureOf(await postJson(app, '/api/auth/verify/resend', { username: user.username, password: 'not the password' }));
      assert.equal(wrong.error.code, 'invalid_credentials');
    });

    it('rejects a malformed body with 400', async () => {
      assert.equal((await postJson(app, '/api/auth/verify/resend', { username: 'a b' })).status, 400);
    });
  });
});

describe('login and resend rate limits', () => {
  async function withLimits(
    limits: { login?: number; loginIp?: number; resend?: number; resendIp?: number },
    run: (app: TestApp) => Promise<void>,
  ): Promise<void> {
    const app = await startApp({ config: { rateLimits: { registration: 1000, ...limits } } });
    try {
      await run(app);
    } finally {
      await app.close();
    }
  }

  it('answers rate_limited with Retry-After once failed logins pass the limit for one IP and username, and logs it', async () => {
    await withLimits({ login: 3, loginIp: 1000 }, async (app) => {
      const user = await createUser(app.db);
      const attempt = (username: string, password: string) => postJson(app, '/api/auth/login', { username, password });
      for (let count = 0; count < 3; count += 1) {
        assert.equal((await failureOf(await attempt(user.username, 'not the password'))).error.code, 'invalid_credentials');
      }
      const limited = await attempt(user.username, user.password);
      assert.equal((await failureOf(limited)).error.code, 'rate_limited');
      assert.ok(Number(limited.headers.get('retry-after')) > 0);
      assert.equal(infoLogs('Rate limited')[0].username, user.username);

      const another = await createUser(app.db);
      assert.equal((await attempt(another.username, another.password)).headers.get('set-cookie') !== null, true);
    });
  });

  it('limits login per IP across usernames', async () => {
    await withLimits({ login: 1000, loginIp: 3 }, async (app) => {
      for (let count = 0; count < 3; count += 1) {
        await failureOf(await postJson(app, '/api/auth/login', { username: uniqueUsername(), password: 'not the password' }));
      }
      const limited = await failureOf(await postJson(app, '/api/auth/login', { username: uniqueUsername(), password: 'not the password' }));
      assert.equal(limited.error.code, 'rate_limited');
    });
  });

  it('limits verification resend per user and per IP', async () => {
    await withLimits({ resend: 2, resendIp: 1000 }, async (app) => {
      const user = await createUser(app.db, { verified: false });
      const body = { username: user.username, password: user.password };
      await postJson(app, '/api/auth/verify/resend', body);
      await postJson(app, '/api/auth/verify/resend', body);
      assert.equal((await failureOf(await postJson(app, '/api/auth/verify/resend', body))).error.code, 'rate_limited');
    });
    await withLimits({ resend: 1000, resendIp: 2 }, async (app) => {
      for (let count = 0; count < 2; count += 1) {
        await postJson(app, '/api/auth/verify/resend', { username: uniqueUsername(), password: 'whatever it is' });
      }
      const limited = await postJson(app, '/api/auth/verify/resend', { username: uniqueUsername(), password: 'whatever it is' });
      assert.equal((await failureOf(limited)).error.code, 'rate_limited');
    });
  });
});
