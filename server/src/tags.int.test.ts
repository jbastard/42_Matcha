import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Me } from '@matcha/shared/api/me.ts';
import type { SessionUser } from '@matcha/shared/api/session.ts';
import { startApp, type TestApp } from '../test/app.ts';
import { getJson, sendJson } from '../test/http.ts';
import { asCookie, logIn } from '../test/session.ts';
import { completeProfile, createUser } from '../test/users.ts';

type ProtocolError = { error: { code: string; fields?: Record<string, string> } };
type BusinessFailure = { ok: false; error: { code: string; fields?: Record<string, string> } };

describe('Interest Tags', () => {
  let app: TestApp;

  before(async () => {
    app = await startApp({ config: { rateLimits: { login: 1000, loginIp: 1000, profileWrites: 1000, reads: 1000 } } });
  });

  after(async () => {
    await app.close();
  });

  async function loggedIn() {
    const user = await createUser(app.db);
    return { user, cookie: await logIn(app, user) };
  }

  const putTags = (cookie: string, body: unknown, headers: Record<string, string> = {}) =>
    sendJson(app, 'PUT', '/api/me/tags', body, { ...asCookie(cookie), ...headers });

  const suggest = (cookie: string, prefix: string) => getJson(app, `/api/tags?${new URLSearchParams({ prefix })}`, asCookie(cookie));

  async function suggestions(cookie: string, prefix: string): Promise<string[]> {
    const response = await suggest(cookie, prefix);
    assert.equal(response.status, 200);
    return (await response.json()) as string[];
  }

  async function tagsOf(cookie: string): Promise<string[]> {
    return ((await (await getJson(app, '/api/me', asCookie(cookie))).json()) as Me).profile.tags;
  }

  async function tagCount(): Promise<number> {
    const row = await app.db.one<{ count: number }>('SELECT count(*)::int AS count FROM tags');
    return row?.count ?? 0;
  }

  describe('PUT /api/me/tags', () => {
    it('answers 401 without a session', async () => {
      assert.equal((await sendJson(app, 'PUT', '/api/me/tags', { tags: ['vegan'] })).status, 401);
    });

    it('saves normalised tags and returns Me', async () => {
      const { cookie } = await loggedIn();
      const response = await putTags(cookie, { tags: ['#Vegan', ' Rock-Climbing '] });
      assert.equal(response.status, 200);
      const saved = (await response.json()) as Me;
      assert.deepEqual(saved.profile.tags, ['rock-climbing', 'vegan']);
      assert.deepEqual(await tagsOf(cookie), ['rock-climbing', 'vegan']);
    });

    it('resolves #Vegan and vegan to the same tag across users, and creates a new name', async () => {
      const first = await loggedIn();
      const second = await loggedIn();
      await putTags(first.cookie, { tags: ['#Vegan'] });
      const before = await tagCount();
      await putTags(second.cookie, { tags: ['vegan', 'origami'] });
      assert.equal(await tagCount(), before + 1);
      assert.deepEqual(await suggestions(first.cookie, 've'), ['vegan']);
      assert.deepEqual(await suggestions(first.cookie, 'or'), ['origami']);
    });

    it('replaces the previous tags', async () => {
      const { cookie } = await loggedIn();
      await putTags(cookie, { tags: ['vegan', 'hiking'] });
      const saved = (await (await putTags(cookie, { tags: ['chess'] })).json()) as Me;
      assert.deepEqual(saved.profile.tags, ['chess']);
    });

    it('answers the field error for 0 or 11 tags or an invalid name, and changes nothing', async () => {
      const { cookie } = await loggedIn();
      await putTags(cookie, { tags: ['vegan'] });
      const before = await tagCount();
      const eleven = Array.from({ length: 11 }, (_, index) => `tag-${index}`);
      for (const body of [{ tags: [] }, { tags: eleven }, { tags: ['vegan', 'c++'] }, { tags: ['<img src=x onerror=alert(1)>'] }, { tags: 'vegan' }]) {
        const response = await putTags(cookie, body);
        assert.equal(response.status, 400);
        const error = ((await response.json()) as ProtocolError).error;
        assert.equal(error.code, 'invalid_request');
        assert.deepEqual(Object.keys(error.fields ?? {}), ['tags']);
      }
      assert.deepEqual(await tagsOf(cookie), ['vegan']);
      assert.equal(await tagCount(), before);
    });

    it('completes a profile that only lacked tags, as GET /api/session shows', async () => {
      const user = await createUser(app.db);
      await completeProfile(app.db, user);
      await app.db.query('DELETE FROM profile_tags WHERE user_id = $1', [user.id]);
      await app.db.query('UPDATE profiles SET is_complete = false WHERE user_id = $1', [user.id]);
      const cookie = await logIn(app, user);
      const session = async () => ((await (await getJson(app, '/api/session', asCookie(cookie))).json()) as SessionUser).profileComplete;
      assert.equal(await session(), false);

      const saved = (await (await putTags(cookie, { tags: ['vegan'] })).json()) as Me;
      assert.equal(saved.profileComplete, true);
      assert.equal(await session(), true);
    });

    it('answers 403 without an Origin or with a foreign one', async () => {
      const { cookie } = await loggedIn();
      const without = await fetch(`${app.url}/api/me/tags`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...asCookie(cookie) },
        body: JSON.stringify({ tags: ['vegan'] }),
      });
      assert.equal(without.status, 403);
      assert.equal((await putTags(cookie, { tags: ['vegan'] }, { Origin: 'https://evil.example' })).status, 403);
      assert.deepEqual(await tagsOf(cookie), []);
    });
  });

  describe('GET /api/tags', () => {
    it('answers 401 without a session', async () => {
      assert.equal((await getJson(app, '/api/tags?prefix=ve')).status, 401);
    });

    it('ranks existing tags by usage, at most 10, including a tag nobody uses any more', async () => {
      const { cookie } = await loggedIn();
      const users = await Promise.all([loggedIn(), loggedIn(), loggedIn()]);
      await putTags(users[0].cookie, { tags: ['sea-kayak', 'sea-glass'] });
      await putTags(users[1].cookie, { tags: ['sea-kayak', 'sea-glass'] });
      await putTags(users[2].cookie, { tags: ['sea-kayak', 'seafood'] });
      await putTags(users[2].cookie, { tags: ['sea-kayak'] });
      const others = Array.from({ length: 10 }, (_, index) => `sea-${String.fromCharCode(97 + index)}`);
      await putTags(cookie, { tags: others });
      await putTags(cookie, { tags: ['chess'] });

      const found = await suggestions(cookie, 'sea');
      assert.equal(found.length, 10);
      assert.deepEqual(found.slice(0, 2), ['sea-kayak', 'sea-glass']);

      assert.deepEqual(await suggestions(cookie, 'seaf'), ['seafood']);
      assert.deepEqual(await suggestions(cookie, '#SeaF'), ['seafood']);
      assert.deepEqual(await suggestions(cookie, 'zz'), []);
    });

    it('answers 400 invalid_request for a 1-character prefix, LIKE wildcards and SQL payloads, and changes no data', async () => {
      const { cookie } = await loggedIn();
      await putTags(cookie, { tags: ['vegan', 'vegetables'] });
      const before = await tagCount();
      const payloads = ['v', '%', 've%', '_e', '\\', "ve'", "' OR '1'='1", 've/*', "'; DELETE FROM tags; --", "ve' UNION SELECT email FROM users --"];
      for (const prefix of payloads) {
        const response = await suggest(cookie, prefix);
        assert.equal(response.status, 400, prefix);
        const body = (await response.json()) as ProtocolError;
        assert.equal(body.error.code, 'invalid_request', prefix);
        assert.deepEqual(Object.keys(body.error.fields ?? {}), ['prefix'], prefix);
      }
      const missing = await getJson(app, '/api/tags', asCookie(cookie));
      assert.equal(missing.status, 400);
      assert.equal(((await missing.json()) as ProtocolError).error.code, 'invalid_request');
      assert.equal(await tagCount(), before);
      assert.deepEqual(await tagsOf(cookie), ['vegan', 'vegetables']);
    });
  });

  describe('rate limits', () => {
    it('answers rate_limited from the Reads bucket on GET /api/tags, per user', async () => {
      const limited = await startApp({ config: { rateLimits: { reads: 2 } } });
      try {
        const cookie = await logIn(limited, await createUser(limited.db));
        const otherCookie = await logIn(limited, await createUser(limited.db));
        const read = (session: string) => getJson(limited, '/api/tags?prefix=ve', asCookie(session));

        assert.equal((await read(cookie)).status, 200);
        assert.equal((await read(cookie)).status, 200);
        const third = await read(cookie);
        assert.equal(third.status, 200);
        assert.ok(Number(third.headers.get('Retry-After')) > 0);
        const body = (await third.json()) as BusinessFailure;
        assert.equal(body.ok, false);
        assert.equal(body.error.code, 'rate_limited');
        assert.deepEqual(await (await read(otherCookie)).json(), []);
      } finally {
        await limited.close();
      }
    });

    it('counts PUT /api/me/tags in the Profile writes bucket', async () => {
      const limited = await startApp({ config: { rateLimits: { profileWrites: 2 } } });
      try {
        const cookie = await logIn(limited, await createUser(limited.db));
        assert.equal((await sendJson(limited, 'PATCH', '/api/me', { gender: 'man' }, asCookie(cookie))).status, 200);
        assert.equal((await sendJson(limited, 'PUT', '/api/me/tags', { tags: ['vegan'] }, asCookie(cookie))).status, 200);
        const third = await sendJson(limited, 'PUT', '/api/me/tags', { tags: ['chess'] }, asCookie(cookie));
        assert.equal(((await third.json()) as BusinessFailure).error.code, 'rate_limited');
      } finally {
        await limited.close();
      }
    });
  });
});
