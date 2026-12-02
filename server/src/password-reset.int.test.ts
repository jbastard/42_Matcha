import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setNow } from './clock.ts';
import { startApp, type TestApp } from '../test/app.ts';
import { getJson, postJson } from '../test/http.ts';
import { uniqueEmail } from '../test/identities.ts';
import { infoLogs } from '../test/logs.ts';
import { linkOf, waitForEmail, waitForEmails } from '../test/mailpit.ts';
import { asCookie, logIn } from '../test/session.ts';
import { createUser, type TestUser } from '../test/users.ts';

type Failure = { ok: false; error: { code: string; message: string; fields?: Record<string, string> } };

const HOUR_MS = 3_600_000;
const NEW_PASSWORD = 'amber lantern orchard 77';

async function failureOf(response: Response): Promise<Failure> {
  assert.equal(response.status, 200);
  const body = (await response.json()) as Failure;
  assert.equal(body.ok, false);
  return body;
}

async function expectOk(response: Response): Promise<void> {
  assert.equal(response.status, 200);
  assert.deepEqual(await response.json(), { ok: true });
}

describe('password reset', () => {
  let app: TestApp;

  before(async () => {
    app = await startApp({
      config: { rateLimits: { login: 1000, loginIp: 1000, passwordReset: 1000, passwordResetIp: 1000 } },
    });
  });

  after(async () => {
    await app.close();
  });

  const requestReset = (email: string) => postJson(app, '/api/auth/password-reset/request', { email });
  const reset = (token: string, password: string = NEW_PASSWORD) => postJson(app, '/api/auth/password-reset', { token, password });

  const requested = new Map<string, number>();

  async function resetTokenOf(user: Pick<TestUser, 'email'>): Promise<string> {
    const count = (requested.get(user.email) ?? 0) + 1;
    requested.set(user.email, count);
    await expectOk(await requestReset(user.email));
    const emails = await waitForEmails(user.email, count);
    const tokens = emails.map((email) => linkOf(email).searchParams.get('token') ?? '');
    const sent = tokens.filter((token) => !used.has(token));
    assert.equal(sent.length, 1);
    used.add(sent[0]);
    return sent[0];
  }
  const used = new Set<string>();

  describe('POST /api/auth/password-reset/request', () => {
    it('answers the same for an existing and a non-existing email, and mails only the existing one', async () => {
      const user = await createUser(app.db);
      const missing = uniqueEmail();
      const unknown = await requestReset(missing);
      const known = await requestReset(user.email);
      assert.equal(known.status, 200);
      assert.equal(unknown.status, 200);
      assert.deepEqual(await known.json(), { ok: true });
      assert.deepEqual(await unknown.json(), { ok: true });

      const email = await waitForEmail(user.email);
      assert.equal(email.subject, 'Reset your Matcha password');
      const link = linkOf(email);
      assert.equal(link.pathname, '/reset-password');
      assert.match(link.searchParams.get('token') ?? '', /^[A-Za-z0-9_-]{43}$/);
      assert.equal(link.search.startsWith('?token='), true);
      await assert.rejects(waitForEmail(missing, 400));
      assert.equal((await app.db.many('SELECT 1 FROM one_time_tokens')).length, 1);
    });

    it('matches the email case-insensitively after trimming', async () => {
      const user = await createUser(app.db);
      await expectOk(await requestReset(`  ${user.email.toUpperCase()} `));
      await waitForEmail(user.email);
    });

    it('mails the current email, never the pending one', async () => {
      const user = await createUser(app.db);
      const pending = uniqueEmail();
      await app.db.query('UPDATE users SET pending_email = $2 WHERE id = $1', [user.id, pending]);
      await expectOk(await requestReset(user.email));
      await waitForEmail(user.email);
      await assert.rejects(waitForEmail(pending, 400));
      await expectOk(await requestReset(pending));
      await assert.rejects(waitForEmail(pending, 400));
    });

    it('mails an unverified user too', async () => {
      const user = await createUser(app.db, { verified: false });
      await expectOk(await requestReset(user.email));
      await waitForEmail(user.email);
    });

    it('rejects a malformed body with 400 invalid_request', async () => {
      for (const body of [{}, { email: 'not an email' }, { email: 12 }]) {
        const response = await postJson(app, '/api/auth/password-reset/request', body);
        assert.equal(response.status, 400);
        const { error } = (await response.json()) as { error: { code: string; fields: Record<string, string> } };
        assert.equal(error.code, 'invalid_request');
        assert.ok(error.fields.email);
      }
    });
  });

  describe('POST /api/auth/password-reset', () => {
    it('replaces the password, works once, and lets the user log in with the new one', async () => {
      const user = await createUser(app.db);
      const token = await resetTokenOf(user);
      await expectOk(await reset(token));

      assert.equal((await failureOf(await postJson(app, '/api/auth/login', { username: user.username, password: user.password }))).error.code, 'invalid_credentials');
      await logIn(app, { username: user.username, password: NEW_PASSWORD });
      assert.equal((await failureOf(await reset(token, 'another orchard lantern 12'))).error.code, 'invalid_token');
      assert.equal((await app.db.many('SELECT 1 FROM one_time_tokens WHERE user_id = $1', [user.id])).length, 0);
    });

    it('applies the same normalisation as login to the new password', async () => {
      const user = await createUser(app.db);
      const token = await resetTokenOf(user);
      await expectOk(await reset(token, '  café orchard lantern 77 '));
      await logIn(app, { username: user.username, password: 'café orchard lantern 77' });
    });

    it('deletes every session of the user and keeps the sessions of others', async () => {
      const user = await createUser(app.db);
      const other = await createUser(app.db);
      const cookies = [await logIn(app, user), await logIn(app, user)];
      const otherCookie = await logIn(app, other);
      await expectOk(await reset(await resetTokenOf(user)));

      for (const cookie of cookies) {
        const session = (await (await getJson(app, '/api/session', asCookie(cookie))).json()) as { user: unknown };
        assert.equal(session.user, null);
      }
      assert.equal((await app.db.many('SELECT 1 FROM sessions WHERE user_id = $1', [user.id])).length, 0);
      const kept = (await (await getJson(app, '/api/session', asCookie(otherCookie))).json()) as { user: unknown };
      assert.ok(kept.user);
    });

    it('verifies an unverified user', async () => {
      const user = await createUser(app.db, { verified: false });
      await expectOk(await reset(await resetTokenOf(user)));
      await logIn(app, { username: user.username, password: NEW_PASSWORD });
    });

    it('accepts the link for one hour and not after', async () => {
      const start = new Date('2030-01-01T00:00:00Z');
      const user = await createUser(app.db);
      setNow(start);
      const token = await resetTokenOf(user);
      setNow(new Date(start.getTime() + HOUR_MS + 1000));
      assert.equal((await failureOf(await reset(token))).error.code, 'invalid_token');

      const second = await createUser(app.db);
      setNow(start);
      const fresh = await resetTokenOf(second);
      setNow(new Date(start.getTime() + HOUR_MS - 1000));
      await expectOk(await reset(fresh));
    });

    it('accepts only the newest link', async () => {
      const user = await createUser(app.db);
      const first = await resetTokenOf(user);
      const second = await resetTokenOf(user);
      assert.notEqual(first, second);
      assert.equal((await failureOf(await reset(first))).error.code, 'invalid_token');
      await expectOk(await reset(second));
    });

    it('answers validation_failed on password for a password failing the policy, and keeps the link usable', async () => {
      const user = await createUser(app.db, { username: 'sparrowfan', firstName: 'Robin' });
      const token = await resetTokenOf(user);
      const cookie = await logIn(app, user);
      for (const password of ['short', 'password123', 'x'.repeat(129), 'sparrowfan', user.email]) {
        const failure = await failureOf(await reset(token, password));
        assert.equal(failure.error.code, 'validation_failed', password);
        assert.ok(failure.error.fields?.password, password);
      }
      const session = (await (await getJson(app, '/api/session', asCookie(cookie))).json()) as { user: unknown };
      assert.ok(session.user);
      await expectOk(await reset(token));
    });

    it('answers invalid_token for an unknown link and logs it at info without the token', async () => {
      const token = 'A'.repeat(43);
      const failure = await failureOf(await reset(token));
      assert.equal(failure.error.code, 'invalid_token');
      const [entry] = infoLogs('Invalid token');
      assert.equal(entry.route, 'POST /api/auth/password-reset');
      assert.ok(!JSON.stringify(entry).includes(token));
    });

    it('rejects a malformed body with 400 invalid_request', async () => {
      for (const body of [{}, { token: 'short', password: NEW_PASSWORD }, { token: 'A'.repeat(43) }]) {
        const response = await postJson(app, '/api/auth/password-reset', body);
        assert.equal(response.status, 400);
        const { error } = (await response.json()) as { error: { code: string } };
        assert.equal(error.code, 'invalid_request');
      }
    });
  });
});

describe('password reset request rate limits', () => {
  async function withLimits(
    limits: { passwordReset?: number; passwordResetIp?: number },
    run: (app: TestApp) => Promise<void>,
  ): Promise<void> {
    const app = await startApp({ config: { rateLimits: limits } });
    try {
      await run(app);
    } finally {
      await app.close();
    }
  }

  const request = (app: TestApp, email: string) => postJson(app, '/api/auth/password-reset/request', { email });

  it('answers rate_limited on the fourth request for one email in an hour, existing or not', async () => {
    await withLimits({ passwordResetIp: 1000 }, async (app) => {
      const user = await createUser(app.db);
      for (const email of [user.email, uniqueEmail()]) {
        for (let count = 0; count < 3; count += 1) assert.deepEqual(await (await request(app, email)).json(), { ok: true });
        const limited = await request(app, email);
        assert.equal((await failureOf(limited)).error.code, 'rate_limited');
        assert.ok(Number(limited.headers.get('retry-after')) > 0);
      }
      assert.equal(infoLogs('Rate limited').length, 2);
      assert.deepEqual(await (await request(app, uniqueEmail())).json(), { ok: true });
    });
  });

  it('shares the email bucket between spellings of the same address', async () => {
    await withLimits({ passwordReset: 2, passwordResetIp: 1000 }, async (app) => {
      const email = uniqueEmail();
      await request(app, email);
      await request(app, ` ${email.toUpperCase()} `);
      assert.equal((await failureOf(await request(app, email))).error.code, 'rate_limited');
    });
  });

  it('limits requests per IP across emails', async () => {
    await withLimits({ passwordReset: 1000, passwordResetIp: 3 }, async (app) => {
      for (let count = 0; count < 3; count += 1) await request(app, uniqueEmail());
      assert.equal((await failureOf(await request(app, uniqueEmail()))).error.code, 'rate_limited');
    });
  });
});
