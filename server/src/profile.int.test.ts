import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { Me } from '@matcha/shared/api/me.ts';
import type { SessionUser } from '@matcha/shared/api/session.ts';
import { setNow } from './clock.ts';
import { startApp, type TestApp } from '../test/app.ts';
import { getJson, postJson, sendJson } from '../test/http.ts';
import { asCookie, logIn } from '../test/session.ts';
import { completeProfile, createUser } from '../test/users.ts';

type ProtocolError = { error: { code: string; fields?: Record<string, string> } };

const ABOUT = { gender: 'woman', interestedIn: ['man'], biography: 'Climbing on weekends.\nTea on weekdays.', birthDate: '1995-04-12' };

describe('profile', () => {
  let app: TestApp;

  before(async () => {
    app = await startApp({ config: { rateLimits: { login: 1000, loginIp: 1000, profileWrites: 1000 } } });
  });

  after(async () => {
    await app.close();
  });

  async function loggedIn() {
    const user = await createUser(app.db);
    return { user, cookie: await logIn(app, user) };
  }

  const patch = (cookie: string, body: unknown, headers: Record<string, string> = {}) =>
    sendJson(app, 'PATCH', '/api/me', body, { ...asCookie(cookie), ...headers });

  async function me(cookie: string): Promise<Me> {
    return (await (await getJson(app, '/api/me', asCookie(cookie))).json()) as Me;
  }

  async function session(cookie: string): Promise<SessionUser> {
    return (await (await getJson(app, '/api/session', asCookie(cookie))).json()) as SessionUser;
  }

  async function fieldErrors(response: Response): Promise<Record<string, string>> {
    assert.equal(response.status, 400);
    const body = (await response.json()) as ProtocolError;
    assert.equal(body.error.code, 'invalid_request');
    return body.error.fields ?? {};
  }

  describe('GET /api/me', () => {
    it('answers the empty profile of a new user, interested in both genders', async () => {
      const { cookie } = await loggedIn();
      const { profile, profileComplete } = await me(cookie);
      assert.deepEqual(profile, {
        gender: null,
        interestedIn: ['man', 'woman'],
        biography: null,
        birthDate: null,
        tags: [],
        photos: [],
        location: null,
        popularityScore: 0,
      });
      assert.equal(profileComplete, false);
    });

    it('maps Interested in from seeks_men and seeks_women', async () => {
      const { user, cookie } = await loggedIn();
      await app.db.query('UPDATE profiles SET seeks_women = false WHERE user_id = $1', [user.id]);
      assert.deepEqual((await me(cookie)).profile.interestedIn, ['man']);
      await app.db.query('UPDATE profiles SET seeks_women = true, seeks_men = false WHERE user_id = $1', [user.id]);
      assert.deepEqual((await me(cookie)).profile.interestedIn, ['woman']);
    });

    it('answers the whole profile of a Complete Profile', async () => {
      const user = await createUser(app.db);
      const { photoId } = await completeProfile(app.db, user);
      const cookie = await logIn(app, user);
      const { profile, profileComplete } = await me(cookie);
      assert.deepEqual(profile, {
        gender: 'woman',
        interestedIn: ['man', 'woman'],
        biography: 'Hello there.',
        birthDate: '1995-04-12',
        tags: ['hiking'],
        photos: [{ id: photoId, url: `/api/photos/${photoId}`, isProfilePicture: true }],
        location: { label: 'Batignolles, Paris', source: 'manual', updatedAt: '2026-01-02T03:04:05.000Z' },
        popularityScore: 0,
      });
      assert.equal(profileComplete, true);
    });
  });

  describe('PATCH /api/me', () => {
    it('answers 401 without a session', async () => {
      assert.equal((await sendJson(app, 'PATCH', '/api/me', { gender: 'man' })).status, 401);
    });

    it('saves every about field and returns Me', async () => {
      const { cookie } = await loggedIn();
      const response = await patch(cookie, ABOUT);
      assert.equal(response.status, 200);
      const saved = (await response.json()) as Me;
      assert.deepEqual(
        { gender: saved.profile.gender, interestedIn: saved.profile.interestedIn, biography: saved.profile.biography, birthDate: saved.profile.birthDate },
        ABOUT,
      );
      assert.deepEqual(await me(cookie), saved);
    });

    it('saves first and last name', async () => {
      const { cookie } = await loggedIn();
      const saved = (await (await patch(cookie, { firstName: ' Zoé ', lastName: "O'Neil" })).json()) as Me;
      assert.equal(saved.firstName, 'Zoé');
      assert.equal(saved.lastName, "O'Neil");
      assert.equal((await me(cookie)).firstName, 'Zoé');
    });

    it('leaves an absent field unchanged', async () => {
      const { user, cookie } = await loggedIn();
      await patch(cookie, ABOUT);
      const saved = (await (await patch(cookie, { biography: 'Only this changes.' })).json()) as Me;
      assert.equal(saved.profile.biography, 'Only this changes.');
      assert.equal(saved.profile.gender, 'woman');
      assert.deepEqual(saved.profile.interestedIn, ['man']);
      assert.equal(saved.profile.birthDate, '1995-04-12');
      assert.equal(saved.firstName, user.firstName);
    });

    it('answers the field error for null, unknown keys and invalid values, and changes nothing', async () => {
      const { cookie } = await loggedIn();
      await patch(cookie, ABOUT);
      const before = await me(cookie);

      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { biography: null }))), ['biography']);
      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { gender: 'man', isComplete: true }))), ['isComplete']);
      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { "gender = 'man', is_complete": 'true' }))), [
        "gender = 'man', is_complete",
      ]);
      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { interestedIn: [] }))), ['interestedIn']);
      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { biography: 'evil ‮ txt' }))), ['biography']);
      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { gender: 'other' }))), ['gender']);
      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { firstName: '<img src=x>' }))), ['firstName']);
      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { birthDate: '2001-02-29' }))), ['birthDate']);
      assert.equal((await patch(cookie, [ABOUT])).status, 400);

      assert.deepEqual(await me(cookie), before);
    });

    it('checks the age of the Birth Date against the clock', async () => {
      const { cookie } = await loggedIn();
      setNow(new Date('2026-06-15T12:00:00Z'));
      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { birthDate: '2008-06-16' }))), ['birthDate']);
      assert.deepEqual(Object.keys(await fieldErrors(await patch(cookie, { birthDate: '1905-06-15' }))), ['birthDate']);
      assert.equal((await patch(cookie, { birthDate: '2008-06-15' })).status, 200);
      assert.equal((await patch(cookie, { birthDate: '1905-06-16' })).status, 200);
    });

    it('completes the profile when the last missing field arrives', async () => {
      const user = await createUser(app.db);
      await completeProfile(app.db, user);
      await app.db.query('UPDATE profiles SET birth_date = NULL, is_complete = false WHERE user_id = $1', [user.id]);
      const cookie = await logIn(app, user);
      assert.equal((await session(cookie)).profileComplete, false);

      const saved = (await (await patch(cookie, { birthDate: '1990-01-01' })).json()) as Me;
      assert.equal(saved.profileComplete, true);
      assert.equal((await session(cookie)).profileComplete, true);
    });

    it('answers 403 without an Origin or with a foreign one', async () => {
      const { cookie } = await loggedIn();
      const without = await fetch(`${app.url}/api/me`, {
        method: 'PATCH',
        headers: { 'Content-Type': 'application/json', ...asCookie(cookie) },
        body: JSON.stringify({ gender: 'man' }),
      });
      assert.equal(without.status, 403);
      assert.equal((await patch(cookie, { gender: 'man' }, { Origin: 'https://evil.example' })).status, 403);
      assert.equal((await me(cookie)).profile.gender, null);
    });
  });

  describe('profile writes limit', () => {
    it('answers rate_limited with Retry-After past the limit, per user', async () => {
      const limited = await startApp({ config: { rateLimits: { profileWrites: 2 } } });
      try {
        const user = await createUser(limited.db);
        const other = await createUser(limited.db);
        const cookie = await logIn(limited, user);
        const otherCookie = await logIn(limited, other);
        const write = (session: string) => sendJson(limited, 'PATCH', '/api/me', { gender: 'man' }, asCookie(session));

        assert.equal((await write(cookie)).status, 200);
        assert.equal((await write(cookie)).status, 200);
        const third = await write(cookie);
        assert.equal(third.status, 200);
        assert.ok(Number(third.headers.get('Retry-After')) > 0);
        assert.equal(((await third.json()) as ProtocolError).error.code, 'rate_limited');
        assert.equal(((await (await write(otherCookie)).json()) as Me).profile.gender, 'man');
      } finally {
        await limited.close();
      }
    });
  });

  describe('complete access level', () => {
    it('answers 401 without a session', async () => {
      assert.equal((await getJson(app, '/api/_test/complete')).status, 401);
    });

    it('answers 403 profile_incomplete for an incomplete profile', async () => {
      const { cookie } = await loggedIn();
      const response = await getJson(app, '/api/_test/complete', asCookie(cookie));
      assert.equal(response.status, 403);
      assert.equal(((await response.json()) as ProtocolError).error.code, 'profile_incomplete');
    });

    it('lets a Complete Profile through', async () => {
      const user = await createUser(app.db);
      await completeProfile(app.db, user);
      const cookie = await logIn(app, user);
      const response = await getJson(app, '/api/_test/complete', asCookie(cookie));
      assert.equal(response.status, 200);
      assert.equal((await session(cookie)).profileComplete, true);
    });

    it('reports profileComplete at login', async () => {
      const incomplete = await createUser(app.db);
      const complete = await createUser(app.db);
      await completeProfile(app.db, complete);
      const loginOf = async (user: typeof complete) =>
        ((await (await postJson(app, '/api/auth/login', { username: user.username, password: user.password })).json()) as SessionUser)
          .profileComplete;
      assert.equal(await loginOf(incomplete), false);
      assert.equal(await loginOf(complete), true);
    });
  });
});
