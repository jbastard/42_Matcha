import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { ProfileResponse } from '@matcha/shared/api/profiles.ts';
import { startApp, type TestApp } from '../test/app.ts';
import { getJson } from '../test/http.ts';
import { block, crush, fakeReport } from '../test/relations.ts';
import { asCookie, logIn } from '../test/session.ts';
import { completeProfile, createUser, type TestUser } from '../test/users.ts';
import { setNow } from './clock.ts';

type ProtocolError = { error: { code: string } };

const UNAVAILABLE = { ok: false, error: { code: 'unavailable', message: 'This profile is not available.' } };

describe('GET /api/profiles/:id', () => {
  let app: TestApp;

  before(async () => {
    app = await startApp({ config: { rateLimits: { login: 1000, loginIp: 1000 } } });
  });

  after(async () => {
    await app.close();
  });

  async function completeUser(overrides: Partial<TestUser> = {}): Promise<TestUser & { photoId: string }> {
    const user = await createUser(app.db, overrides);
    return { ...user, ...(await completeProfile(app.db, user)) };
  }

  async function viewer() {
    const user = await completeUser();
    return { user, cookie: await logIn(app, user) };
  }

  async function view(cookie: string, id: string): Promise<Response> {
    return getJson(app, `/api/profiles/${id}`, asCookie(cookie));
  }

  async function viewBody(cookie: string, id: string): Promise<ProfileResponse> {
    const response = await view(cookie, id);
    assert.equal(response.status, 200);
    return (await response.json()) as ProfileResponse;
  }

  async function shown(cookie: string, id: string) {
    const body = await viewBody(cookie, id);
    assert.ok(body.ok, JSON.stringify(body));
    return body.profile;
  }

  it('shows what the other user shares, with Common Tags, distance and Popularity Score', async () => {
    const { cookie } = await viewer();
    const other = await completeUser({ firstName: 'Chloe', lastName: 'Durand' });
    await app.db.query(
      `UPDATE profiles SET location = ST_SetSRID(ST_MakePoint(2.3215, 48.9938), 4326)::geography,
         location_label = 'Saint-Denis', popularity_score = 42, seeks_men = false
       WHERE user_id = $1`,
      [other.id],
    );
    await app.db.query("INSERT INTO tags (name) VALUES ('climbing')");
    await app.db.query("INSERT INTO profile_tags (user_id, tag_id) SELECT $1, id FROM tags WHERE name = 'climbing'", [other.id]);

    const profile = await shown(cookie, other.id);

    assert.deepEqual(profile, {
      id: other.id,
      username: other.username,
      profilePictureUrl: `/api/photos/${other.photoId}`,
      firstName: 'Chloe',
      age: profile.age,
      locationLabel: 'Saint-Denis',
      distanceBand: 'mid',
      popularityScore: 42,
      commonTagsCount: 1,
      lastName: 'Durand',
      gender: 'woman',
      interestedIn: ['woman'],
      biography: 'Hello there.',
      tags: ['climbing', 'hiking'],
      photos: [{ id: other.photoId, url: `/api/photos/${other.photoId}`, isProfilePicture: true }],
      distanceKm: 12,
      online: false,
      lastSeenAt: null,
      relation: { crushedByMe: false, crushedMe: false, connected: false, conversationId: null },
    });
  });

  it('never carries the email, Birth Date or raw position', async () => {
    const { cookie } = await viewer();
    const other = await completeUser();
    const text = JSON.stringify(await shown(cookie, other.id));
    assert.equal(text.includes(other.email), false);
    assert.equal(text.includes('1995-04-12'), false);
    assert.equal(text.includes('2.3215'), false);
    assert.equal(text.includes('48.8838'), false);
    assert.doesNotMatch(text, /"(email|birthDate|lat|lng|location)"/);
  });

  it('computes the age on the current day in Europe/Paris', async () => {
    const { cookie } = await viewer();
    const other = await completeUser();
    setNow(new Date('2026-04-11T21:30:00Z'));
    assert.equal((await shown(cookie, other.id)).age, 30);
    setNow(new Date('2026-04-11T22:30:00Z'));
    assert.equal((await shown(cookie, other.id)).age, 31);
  });

  it('reports the Relation in both directions and the Connection', async () => {
    const { user, cookie } = await viewer();
    const other = await completeUser();
    await crush(app.db, other, user);
    assert.deepEqual((await shown(cookie, other.id)).relation, { crushedByMe: false, crushedMe: true, connected: false, conversationId: null });
    await crush(app.db, user, other);
    assert.deepEqual((await shown(cookie, other.id)).relation, { crushedByMe: true, crushedMe: true, connected: true, conversationId: null });
  });

  it('answers the same unavailable for every cause', async () => {
    const { user, cookie } = await viewer();
    const blockedByMe = await completeUser();
    await block(app.db, user, blockedByMe);
    const blockingMe = await completeUser();
    await block(app.db, blockingMe, user);
    const reportedByMe = await completeUser();
    await fakeReport(app.db, user, reportedByMe);
    const reportingMe = await completeUser();
    await fakeReport(app.db, reportingMe, user);
    const incompatible = await completeUser();
    await app.db.query("UPDATE profiles SET gender = 'man' WHERE user_id = $1", [incompatible.id]);
    await app.db.query('UPDATE profiles SET seeks_men = false WHERE user_id = $1', [user.id]);
    const notInterestedInMe = await completeUser();
    await app.db.query('UPDATE profiles SET seeks_women = false WHERE user_id = $1', [notInterestedInMe.id]);
    const incomplete = await createUser(app.db);

    const causes = {
      missing: crypto.randomUUID(),
      own: user.id,
      blockedByMe: blockedByMe.id,
      blockingMe: blockingMe.id,
      reportedByMe: reportedByMe.id,
      reportingMe: reportingMe.id,
      incompatible: incompatible.id,
      notInterestedInMe: notInterestedInMe.id,
      incomplete: incomplete.id,
    };
    for (const [cause, id] of Object.entries(causes)) {
      assert.deepEqual(await viewBody(cookie, id), UNAVAILABLE, cause);
    }
  });

  it('answers 404 to a malformed id', async () => {
    const { cookie } = await viewer();
    const response = await view(cookie, 'not-a-uuid');
    assert.equal(response.status, 404);
    assert.equal(((await response.json()) as ProtocolError).error.code, 'not_found');
  });

  it('answers 403 profile_incomplete without a Complete Profile', async () => {
    const user = await createUser(app.db);
    const other = await completeUser();
    const response = await view(await logIn(app, user), other.id);
    assert.equal(response.status, 403);
    assert.equal(((await response.json()) as ProtocolError).error.code, 'profile_incomplete');
  });

  it('answers 401 without a session', async () => {
    const other = await completeUser();
    const response = await getJson(app, `/api/profiles/${other.id}`);
    assert.equal(response.status, 401);
  });
});
