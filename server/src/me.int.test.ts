import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { startApp, type TestApp } from '../test/app.ts';
import { getJson, postJson, sendJson } from '../test/http.ts';
import { infoLogs } from '../test/logs.ts';
import { asCookie, logIn } from '../test/session.ts';
import { createUser } from '../test/users.ts';

type Failure = { ok: false; error: { code: string; message: string; fields?: Record<string, string> } };

const NEW_PASSWORD = 'amber lantern orchard 77';

async function failureOf(response: Response): Promise<Failure> {
  assert.equal(response.status, 200);
  const body = (await response.json()) as Failure;
  assert.equal(body.ok, false);
  return body;
}

describe('me', () => {
  let app: TestApp;

  before(async () => {
    app = await startApp({ config: { rateLimits: { login: 1000, loginIp: 1000 } } });
  });

  after(async () => {
    await app.close();
  });

  describe('GET /api/me', () => {
    it('answers 401 without a session', async () => {
      const response = await getJson(app, '/api/me');
      assert.equal(response.status, 401);
      assert.equal(((await response.json()) as { error: { code: string } }).error.code, 'unauthenticated');
    });

    it('answers the Me shape with the empty profile placeholder', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const response = await getJson(app, '/api/me', asCookie(cookie));
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), {
        id: user.id,
        username: user.username,
        email: user.email,
        pendingEmail: null,
        hasPassword: true,
        firstName: user.firstName,
        lastName: user.lastName,
        profile: {
          gender: null,
          interestedIn: ['man', 'woman'],
          biography: null,
          birthDate: null,
          tags: [],
          photos: [],
          location: null,
          popularityScore: 0,
        },
        profileComplete: false,
      });
    });

    it('reports a pending email and a user without a password', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      await app.db.query("UPDATE users SET pending_email = 'next@example.com', password_hash = NULL WHERE id = $1", [user.id]);
      const me = (await (await getJson(app, '/api/me', asCookie(cookie))).json()) as { pendingEmail: string; hasPassword: boolean };
      assert.equal(me.pendingEmail, 'next@example.com');
      assert.equal(me.hasPassword, false);
    });
  });

  describe('PUT /api/me/password', () => {
    const change = (cookie: string, body: unknown) => sendJson(app, 'PUT', '/api/me/password', body, { ...asCookie(cookie) });

    it('answers 401 without a session', async () => {
      const response = await sendJson(app, 'PUT', '/api/me/password', { currentPassword: 'x', newPassword: NEW_PASSWORD });
      assert.equal(response.status, 401);
    });

    it('answers 400 for a body without the fields', async () => {
      const cookie = await logIn(app, await createUser(app.db));
      assert.equal((await change(cookie, {})).status, 400);
      assert.equal((await change(cookie, { currentPassword: 'x' })).status, 400);
    });

    it('answers wrong_password for a wrong current password and logs it', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const failure = await failureOf(await change(cookie, { currentPassword: 'not the password', newPassword: NEW_PASSWORD }));
      assert.equal(failure.error.code, 'wrong_password');
      assert.equal(infoLogs('Failed password check').length, 1);
    });

    it('answers validation_failed for a new password failing the policy', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const short = await failureOf(await change(cookie, { currentPassword: user.password, newPassword: 'short' }));
      assert.equal(short.error.code, 'validation_failed');
      assert.ok(short.error.fields?.newPassword);
      const common = await failureOf(await change(cookie, { currentPassword: user.password, newPassword: 'password1234' }));
      assert.equal(common.error.code, 'validation_failed');
      assert.ok(common.error.fields?.newPassword);
      const ownName = await failureOf(await change(cookie, { currentPassword: user.password, newPassword: user.username }));
      assert.equal(ownName.error.code, 'validation_failed');
    });

    it('keeps this session, ends the others and accepts the new password at login', async () => {
      const user = await createUser(app.db);
      const here = await logIn(app, user);
      const elsewhere = await logIn(app, user);
      const response = await change(here, { currentPassword: user.password, newPassword: NEW_PASSWORD });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { ok: true });

      assert.equal((await getJson(app, '/api/me', asCookie(here))).status, 200);
      assert.equal((await getJson(app, '/api/me', asCookie(elsewhere))).status, 401);

      const oldLogin = await postJson(app, '/api/auth/login', { username: user.username, password: user.password });
      assert.equal((await failureOf(oldLogin)).error.code, 'invalid_credentials');
      const newLogin = await postJson(app, '/api/auth/login', { username: user.username, password: NEW_PASSWORD });
      assert.equal(((await newLogin.json()) as { ok: boolean }).ok, true);
    });

    it('leaves the sessions of other users alone', async () => {
      const user = await createUser(app.db);
      const other = await createUser(app.db);
      const here = await logIn(app, user);
      const otherCookie = await logIn(app, other);
      await change(here, { currentPassword: user.password, newPassword: NEW_PASSWORD });
      assert.equal((await getJson(app, '/api/me', asCookie(otherCookie))).status, 200);
    });

    it('answers password_required for a user without a password', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      await app.db.query('UPDATE users SET password_hash = NULL WHERE id = $1', [user.id]);
      const failure = await failureOf(await change(cookie, { currentPassword: 'anything', newPassword: NEW_PASSWORD }));
      assert.equal(failure.error.code, 'password_required');
    });
  });

  describe('DELETE /api/me', () => {
    const remove = (cookie: string, body: unknown) => sendJson(app, 'DELETE', '/api/me', body, asCookie(cookie));
    const count = async (table: string, userId: string) =>
      Number((await app.db.one<{ count: string }>(`SELECT count(*) FROM ${table} WHERE ${table === 'users' ? 'id' : 'user_id'} = $1`, [userId]))?.count);

    it('answers 401 without a session', async () => {
      const response = await sendJson(app, 'DELETE', '/api/me', { currentPassword: 'x' });
      assert.equal(response.status, 401);
    });

    it('answers 400 for a body without currentPassword', async () => {
      const cookie = await logIn(app, await createUser(app.db));
      assert.equal((await remove(cookie, {})).status, 400);
    });

    it('answers wrong_password and deletes nothing', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      const failure = await failureOf(await remove(cookie, { currentPassword: 'not the password' }));
      assert.equal(failure.error.code, 'wrong_password');
      assert.ok(failure.error.fields?.currentPassword);
      assert.equal(infoLogs('Failed password check').length, 1);
      assert.equal((await getJson(app, '/api/me', asCookie(cookie))).status, 200);
    });

    it('answers password_required for a user without a password and deletes nothing', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      await app.db.query('UPDATE users SET password_hash = NULL WHERE id = $1', [user.id]);
      const failure = await failureOf(await remove(cookie, { currentPassword: 'anything' }));
      assert.equal(failure.error.code, 'password_required');
      assert.equal(await count('users', user.id), 1);
    });

    it('removes the user, sessions and tokens, clears the cookie and logs every session out', async () => {
      const user = await createUser(app.db);
      const other = await createUser(app.db);
      const here = await logIn(app, user);
      const elsewhere = await logIn(app, user);
      const otherCookie = await logIn(app, other);
      await app.db.query(
        "INSERT INTO one_time_tokens (user_id, purpose, token_hash, expires_at) VALUES ($1, 'password_reset', $2, now() + interval '1 hour')",
        [user.id, Buffer.from('token')],
      );

      const response = await remove(here, { currentPassword: user.password });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { ok: true });
      assert.match(response.headers.get('set-cookie') ?? '', /__Host-sid=;.*(Max-Age=0|Expires=Thu, 01 Jan 1970)/i);

      assert.equal(await count('users', user.id), 0);
      assert.equal(await count('sessions', user.id), 0);
      assert.equal(await count('one_time_tokens', user.id), 0);
      assert.equal((await getJson(app, '/api/me', asCookie(here))).status, 401);
      assert.equal((await getJson(app, '/api/me', asCookie(elsewhere))).status, 401);
      assert.equal((await getJson(app, '/api/me', asCookie(otherCookie))).status, 200);
    });

    it('frees the username and email for a new registration', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      await remove(cookie, { currentPassword: user.password });
      const response = await postJson(app, '/api/auth/register', {
        email: user.email,
        username: user.username,
        firstName: 'Ada',
        lastName: 'Lovelace',
        password: NEW_PASSWORD,
      });
      assert.equal(((await response.json()) as { ok: boolean }).ok, true);
    });

    it('shares the sensitive account limit with the password change', async () => {
      const user = await createUser(app.db);
      const cookie = await logIn(app, user);
      for (let call = 1; call <= 5; call += 1) {
        const path = call % 2 === 0 ? '/api/me' : '/api/me/password';
        const method = call % 2 === 0 ? 'DELETE' : 'PUT';
        const body = call % 2 === 0 ? { currentPassword: 'wrong one' } : { currentPassword: 'wrong one', newPassword: NEW_PASSWORD };
        assert.equal((await failureOf(await sendJson(app, method, path, body, asCookie(cookie)))).error.code, 'wrong_password');
      }
      assert.equal((await failureOf(await remove(cookie, { currentPassword: user.password }))).error.code, 'rate_limited');
      assert.equal(await count('users', user.id), 1);
    });
  });

  describe('sensitive account limit', () => {
    it('answers rate_limited from the sixth call in the window, per user', async () => {
      const user = await createUser(app.db);
      const other = await createUser(app.db);
      const cookie = await logIn(app, user);
      const otherCookie = await logIn(app, other);
      const attempt = (session: string) =>
        sendJson(app, 'PUT', '/api/me/password', { currentPassword: 'not the password', newPassword: NEW_PASSWORD }, asCookie(session));

      for (let call = 1; call <= 5; call += 1) {
        assert.equal((await failureOf(await attempt(cookie))).error.code, 'wrong_password');
      }
      const sixth = await attempt(cookie);
      assert.ok(Number(sixth.headers.get('Retry-After')) > 0);
      assert.equal((await failureOf(sixth)).error.code, 'rate_limited');
      assert.equal((await failureOf(await attempt(otherCookie))).error.code, 'wrong_password');
    });
  });
});
