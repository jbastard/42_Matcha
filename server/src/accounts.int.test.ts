import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { setNow } from './clock.ts';
import { startApp, type TestApp } from '../test/app.ts';
import { postJson } from '../test/http.ts';
import { STRONG_PASSWORD, uniqueEmail, uniqueUsername } from '../test/identities.ts';
import { linkOf, waitForEmail } from '../test/mailpit.ts';
import { createUser } from '../test/users.ts';

type UserRow = { id: string; email: string; password_hash: string; verified_at: Date | null };

function registration(overrides: Record<string, unknown> = {}) {
  return {
    email: uniqueEmail(),
    username: uniqueUsername(),
    firstName: 'Alice',
    lastName: 'Martin',
    password: STRONG_PASSWORD,
    ...overrides,
  };
}

describe('accounts', () => {
  let app: TestApp;

  before(async () => {
    app = await startApp({ config: { rateLimits: { registration: 1000 } } });
  });

  after(async () => {
    await app.close();
  });

  async function register(overrides: Record<string, unknown> = {}) {
    const body = registration(overrides);
    const response = await postJson(app, '/api/auth/register', body);
    return { body, response };
  }

  describe('POST /api/auth/register', () => {
    it('creates the empty profile with the user', async () => {
      const { body, response } = await register();
      assert.equal(response.status, 200);
      const profile = await app.db.one(
        `SELECT gender, seeks_men, seeks_women, biography, birth_date, location, popularity_score, is_complete
         FROM profiles JOIN users ON users.id = profiles.user_id WHERE username = $1`,
        [body.username],
      );
      assert.deepEqual(profile, {
        gender: null,
        seeks_men: true,
        seeks_women: true,
        biography: null,
        birth_date: null,
        location: null,
        popularity_score: 0,
        is_complete: false,
      });
    });

    it('creates an unverified user, emails one plain-text verification link and opens no session', async () => {
      const { body, response } = await register({ email: `Mixed.Case.${uniqueEmail()}` });
      assert.equal(response.status, 200);
      assert.deepEqual(await response.json(), { ok: true });
      assert.equal(response.headers.get('set-cookie'), null);

      const user = await app.db.one<UserRow>('SELECT * FROM users WHERE username = $1', [body.username]);
      assert.ok(user);
      assert.equal(user.email, body.email.toLowerCase());
      assert.equal(user.verified_at, null);
      assert.match(user.password_hash, /^\$argon2id\$v=19\$m=19456,t=2,p=1\$/);
      assert.equal((await app.db.many('SELECT 1 FROM sessions')).length, 0);

      const email = await waitForEmail(body.email.toLowerCase());
      assert.equal(email.html, '');
      assert.equal(email.from, 'no-reply@matcha.localhost');
      assert.match(email.subject, /verify/i);
      const link = linkOf(email);
      assert.equal(link.origin, app.origin);
      assert.equal(link.pathname, '/verify');
      const token = link.searchParams.get('token') ?? '';
      assert.match(token, /^[A-Za-z0-9_-]{43}$/);
      assert.ok(!email.text.includes(body.password));

      const tokens = await app.db.many<{ token_hash: Buffer; purpose: string; expires_at: Date }>(
        'SELECT token_hash, purpose, expires_at FROM one_time_tokens WHERE user_id = $1',
        [user.id],
      );
      assert.equal(tokens.length, 1);
      assert.equal(tokens[0].purpose, 'email_verification');
      assert.deepEqual(tokens[0].token_hash, createHash('sha256').update(token).digest());
    });

    it('stores the username lowercase', async () => {
      const username = uniqueUsername();
      const { response } = await register({ username: username.toUpperCase() });
      assert.deepEqual(await response.json(), { ok: true });
      assert.equal((await app.db.many('SELECT 1 FROM users WHERE username = $1', [username])).length, 1);
    });

    describe('uniqueness', () => {
      async function failedFields(overrides: Record<string, unknown>): Promise<Record<string, string>> {
        const { response } = await register(overrides);
        assert.equal(response.status, 200);
        const result = (await response.json()) as { ok: boolean; error: { code: string; fields: Record<string, string> } };
        assert.equal(result.ok, false);
        assert.equal(result.error.code, 'validation_failed');
        return result.error.fields;
      }

      it('reports a taken username on its field', async () => {
        const existing = await createUser(app.db);
        assert.deepEqual(Object.keys(await failedFields({ username: existing.username })), ['username']);
      });

      it('reports a taken email on its field, whatever its case', async () => {
        const existing = await createUser(app.db, { email: 'Taken.Address@example.test' });
        assert.deepEqual(Object.keys(await failedFields({ email: existing.email.toUpperCase() })), ['email']);
        assert.deepEqual(Object.keys(await failedFields({ email: 'taken.address@example.test' })), ['email']);
      });

      it('reports both fields at once', async () => {
        const existing = await createUser(app.db);
        const fields = await failedFields({ username: existing.username, email: existing.email });
        assert.deepEqual(Object.keys(fields).sort(), ['email', 'username']);
      });

      it('frees the identifiers of an unverified user older than 7 days', async () => {
        const start = new Date('2030-01-01T10:00:00.000Z');
        setNow(start);
        const abandoned = await createUser(app.db, { verified: false });

        setNow(new Date(start.getTime() + 7 * 24 * 3600_000 - 60_000));
        assert.deepEqual(
          Object.keys(await failedFields({ username: abandoned.username, email: abandoned.email })).sort(),
          ['email', 'username'],
        );

        setNow(new Date(start.getTime() + 7 * 24 * 3600_000 + 60_000));
        const { response } = await register({ username: abandoned.username, email: abandoned.email });
        assert.deepEqual(await response.json(), { ok: true });
        const owners = await app.db.many('SELECT id FROM users WHERE username = $1', [abandoned.username]);
        assert.equal(owners.length, 1);
        assert.notEqual(owners[0].id, abandoned.id);
      });

      it('keeps the identifiers of a verified user older than 7 days', async () => {
        const start = new Date('2030-01-01T10:00:00.000Z');
        setNow(start);
        const old = await createUser(app.db);
        setNow(new Date(start.getTime() + 30 * 24 * 3600_000));
        assert.deepEqual(Object.keys(await failedFields({ username: old.username, email: old.email })).sort(), ['email', 'username']);
      });
    });

    describe('password policy', () => {
      async function passwordReason(overrides: Record<string, unknown>): Promise<string | null> {
        const { response } = await register(overrides);
        assert.equal(response.status, 200);
        const result = (await response.json()) as { ok: boolean; error?: { code: string; fields: Record<string, string> } };
        if (result.ok) return null;
        assert.equal(result.error?.code, 'validation_failed');
        assert.deepEqual(Object.keys(result.error?.fields ?? {}), ['password']);
        return result.error?.fields.password ?? null;
      }

      it('rejects common words and passwords, with variants around them', async () => {
        for (const password of ['sunshine', 'Sunshine123!', 'p4ssw0rd!!!', 'P@ssw0rd2024', 'qwertyuiop', '1234567890', 'LetMeIn!!!!!!', 'We1come2024']) {
          const reason = await passwordReason({ password: password.padEnd(10, '0') });
          assert.match(reason ?? '', /common/i, password);
        }
      });

      it('rejects a password equal to the username, a name or the email', async () => {
        const base = { username: 'matcha_fan_01', firstName: 'Zephyrinus', lastName: 'Quillfeather', email: 'someone.longname@example.test' };
        for (const password of ['matcha_fan_01', 'Matcha_fan_01!', 'Zephyrinus', 'zephyrinus99', 'Quillfeather', 'someone.longname', 'someone.longname@example.test']) {
          const reason = await passwordReason({ ...base, password });
          assert.match(reason ?? '', /username|name|email/i, password);
        }
      });

      it('accepts a long passphrase', async () => {
        assert.equal(await passwordReason({ password: 'violet kettle sparrow 42' }), null);
      });

      it('creates no user when the password is rejected', async () => {
        const { body } = await register({ password: 'Sunshine123!' });
        assert.equal((await app.db.many('SELECT 1 FROM users WHERE username = $1', [body.username])).length, 0);
      });
    });

    describe('field rules', () => {
      const bad: Record<string, unknown[]> = {
        email: ['a@example.test,b@example.test', 'a@example.test;b@example.test', 'nope', 'a@b', 'a b@example.test', '<a@example.test>', '', 42],
        username: ['ab', 'a'.repeat(21), 'UP', 'with space', 'dash-ed', '', null],
        firstName: ['', 'Al1ce', 'a'.repeat(51), 'Al<ice>', 42],
        lastName: ['', 'Mar7in', 'a'.repeat(51), 'Mar‮in', null],
        password: ['short', 'a'.repeat(129), '', 42],
      };

      for (const [field, values] of Object.entries(bad)) {
        it(`rejects an invalid ${field} with 400 invalid_request`, async () => {
          for (const value of values) {
            const { body, response } = await register({ [field]: value });
            assert.equal(response.status, 400, JSON.stringify(value));
            const result = (await response.json()) as { error: { code: string; fields: Record<string, string> } };
            assert.equal(result.error.code, 'invalid_request');
            assert.deepEqual(Object.keys(result.error.fields), [field]);
            assert.equal((await app.db.many('SELECT 1 FROM users WHERE username = $1', [body.username])).length, 0);
          }
        });
      }

      it('rejects an absent or empty body, naming every field', async () => {
        for (const body of [undefined, [], {}]) {
          const response = await postJson(app, '/api/auth/register', body);
          assert.equal(response.status, 400);
          const result = (await response.json()) as { error: { code: string; fields: Record<string, string> } };
          assert.equal(result.error.code, 'invalid_request');
          assert.equal(Object.keys(result.error.fields).length, 5);
        }
      });

      it('rejects a body that is not a JSON object', async () => {
        for (const body of ['text', null]) {
          const response = await postJson(app, '/api/auth/register', body);
          assert.equal(response.status, 400);
          assert.equal(((await response.json()) as { error: { code: string } }).error.code, 'invalid_request');
        }
      });
    });
  });

  describe('POST /api/auth/verify', () => {
    async function registerAndGetToken() {
      const { body } = await register();
      const token = linkOf(await waitForEmail(body.email)).searchParams.get('token') ?? '';
      return { body, token };
    }

    it('verifies the user, once', async () => {
      const { body, token } = await registerAndGetToken();
      const first = await postJson(app, '/api/auth/verify', { token });
      assert.equal(first.status, 200);
      assert.deepEqual(await first.json(), { ok: true });
      assert.equal(first.headers.get('set-cookie'), null);
      const user = await app.db.one<UserRow>('SELECT * FROM users WHERE username = $1', [body.username]);
      assert.ok(user?.verified_at);

      const second = await postJson(app, '/api/auth/verify', { token });
      assert.equal(second.status, 200);
      const result = (await second.json()) as { ok: boolean; error: { code: string } };
      assert.equal(result.ok, false);
      assert.equal(result.error.code, 'invalid_token');
    });

    it('rejects a malformed or absent token with 400 invalid_request', async () => {
      for (const body of [{ token: 'short' }, { token: 'A'.repeat(44) }, { token: `${'A'.repeat(42)}=` }, { token: 7 }, {}]) {
        const response = await postJson(app, '/api/auth/verify', body);
        assert.equal(response.status, 400, JSON.stringify(body));
        const result = (await response.json()) as { error: { code: string; fields: Record<string, string> } };
        assert.equal(result.error.code, 'invalid_request');
        assert.deepEqual(Object.keys(result.error.fields), ['token']);
      }
    });

    it('answers invalid_token for an unknown token', async () => {
      const response = await postJson(app, '/api/auth/verify', { token: 'A'.repeat(43) });
      assert.equal(response.status, 200);
      const result = (await response.json()) as { ok: boolean; error: { code: string } };
      assert.equal(result.ok, false);
      assert.equal(result.error.code, 'invalid_token');
    });

    it('answers invalid_token once the token is older than 24 hours', async () => {
      const start = new Date('2030-01-01T10:00:00.000Z');
      setNow(start);
      const { body, token } = await registerAndGetToken();
      setNow(new Date(start.getTime() + 24 * 3600_000 + 1000));
      const result = (await (await postJson(app, '/api/auth/verify', { token })).json()) as { ok: boolean; error: { code: string } };
      assert.equal(result.ok, false);
      assert.equal(result.error.code, 'invalid_token');
      const user = await app.db.one<UserRow>('SELECT * FROM users WHERE username = $1', [body.username]);
      assert.equal(user?.verified_at, null);
    });

    it('accepts a token just inside 24 hours', async () => {
      const start = new Date('2030-01-01T10:00:00.000Z');
      setNow(start);
      const { token } = await registerAndGetToken();
      setNow(new Date(start.getTime() + 24 * 3600_000 - 1000));
      const result = (await (await postJson(app, '/api/auth/verify', { token })).json()) as { ok: boolean };
      assert.equal(result.ok, true);
    });
  });

  describe('registration rate limit', () => {
    it('answers rate_limited with Retry-After on the sixth registration from one IP', async () => {
      const limited = await startApp();
      try {
        for (let attempt = 1; attempt <= 5; attempt += 1) {
          const response = await postJson(limited, '/api/auth/register', registration());
          assert.deepEqual(await response.json(), { ok: true }, `attempt ${attempt}`);
        }
        const response = await postJson(limited, '/api/auth/register', registration());
        assert.equal(response.status, 200);
        const result = (await response.json()) as { ok: boolean; error: { code: string } };
        assert.equal(result.ok, false);
        assert.equal(result.error.code, 'rate_limited');
        assert.match(response.headers.get('retry-after') ?? '', /^\d+$/);
      } finally {
        await limited.close();
      }
    });

    it('counts registrations that failed validation', async () => {
      const limited = await startApp({ config: { rateLimits: { registration: 2 } } });
      try {
        for (let attempt = 1; attempt <= 2; attempt += 1) {
          assert.equal((await postJson(limited, '/api/auth/register', registration({ email: 'nope' }))).status, 400);
        }
        const result = (await (await postJson(limited, '/api/auth/register', registration())).json()) as { error: { code: string } };
        assert.equal(result.error.code, 'rate_limited');
      } finally {
        await limited.close();
      }
    });
  });
});
