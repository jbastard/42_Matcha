import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { setNow } from './clock.ts';
import { startApp, type TestApp } from '../test/app.ts';
import { getJson, postJson, sendJson } from '../test/http.ts';
import { uniqueEmail } from '../test/identities.ts';
import { linkOf, waitForEmail, waitForEmails } from '../test/mailpit.ts';
import { asCookie, logIn } from '../test/session.ts';
import { createUser, type TestUser } from '../test/users.ts';

type Failure = { ok: false; error: { code: string; message: string; fields?: Record<string, string> } };
type MeBody = { email: string; pendingEmail: string | null; hasPassword: boolean };

const HOUR_MS = 3_600_000;

async function failureOf(response: Response): Promise<Failure> {
  assert.equal(response.status, 200);
  const body = (await response.json()) as Failure;
  assert.equal(body.ok, false);
  return body;
}

async function expectOk(response: Response): Promise<void> {
  assert.equal(response.status, 200);
  const body = (await response.json()) as { ok: boolean };
  assert.equal(body.ok, true);
}

describe('email change', () => {
  let app: TestApp;

  before(async () => {
    app = await startApp({
      config: { rateLimits: { login: 1000, loginIp: 1000, emailChange: 1000, passwordReset: 1000, passwordResetIp: 1000 } },
    });
  });

  after(async () => {
    await app.close();
  });

  const request = (cookie: string, body: unknown) => sendJson(app, 'PUT', '/api/me/email', body, asCookie(cookie));
  const cancel = (cookie: string) => sendJson(app, 'DELETE', '/api/me/email/pending', undefined, asCookie(cookie));
  const confirm = (token: string) => postJson(app, '/api/auth/email-change/confirm', { token });
  const meOf = async (cookie: string) => (await (await getJson(app, '/api/me', asCookie(cookie))).json()) as MeBody;

  async function startChange(user: TestUser, cookie: string, email = uniqueEmail()): Promise<{ email: string; token: string }> {
    await expectOk(await request(cookie, { email, currentPassword: user.password }));
    const link = linkOf(await waitForEmail(email));
    assert.equal(link.pathname, '/confirm-email');
    return { email, token: link.searchParams.get('token') ?? '' };
  }

  describe('PUT /api/me/email', () => {
    it('answers 401 without a session', async () => {
      const response = await sendJson(app, 'PUT', '/api/me/email', { email: uniqueEmail(), currentPassword: 'x' });
      assert.equal(response.status, 401);
    });

    it('answers 400 for a missing or malformed field', async () => {
      const cookie = await logIn(app, await createUser(app.db));
      assert.equal((await request(cookie, {})).status, 400);
      assert.equal((await request(cookie, { email: 'not an email', currentPassword: 'x' })).status, 400);
      assert.equal((await request(cookie, { email: uniqueEmail() })).status, 400);
    });

    it('answers wrong_password for a wrong current password and sends nothing', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const email = uniqueEmail();
      const failure = await failureOf(await request(cookie, { email, currentPassword: 'not the password' }));
      assert.equal(failure.error.code, 'wrong_password');
      assert.ok(failure.error.fields?.currentPassword);
      assert.equal((await meOf(cookie)).pendingEmail, null);
    });

    it('answers password_required for a user without a password', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      await app.db.query('UPDATE users SET password_hash = NULL WHERE id = $1', [user.id]);
      const failure = await failureOf(await request(cookie, { email: uniqueEmail(), currentPassword: 'anything' }));
      assert.equal(failure.error.code, 'password_required');
    });

    it('answers validation_failed on email for an address held by another user, whatever its case', async () => {
      const user = await createUser(app.db);
      const holder = await createUser(app.db, { email: 'Holder@Example.test' });
      const cookie = await logIn(app, user);
      const failure = await failureOf(await request(cookie, { email: 'hOLDER@example.TEST', currentPassword: user.password }));
      assert.equal(failure.error.code, 'validation_failed');
      assert.ok(failure.error.fields?.email);
      assert.equal(holder.email, 'Holder@Example.test');
      assert.equal((await meOf(cookie)).pendingEmail, null);
    });

    it('answers validation_failed on email for the current address', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const failure = await failureOf(await request(cookie, { email: user.email, currentPassword: user.password }));
      assert.equal(failure.error.code, 'validation_failed');
    });

    it('stores the pending email, mails the link to the new address and keeps the current one', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const email = uniqueEmail();
      const response = await request(cookie, { email: email.toUpperCase(), currentPassword: user.password });
      assert.equal(response.status, 200);
      const body = (await response.json()) as { ok: boolean; me: MeBody };
      assert.equal(body.ok, true);
      assert.equal(body.me.email, user.email);
      assert.equal(body.me.pendingEmail, email);

      const sent = await waitForEmail(email);
      assert.deepEqual(sent.to, [email]);
      assert.match(sent.text, /\/confirm-email\?token=[A-Za-z0-9_-]{43}/);
      assert.equal((await meOf(cookie)).email, user.email);
    });

    it('keeps password reset on the current address until confirmation', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      await startChange(user, cookie);
      await expectOk(await postJson(app, '/api/auth/password-reset/request', { email: user.email }));
      const reset = await waitForEmail(user.email);
      assert.match(reset.text, /\/reset-password\?token=/);
    });

    it('replaces the previous pending email and token', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const first = await startChange(user, cookie);
      const second = await startChange(user, cookie);
      assert.equal((await meOf(cookie)).pendingEmail, second.email);

      assert.equal((await failureOf(await confirm(first.token))).error.code, 'invalid_token');
      await expectOk(await confirm(second.token));
      assert.equal((await meOf(cookie)).email, second.email);
    });

    it('lets two users hold the same pending address and gives it to the first to confirm', async () => {
      const first = await createUser(app.db);
      const second = await createUser(app.db);
      const firstCookie = await logIn(app, first);
      const secondCookie = await logIn(app, second);
      const email = uniqueEmail();
      await expectOk(await request(firstCookie, { email, currentPassword: first.password }));
      await expectOk(await request(secondCookie, { email, currentPassword: second.password }));
      const [firstMail, secondMail] = await waitForEmails(email, 2);
      const tokens = [firstMail, secondMail].map((mail) => linkOf(mail).searchParams.get('token') ?? '');

      const outcomes = await Promise.all(tokens.map((token) => confirm(token)));
      const bodies = await Promise.all(outcomes.map((response) => response.json() as Promise<{ ok: boolean; error?: { code: string; fields?: Record<string, string> } }>));
      assert.deepEqual(outcomes.map((response) => response.status), [200, 200]);
      assert.equal(bodies.filter((body) => body.ok).length, 1);
      const loser = bodies.find((body) => !body.ok);
      assert.equal(loser?.error?.code, 'validation_failed');
      assert.ok(loser?.error?.fields?.email);

      const holders = await app.db.query('SELECT 1 FROM users WHERE lower(email) = $1', [email]);
      assert.equal(holders.rowCount, 1);
    });
  });

  describe('DELETE /api/me/email/pending', () => {
    it('answers 401 without a session', async () => {
      assert.equal((await sendJson(app, 'DELETE', '/api/me/email/pending')).status, 401);
    });

    it('clears the pending email, answers Me and invalidates the link', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const { token } = await startChange(user, cookie);
      const response = await cancel(cookie);
      assert.equal(response.status, 200);
      const me = (await response.json()) as MeBody;
      assert.equal(me.pendingEmail, null);
      assert.equal(me.email, user.email);
      assert.equal((await failureOf(await confirm(token))).error.code, 'invalid_token');
      assert.equal((await meOf(cookie)).email, user.email);
    });

    it('answers Me when nothing is pending', async () => {
      const cookie = await logIn(app, await createUser(app.db));
      const response = await cancel(cookie);
      assert.equal(response.status, 200);
      assert.equal(((await response.json()) as MeBody).pendingEmail, null);
    });

    it('allows a new request after a cancel', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      await startChange(user, cookie);
      await cancel(cookie);
      const again = await startChange(user, cookie);
      await expectOk(await confirm(again.token));
      assert.equal((await meOf(cookie)).email, again.email);
    });
  });

  describe('POST /api/auth/email-change/confirm', () => {
    it('answers 400 for a malformed token', async () => {
      assert.equal((await postJson(app, '/api/auth/email-change/confirm', { token: 'short' })).status, 400);
      assert.equal((await postJson(app, '/api/auth/email-change/confirm', {})).status, 400);
    });

    it('answers invalid_token for an unknown token', async () => {
      const failure = await failureOf(await confirm('A'.repeat(43)));
      assert.equal(failure.error.code, 'invalid_token');
    });

    it('swaps the email without a session, keeps sessions and verification, and mails the old address', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const { email, token } = await startChange(user, cookie);

      await expectOk(await confirm(token));

      const me = await meOf(cookie);
      assert.equal(me.email, email);
      assert.equal(me.pendingEmail, null);
      const row = await app.db.one<{ verified: boolean }>('SELECT verified_at IS NOT NULL AS verified FROM users WHERE id = $1', [user.id]);
      assert.equal(row?.verified, true);

      const notice = await waitForEmail(user.email);
      assert.deepEqual(notice.to, [user.email]);
      assert.ok(notice.text.includes(email));
      assert.doesNotMatch(notice.text, /token=/);
    });

    it('is single-use', async () => {
      const user = await createUser(app.db);
      const { token } = await startChange(user, await logIn(app, user));
      await expectOk(await confirm(token));
      assert.equal((await failureOf(await confirm(token))).error.code, 'invalid_token');
    });

    it('expires after 24 hours', async () => {
      const start = new Date('2030-01-01T00:00:00Z');
      setNow(start);
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const { token } = await startChange(user, cookie);

      setNow(new Date(start.getTime() + 24 * HOUR_MS + 1000));
      assert.equal((await failureOf(await confirm(token))).error.code, 'invalid_token');
      assert.equal((await meOf(cookie)).email, user.email);
    });

    it('still works just under 24 hours', async () => {
      const start = new Date('2030-01-01T00:00:00Z');
      setNow(start);
      const user = await createUser(app.db);
      const { token } = await startChange(user, await logIn(app, user));
      setNow(new Date(start.getTime() + 24 * HOUR_MS - 1000));
      await expectOk(await confirm(token));
    });

    it('makes an earlier password reset link invalid', async () => {
      const user = await createUser(app.db);
      const { token } = await startChange(user, await logIn(app, user));
      await expectOk(await postJson(app, '/api/auth/password-reset/request', { email: user.email }));
      const resetLink = linkOf(await waitForEmail(user.email));
      const resetToken = resetLink.searchParams.get('token') ?? '';

      await expectOk(await confirm(token));

      const response = await postJson(app, '/api/auth/password-reset', { token: resetToken, password: 'amber lantern orchard 77' });
      assert.equal((await failureOf(response)).error.code, 'invalid_token');
    });

    it('answers validation_failed when the address was taken meanwhile, leaving the email unchanged', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const { email, token } = await startChange(user, cookie);
      await createUser(app.db, { email: email.toUpperCase() });

      const failure = await failureOf(await confirm(token));
      assert.equal(failure.error.code, 'validation_failed');
      assert.ok(failure.error.fields?.email);
      assert.equal((await meOf(cookie)).email, user.email);
    });

    it('lets a user pick another address after a taken one', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const taken = await startChange(user, cookie);
      await createUser(app.db, { email: taken.email });
      await failureOf(await confirm(taken.token));
      const next = await startChange(user, cookie);
      await expectOk(await confirm(next.token));
      assert.equal((await meOf(cookie)).email, next.email);
    });

    it('does not accept a verification token', async () => {
      const user = await createUser(app.db, { verified: false });
      await expectOk(await postJson(app, '/api/auth/verify/resend', { username: user.username, password: user.password }));
      const token = linkOf(await waitForEmail(user.email)).searchParams.get('token') ?? '';
      assert.equal((await failureOf(await confirm(token))).error.code, 'invalid_token');
    });
  });

  describe('rate limit', () => {
    it('answers rate_limited from the fourth request in an hour, per user', async () => {
      const limited = await startApp({ config: { rateLimits: { login: 1000, loginIp: 1000 } } });
      try {
        const user = await createUser(limited.db);
        const other = await createUser(limited.db);
        const cookie = await logIn(limited, user);
        const otherCookie = await logIn(limited, other);
        const attempt = (session: string, account: TestUser) =>
          sendJson(limited, 'PUT', '/api/me/email', { email: uniqueEmail(), currentPassword: account.password }, asCookie(session));

        for (let call = 1; call <= 3; call += 1) await expectOk(await attempt(cookie, user));
        const fourth = await attempt(cookie, user);
        assert.ok(Number(fourth.headers.get('Retry-After')) > 0);
        assert.equal((await failureOf(fourth)).error.code, 'rate_limited');
        await expectOk(await attempt(otherCookie, other));
      } finally {
        await limited.close();
      }
    });
  });
});
