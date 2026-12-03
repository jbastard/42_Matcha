import { after, before, beforeEach, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import type { LocationResponse, LocationSearchResponse, Me } from '@matcha/shared/api/me.ts';
import type { SessionUser } from '@matcha/shared/api/session.ts';
import { now, setNow } from './clock.ts';
import { startApp, type TestApp } from '../test/app.ts';
import type { ConfigOverrides } from '../test/config.ts';
import { cacheGeocode, reverseAnswer, searchAnswer } from '../test/geocode.ts';
import { getJson, sendJson } from '../test/http.ts';
import { infoLogs } from '../test/logs.ts';
import { json, startNominatimStub, type NominatimStub } from '../test/nominatim.ts';
import { asCookie, logIn } from '../test/session.ts';
import { completeProfile, createUser } from '../test/users.ts';

type Failure = { ok: false; error: { code: string; fields?: Record<string, string> } };

const DAY_MS = 86_400_000;
const BATIGNOLLES = reverseAnswer({ suburb: 'Batignolles', city: 'Paris', country: 'France' });

describe('Location', () => {
  let stub: NominatimStub;
  let app: TestApp;

  async function startWithStub(config: ConfigOverrides = {}): Promise<TestApp> {
    return startApp({
      config: {
        ...config,
        rateLimits: { login: 1000, loginIp: 1000, geocoding: 1000, ...config.rateLimits },
        nominatim: { url: stub.url, email: 'ops@example.com', intervalMs: 10, ...config.nominatim },
      },
    });
  }

  before(async () => {
    stub = await startNominatimStub();
    app = await startWithStub();
  });

  after(async () => {
    await app.close();
    await stub.close();
  });

  beforeEach(() => {
    stub.requests.length = 0;
    stub.answer(json([]));
  });

  async function loggedIn(on = app) {
    const user = await createUser(on.db);
    return { user, cookie: await logIn(on, user) };
  }

  const putLocation = (cookie: string, body: unknown, on = app) => sendJson(on, 'PUT', '/api/me/location', body, asCookie(cookie));

  const search = (cookie: string, q: string, on = app) => getJson(on, `/api/locations/search?${new URLSearchParams({ q })}`, asCookie(cookie));

  async function savedMe(response: Response): Promise<Me> {
    assert.equal(response.status, 200);
    const body = (await response.json()) as LocationResponse;
    assert.ok(body.ok, JSON.stringify(body));
    return body.me;
  }

  async function failureCode(response: Response): Promise<string> {
    assert.equal(response.status, 200);
    const body = (await response.json()) as Failure;
    assert.equal(body.ok, false);
    return body.error.code;
  }

  async function locationOf(cookie: string): Promise<Me['profile']['location']> {
    return ((await (await getJson(app, '/api/me', asCookie(cookie))).json()) as Me).profile.location;
  }

  async function cacheRow(kind: 'reverse' | 'search', query: string) {
    return app.db.one<{ response: unknown; fetched_at: Date }>('SELECT response, fetched_at FROM geocode_cache WHERE kind = $1 AND query = $2', [kind, query]);
  }

  describe('PUT /api/me/location', () => {
    it('answers 401 without a session', async () => {
      assert.equal((await sendJson(app, 'PUT', '/api/me/location', { source: 'gps', lat: 48.88, lng: 2.32 })).status, 401);
    });

    it('stores the server label from a cached reverse answer and never exposes the point', async () => {
      const { cookie } = await loggedIn();
      await cacheGeocode(app.db, 'reverse', '48.884,2.322', BATIGNOLLES);

      const me = await savedMe(await putLocation(cookie, { source: 'gps', lat: 48.88384, lng: 2.32157 }));
      assert.equal(me.profile.location?.label, 'Batignolles, Paris');
      assert.equal(me.profile.location?.source, 'gps');
      assert.deepEqual(Object.keys(me.profile.location ?? {}).sort(), ['label', 'source', 'updatedAt']);
      assert.deepEqual(await locationOf(cookie), me.profile.location);
      assert.equal(stub.requests.length, 0);
    });

    it('stores the update time from the clock', async () => {
      const { cookie } = await loggedIn();
      setNow(new Date('2026-06-01T10:00:00Z'));
      await cacheGeocode(app.db, 'reverse', '48.884,2.322', BATIGNOLLES);
      const me = await savedMe(await putLocation(cookie, { source: 'manual', lat: 48.884, lng: 2.322 }));
      assert.deepEqual(me.profile.location, { label: 'Batignolles, Paris', source: 'manual', updatedAt: '2026-06-01T10:00:00.000Z' });
    });

    it('reverse-geocodes a miss at zoom 14 with rounded coordinates and the contact User-Agent, then caches it', async () => {
      const { cookie } = await loggedIn();
      stub.answer(json(BATIGNOLLES));

      await savedMe(await putLocation(cookie, { source: 'gps', lat: 48.88384, lng: 2.32157 }));
      assert.equal(stub.requests.length, 1);
      const [request] = stub.requests;
      assert.equal(request.path, '/reverse');
      assert.equal(request.params.get('lat'), '48.884');
      assert.equal(request.params.get('lon'), '2.322');
      assert.equal(request.params.get('zoom'), '14');
      assert.match(request.userAgent ?? '', /^Matcha\/.+ \(ops@example\.com\)$/);
      assert.deepEqual((await cacheRow('reverse', '48.884,2.322'))?.response, BATIGNOLLES);

      const other = await loggedIn();
      await savedMe(await putLocation(other.cookie, { source: 'gps', lat: 48.8841, lng: 2.3219 }));
      assert.equal(stub.requests.length, 1);
    });

    it('labels by the first neighbourhood and city keys, the city alone without a neighbourhood', async () => {
      const { cookie } = await loggedIn();
      const cases: [string, Record<string, string>, string][] = [
        ['1.000,1.000', { neighbourhood: 'Les Épinettes', quarter: 'Q', city_district: 'D', city: 'Paris', town: 'T' }, 'Les Épinettes, Paris'],
        ['2.000,2.000', { quarter: 'Saint-François', city_district: 'D', town: 'Le Havre', village: 'V' }, 'Saint-François, Le Havre'],
        ['3.000,3.000', { city_district: 'Centre', village: 'Étretat' }, 'Centre, Étretat'],
        ['4.000,4.000', { municipality: 'Communauté', county: 'Seine-Maritime' }, 'Communauté'],
        ['5.000,5.000', { suburb: '<img src=x onerror=alert(1)>', town: 'Fécamp' }, '<img src=x onerror=alert(1)>, Fécamp'],
      ];
      for (const [query, address] of cases) await cacheGeocode(app.db, 'reverse', query, reverseAnswer(address));
      for (const [query, , label] of cases) {
        const [lat, lng] = query.split(',').map(Number);
        const me = await savedMe(await putLocation(cookie, { source: 'manual', lat, lng }));
        assert.equal(me.profile.location?.label, label);
      }
    });

    it('answers location_unknown without a city and keeps the previous Location', async () => {
      const { cookie } = await loggedIn();
      await cacheGeocode(app.db, 'reverse', '48.884,2.322', BATIGNOLLES);
      await cacheGeocode(app.db, 'reverse', '45.000,-30.000', { error: 'Unable to geocode' });
      await cacheGeocode(app.db, 'reverse', '46.000,-30.000', reverseAnswer({ suburb: 'Nowhere', state: 'Somewhere' }));
      await savedMe(await putLocation(cookie, { source: 'gps', lat: 48.884, lng: 2.322 }));

      assert.equal(await failureCode(await putLocation(cookie, { source: 'gps', lat: 45, lng: -30 })), 'location_unknown');
      assert.equal(await failureCode(await putLocation(cookie, { source: 'gps', lat: 46, lng: -30 })), 'location_unknown');
      assert.equal((await locationOf(cookie))?.label, 'Batignolles, Paris');
    });

    it('ignores a label sent by the client', async () => {
      const { cookie } = await loggedIn();
      await cacheGeocode(app.db, 'reverse', '48.884,2.322', BATIGNOLLES);
      const me = await savedMe(await putLocation(cookie, { source: 'gps', lat: 48.884, lng: 2.322, label: '<img src=x onerror=alert(1)>' }));
      assert.equal(me.profile.location?.label, 'Batignolles, Paris');
    });

    it('refreshes a cache row older than 30 days and reuses a younger one', async () => {
      const { cookie } = await loggedIn();
      await cacheGeocode(app.db, 'reverse', '48.884,2.322', reverseAnswer({ suburb: 'Old', city: 'Paris' }), new Date(now().getTime() - 31 * DAY_MS));
      await cacheGeocode(app.db, 'reverse', '48.000,2.000', reverseAnswer({ suburb: 'Recent', city: 'Paris' }), new Date(now().getTime() - 29 * DAY_MS));
      stub.answer(json(BATIGNOLLES));

      assert.equal((await savedMe(await putLocation(cookie, { source: 'gps', lat: 48.884, lng: 2.322 }))).profile.location?.label, 'Batignolles, Paris');
      assert.equal(stub.requests.length, 1);
      const refreshed = await cacheRow('reverse', '48.884,2.322');
      assert.deepEqual(refreshed?.response, BATIGNOLLES);
      assert.ok(now().getTime() - (refreshed?.fetched_at.getTime() ?? 0) < DAY_MS);

      assert.equal((await savedMe(await putLocation(cookie, { source: 'gps', lat: 48, lng: 2 }))).profile.location?.label, 'Recent, Paris');
      assert.equal(stub.requests.length, 1);
    });

    it('answers the field error for out-of-range, non-finite or missing coordinates and a bad source', async () => {
      const { cookie } = await loggedIn();
      const bodies: [string, string[]][] = [
        ['{"source":"gps","lat":90.5,"lng":2}', ['lat']],
        ['{"source":"gps","lat":48,"lng":-180.1}', ['lng']],
        ['{"source":"gps","lat":1e999,"lng":2}', ['lat']],
        ['{"source":"gps","lat":"NaN","lng":"Infinity"}', ['lat', 'lng']],
        ['{"source":"gps"}', ['lat', 'lng']],
        ['{"source":"ip","lat":48,"lng":2}', ['source']],
      ];
      for (const [body, fields] of bodies) {
        const response = await fetch(`${app.url}/api/me/location`, {
          method: 'PUT',
          headers: { Origin: app.origin, 'Content-Type': 'application/json', ...asCookie(cookie) },
          body,
        });
        assert.equal(response.status, 400, body);
        const error = ((await response.json()) as Failure).error;
        assert.equal(error.code, 'invalid_request');
        assert.deepEqual(Object.keys(error.fields ?? {}), fields, body);
      }
      assert.equal(await locationOf(cookie), null);
      assert.equal(stub.requests.length, 0);
    });

    it('completes a profile that only lacked a Location, as GET /api/session shows', async () => {
      const user = await createUser(app.db);
      await completeProfile(app.db, user);
      await app.db.query(
        'UPDATE profiles SET location = NULL, location_label = NULL, location_source = NULL, location_updated_at = NULL, is_complete = false WHERE user_id = $1',
        [user.id],
      );
      const cookie = await logIn(app, user);
      const session = async () => ((await (await getJson(app, '/api/session', asCookie(cookie))).json()) as SessionUser).profileComplete;
      assert.equal(await session(), false);
      await cacheGeocode(app.db, 'reverse', '48.884,2.322', BATIGNOLLES);

      const me = await savedMe(await putLocation(cookie, { source: 'gps', lat: 48.884, lng: 2.322 }));
      assert.equal(me.profileComplete, true);
      assert.equal(await session(), true);
    });

    it('answers geocoding_unavailable when Nominatim answers an error, and stores nothing', async () => {
      const { cookie } = await loggedIn();
      stub.answer((_request, res) => {
        res.writeHead(503).end();
      });
      assert.equal(await failureCode(await putLocation(cookie, { source: 'gps', lat: 48.884, lng: 2.322 })), 'geocoding_unavailable');
      assert.deepEqual(infoLogs('Geocoding failed'), [{ route: 'reverse', reason: 'HTTP 503' }]);
      assert.equal(await locationOf(cookie), null);
      assert.equal(await cacheRow('reverse', '48.884,2.322'), null);
    });

    it('answers 403 without an Origin or with a foreign one', async () => {
      const { cookie } = await loggedIn();
      const body = { source: 'gps', lat: 48.884, lng: 2.322 };
      const without = await fetch(`${app.url}/api/me/location`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...asCookie(cookie) },
        body: JSON.stringify(body),
      });
      assert.equal(without.status, 403);
      assert.equal((await sendJson(app, 'PUT', '/api/me/location', body, { ...asCookie(cookie), Origin: 'https://evil.example' })).status, 403);
      assert.equal(await locationOf(cookie), null);
      assert.equal(stub.requests.length, 0);
    });
  });

  describe('GET /api/locations/search', () => {
    it('answers 401 without a session', async () => {
      assert.equal((await getJson(app, '/api/locations/search?q=Paris')).status, 401);
    });

    it('answers at most 5 labelled candidates from the cache, dropping places without a city and duplicates', async () => {
      const { cookie } = await loggedIn();
      const places: { lat: string; lon: string; address: Record<string, string> }[] = [
        { lat: '49.4938', lon: '0.1077', address: { city: 'Le Havre', country: 'France' } },
        { lat: '49.5', lon: '0.12', address: { suburb: 'Sanvic', city: 'Le Havre' } },
        { lat: '49.5', lon: '0.12', address: { suburb: 'Sanvic', city: 'Le Havre' } },
        { lat: '49.6', lon: '0.2', address: { state: 'Normandie' } },
        { lat: '49.1', lon: '0.3', address: { town: 'Harfleur' } },
        { lat: '49.2', lon: '0.4', address: { village: 'Gonfreville' } },
        { lat: '49.3', lon: '0.5', address: { municipality: 'Montivilliers' } },
        { lat: '49.4', lon: '0.6', address: { town: 'Sainte-Adresse' } },
      ];
      await cacheGeocode(app.db, 'search', 'le havre', searchAnswer(places));

      const response = await search(cookie, '  Le   HAVRE ');
      assert.equal(response.status, 200);
      const body = (await response.json()) as LocationSearchResponse;
      assert.ok(body.ok);
      assert.deepEqual(body.candidates, [
        { label: 'Le Havre', lat: 49.4938, lng: 0.1077 },
        { label: 'Sanvic, Le Havre', lat: 49.5, lng: 0.12 },
        { label: 'Harfleur', lat: 49.1, lng: 0.3 },
        { label: 'Gonfreville', lat: 49.2, lng: 0.4 },
        { label: 'Montivilliers', lat: 49.3, lng: 0.5 },
      ]);
      assert.equal(stub.requests.length, 0);
    });

    it('sends a miss to Nominatim search with at most 5 results and caches the answer', async () => {
      const { cookie } = await loggedIn();
      const answer = searchAnswer([{ lat: '49.4938', lon: '0.1077', address: { city: 'Le Havre' } }]);
      stub.answer(json(answer));

      const body = (await (await search(cookie, 'Le Havre')).json()) as LocationSearchResponse;
      assert.deepEqual(body, { ok: true, candidates: [{ label: 'Le Havre', lat: 49.4938, lng: 0.1077 }] });
      const [request] = stub.requests;
      assert.equal(request.path, '/search');
      assert.equal(request.params.get('q'), 'le havre');
      assert.equal(request.params.get('limit'), '5');
      assert.match(request.userAgent ?? '', /\(ops@example\.com\)$/);
      assert.deepEqual((await cacheRow('search', 'le havre'))?.response, answer);
    });

    it('answers the field error for a q outside 2..200 characters', async () => {
      const { cookie } = await loggedIn();
      for (const q of ['', 'x', '   x   ', 'x'.repeat(201)]) {
        const response = await search(cookie, q);
        assert.equal(response.status, 400, q);
        const error = ((await response.json()) as Failure).error;
        assert.equal(error.code, 'invalid_request');
        assert.deepEqual(Object.keys(error.fields ?? {}), ['q']);
      }
      assert.equal((await getJson(app, '/api/locations/search', asCookie(cookie))).status, 400);
      assert.equal(stub.requests.length, 0);
    });

    it('passes quote, comment and UNION payloads as plain text and changes no data', async () => {
      const { user, cookie } = await loggedIn();
      const payloads = ["' OR '1'='1", "paris'; DROP TABLE geocode_cache; --", 'paris /* comment */', "x' UNION SELECT email, password_hash FROM users --"];
      for (const q of payloads) {
        const body = (await (await search(cookie, q)).json()) as LocationSearchResponse;
        assert.deepEqual(body, { ok: true, candidates: [] }, q);
      }
      assert.deepEqual(
        stub.requests.map((request) => request.params.get('q')),
        payloads.map((q) => q.toLowerCase()),
      );
      const rows = await app.db.many<{ query: string }>("SELECT query FROM geocode_cache WHERE kind = 'search' ORDER BY query");
      assert.deepEqual(rows.map(({ query }) => query), payloads.map((q) => q.toLowerCase()).sort());
      assert.ok(await app.db.one('SELECT 1 FROM users WHERE id = $1', [user.id]));
    });
  });

  describe('Nominatim queue', () => {
    it('spaces two misses at least 1 s apart', async () => {
      const spaced = await startWithStub({ nominatim: { intervalMs: 1000 } });
      try {
        const { cookie } = await loggedIn(spaced);
        const answers = await Promise.all([search(cookie, 'Rouen', spaced), search(cookie, 'Caen', spaced)]);
        assert.deepEqual(answers.map((answer) => answer.status), [200, 200]);
        assert.equal(stub.requests.length, 2);
        assert.ok(stub.requests[1].at - stub.requests[0].at >= 1000, `${stub.requests[1].at - stub.requests[0].at} ms apart`);
      } finally {
        await spaced.close();
      }
    });

    it('answers geocoding_unavailable when Nominatim hangs past the timeout', async () => {
      const hanging = await startWithStub({ nominatim: { timeoutMs: 200 } });
      try {
        const { cookie } = await loggedIn(hanging);
        stub.answer(() => {});
        assert.equal(await failureCode(await search(cookie, 'Rouen', hanging)), 'geocoding_unavailable');
        assert.equal(await failureCode(await putLocation(cookie, { source: 'gps', lat: 49.443, lng: 1.099 }, hanging)), 'geocoding_unavailable');
        assert.deepEqual(
          infoLogs('Geocoding failed').map(({ route }) => route),
          ['search', 'reverse'],
        );
      } finally {
        await hanging.close();
      }
    });

    it('answers geocoding_unavailable without calling Nominatim when the queue wait is over the timeout', async () => {
      const busy = await startWithStub({ nominatim: { intervalMs: 1000, timeoutMs: 1500 } });
      try {
        const { cookie } = await loggedIn(busy);
        const answers = await Promise.all(['Rouen', 'Caen', 'Évreux'].map((q) => search(cookie, q, busy)));
        const bodies = (await Promise.all(answers.map((answer) => answer.json()))) as LocationSearchResponse[];
        assert.deepEqual(
          bodies.map((body) => (body.ok ? 'ok' : body.error.code)).sort(),
          ['geocoding_unavailable', 'ok', 'ok'],
        );
        assert.equal(stub.requests.length, 2);
      } finally {
        await busy.close();
      }
    });
  });

  describe('rate limits', () => {
    it('answers rate_limited from the Geocoding bucket shared by search and Location, per user', async () => {
      const limited = await startWithStub({ rateLimits: { geocoding: 2 } });
      try {
        const { cookie } = await loggedIn(limited);
        const other = await loggedIn(limited);
        await cacheGeocode(limited.db, 'search', 'rouen', searchAnswer([]));
        await cacheGeocode(limited.db, 'reverse', '48.884,2.322', BATIGNOLLES);

        assert.equal(((await (await search(cookie, 'Rouen', limited)).json()) as LocationSearchResponse).ok, true);
        await savedMe(await putLocation(cookie, { source: 'gps', lat: 48.884, lng: 2.322 }, limited));
        const third = await search(cookie, 'Rouen', limited);
        assert.ok(Number(third.headers.get('Retry-After')) > 0);
        assert.equal(await failureCode(third), 'rate_limited');
        assert.equal(await failureCode(await putLocation(cookie, { source: 'gps', lat: 48.884, lng: 2.322 }, limited)), 'rate_limited');
        assert.equal(((await (await search(other.cookie, 'Rouen', limited)).json()) as LocationSearchResponse).ok, true);
      } finally {
        await limited.close();
      }
    });
  });
});
