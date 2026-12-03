import { after, before, describe, it } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import sharp from 'sharp';
import type { Me } from '@matcha/shared/api/me.ts';
import type { SessionUser } from '@matcha/shared/api/session.ts';
import { startApp, type TestApp } from '../test/app.ts';
import { getJson, sendJson } from '../test/http.ts';
import { asCookie, logIn } from '../test/session.ts';
import { completeProfile, createUser } from '../test/users.ts';

type Uploaded = { ok: true; me: Me } | { ok: false; error: { code: string } };
type ProtocolError = { error: { code: string } };

const FIXTURES = join(import.meta.dirname, '../test/fixtures/photos');
const HOSTILE = ['image.svg', 'html-renamed.jpg', 'jpeg-html-polyglot.jpg', 'image.gif', 'pixel-bomb.png'];
const TEN_MB = 10 * 1024 * 1024;

function fixture(name: string): Promise<Buffer> {
  return readFile(join(FIXTURES, name));
}

describe('Photos', () => {
  let app: TestApp;
  let uploadsDir: string;

  before(async () => {
    uploadsDir = await mkdtemp(join(tmpdir(), 'matcha-uploads-'));
    app = await startApp({ config: { uploadsDir, rateLimits: { login: 1000, loginIp: 1000, upload: 1000 } } });
  });

  after(async () => {
    await app.close();
    await rm(uploadsDir, { recursive: true, force: true });
  });

  async function loggedIn() {
    const user = await createUser(app.db);
    return { user, cookie: await logIn(app, user) };
  }

  function photoForm(bytes: Buffer, filename: string, field = 'photo'): FormData {
    const form = new FormData();
    form.append(field, new Blob([new Uint8Array(bytes)]), filename);
    return form;
  }

  function postForm(cookie: string | null, form: FormData, headers: Record<string, string> = {}): Promise<Response> {
    return fetch(`${app.url}/api/me/photos`, {
      method: 'POST',
      headers: { Origin: app.origin, ...(cookie && asCookie(cookie)), ...headers },
      body: form,
    });
  }

  async function upload(cookie: string, name: string): Promise<Uploaded> {
    const response = await postForm(cookie, photoForm(await fixture(name), name));
    assert.equal(response.status, 200);
    return (await response.json()) as Uploaded;
  }

  async function uploaded(cookie: string, name: string): Promise<Me> {
    const result = await upload(cookie, name);
    assert.ok(result.ok, JSON.stringify(result));
    return result.me;
  }

  async function storedFiles(): Promise<string[]> {
    return readdir(uploadsDir);
  }

  async function photoCount(userId: string): Promise<number> {
    return (await app.db.one<{ count: number }>('SELECT count(*)::int AS count FROM photos WHERE user_id = $1', [userId]))?.count ?? 0;
  }

  async function session(cookie: string): Promise<SessionUser> {
    return (await (await getJson(app, '/api/session', asCookie(cookie))).json()) as SessionUser;
  }

  describe('POST /api/me/photos', () => {
    it('answers 401 without a session', async () => {
      const response = await postForm(null, photoForm(await fixture('small.png'), 'small.png'));
      assert.equal(response.status, 401);
    });

    it('stores a JPEG with EXIF GPS as an upright WebP without metadata', async () => {
      const { cookie } = await loggedIn();
      const me = await uploaded(cookie, 'gps-rotated.jpg');
      const [photo] = me.profile.photos;
      const stored = await readFile(join(uploadsDir, photo.id));
      const metadata = await sharp(stored).metadata();
      assert.equal(metadata.format, 'webp');
      assert.equal(metadata.exif, undefined);
      assert.equal(metadata.icc, undefined);
      assert.equal(metadata.xmp, undefined);
      assert.deepEqual([metadata.width, metadata.height], [20, 40]);
      assert.equal(stored.includes(Buffer.from('Fixture Camera')), false);
    });

    it('accepts PNG and WebP and shrinks the longest edge to 1600 px', async () => {
      const { cookie } = await loggedIn();
      await uploaded(cookie, 'small.png');
      await uploaded(cookie, 'small.webp');
      const me = await uploaded(cookie, 'wide.png');
      const wide = await sharp(await readFile(join(uploadsDir, me.profile.photos[2].id))).metadata();
      assert.deepEqual([wide.format, wide.width, wide.height], ['webp', 1600, 100]);
    });

    it('makes the first photo the Profile Picture, shown in GET /api/session', async () => {
      const { cookie } = await loggedIn();
      assert.equal((await session(cookie)).user?.profilePictureUrl, null);
      const first = (await uploaded(cookie, 'small.png')).profile.photos[0];
      assert.deepEqual(first, { id: first.id, url: `/api/photos/${first.id}`, isProfilePicture: true });
      const me = await uploaded(cookie, 'small.webp');
      assert.deepEqual(
        me.profile.photos.map((photo) => photo.isProfilePicture),
        [true, false],
      );
      assert.equal((await session(cookie)).user?.profilePictureUrl, first.url);
    });

    it('reports the Profile Picture at login', async () => {
      const { user, cookie } = await loggedIn();
      const me = await uploaded(cookie, 'small.png');
      const response = await sendJson(app, 'POST', '/api/auth/login', { username: user.username, password: user.password });
      const body = (await response.json()) as SessionUser;
      assert.equal(body.user?.profilePictureUrl, me.profile.photos[0].url);
    });

    it('completes a profile that only lacked a photo', async () => {
      const user = await createUser(app.db);
      await completeProfile(app.db, user);
      await app.db.query('DELETE FROM photos WHERE user_id = $1', [user.id]);
      await app.db.query('UPDATE profiles SET is_complete = false WHERE user_id = $1', [user.id]);
      const cookie = await logIn(app, user);
      assert.equal((await session(cookie)).profileComplete, false);

      const me = await uploaded(cookie, 'small.png');
      assert.equal(me.profileComplete, true);
      assert.equal((await session(cookie)).profileComplete, true);
    });

    it('answers photo_limit_reached to one of two concurrent uploads at 4 photos and stores 5', async () => {
      const { user, cookie } = await loggedIn();
      for (let index = 0; index < 4; index += 1) await uploaded(cookie, 'small.png');
      const results = await Promise.all([upload(cookie, 'small.png'), upload(cookie, 'small.webp')]);
      assert.deepEqual(results.map((result) => result.ok).sort(), [false, true]);
      const refused = results.find((result) => !result.ok) as Extract<Uploaded, { ok: false }>;
      assert.equal(refused.error.code, 'photo_limit_reached');
      assert.equal(await photoCount(user.id), 5);
      const me = (await (await getJson(app, '/api/me', asCookie(cookie))).json()) as Me;
      assert.deepEqual((await storedFiles()).filter((file) => me.profile.photos.some((photo) => photo.id === file)).length, 5);
    });

    it('answers photo_limit_reached to a sixth upload and stores nothing', async () => {
      const { user, cookie } = await loggedIn();
      for (let index = 0; index < 5; index += 1) await uploaded(cookie, 'small.png');
      const filesBefore = await storedFiles();
      const result = await upload(cookie, 'small.png');
      assert.equal((result as Extract<Uploaded, { ok: false }>).error.code, 'photo_limit_reached');
      assert.equal(await photoCount(user.id), 5);
      assert.deepEqual(await storedFiles(), filesBefore);
    });

    for (const name of HOSTILE) {
      it(`answers invalid_image for ${name} and stores nothing`, async () => {
        const { user, cookie } = await loggedIn();
        const filesBefore = await storedFiles();
        const result = await upload(cookie, name);
        assert.deepEqual(result.ok, false);
        assert.equal((result as Extract<Uploaded, { ok: false }>).error.code, 'invalid_image');
        assert.equal(await photoCount(user.id), 0);
        assert.deepEqual(await storedFiles(), filesBefore);
      });
    }

    it('answers 400 without a photo, with another field or with two files', async () => {
      const { user, cookie } = await loggedIn();
      const bytes = await fixture('small.png');
      const extraField = photoForm(bytes, 'small.png');
      extraField.append('caption', 'hello');
      const twoFiles = photoForm(bytes, 'small.png');
      twoFiles.append('photo', new Blob([new Uint8Array(bytes)]), 'again.png');
      for (const form of [new FormData(), photoForm(bytes, 'small.png', 'picture'), extraField, twoFiles]) {
        const response = await postForm(cookie, form);
        assert.equal(response.status, 400);
        assert.equal(((await response.json()) as ProtocolError).error.code, 'invalid_request');
      }
      assert.equal(await photoCount(user.id), 0);
    });

    it('answers 413 over 10 MB', async () => {
      const { user, cookie } = await loggedIn();
      const response = await postForm(cookie, photoForm(Buffer.alloc(TEN_MB + 1), 'huge.jpg'));
      assert.equal(response.status, 413);
      assert.equal(((await response.json()) as ProtocolError).error.code, 'payload_too_large');
      assert.equal(await photoCount(user.id), 0);
    });

    it('answers 415 to a JSON body', async () => {
      const { cookie } = await loggedIn();
      const response = await sendJson(app, 'POST', '/api/me/photos', { photo: 'data' }, asCookie(cookie));
      assert.equal(response.status, 415);
      assert.equal(((await response.json()) as ProtocolError).error.code, 'unsupported_media_type');
    });

    it('answers 403 without an Origin or with a foreign one', async () => {
      const { user, cookie } = await loggedIn();
      const bytes = await fixture('small.png');
      const without = await fetch(`${app.url}/api/me/photos`, { method: 'POST', headers: asCookie(cookie), body: photoForm(bytes, 'small.png') });
      assert.equal(without.status, 403);
      assert.equal((await postForm(cookie, photoForm(bytes, 'small.png'), { Origin: 'https://evil.example' })).status, 403);
      assert.equal(await photoCount(user.id), 0);
    });

    it('answers rate_limited with Retry-After past the Upload bucket', async () => {
      const limited = await startApp({ config: { uploadsDir, rateLimits: { login: 1000, loginIp: 1000, upload: 2 } } });
      try {
        const user = await createUser(limited.db);
        const cookie = await logIn(limited, user);
        const send = async () =>
          fetch(`${limited.url}/api/me/photos`, {
            method: 'POST',
            headers: { Origin: limited.origin, ...asCookie(cookie) },
            body: photoForm(await fixture('small.png'), 'small.png'),
          });
        assert.equal((await send()).status, 200);
        assert.equal((await send()).status, 200);
        const response = await send();
        assert.equal(response.status, 200);
        assert.equal(((await response.json()) as { error: { code: string } }).error.code, 'rate_limited');
        assert.ok(Number(response.headers.get('Retry-After')) > 0);
      } finally {
        await limited.close();
      }
    });
  });

  describe('DELETE /api/me/photos/:id', () => {
    function deletePhoto(cookie: string, id: string): Promise<Response> {
      return sendJson(app, 'DELETE', `/api/me/photos/${encodeURIComponent(id)}`, undefined, asCookie(cookie));
    }

    async function deleted(cookie: string, id: string): Promise<Me> {
      const response = await deletePhoto(cookie, id);
      assert.equal(response.status, 200);
      return (await response.json()) as Me;
    }

    it('deletes the photo and its file and returns Me', async () => {
      const { cookie } = await loggedIn();
      await uploaded(cookie, 'small.png');
      const [first, second] = (await uploaded(cookie, 'small.webp')).profile.photos;
      const me = await deleted(cookie, second.id);
      assert.deepEqual(me.profile.photos, [first]);
      assert.equal((await storedFiles()).includes(second.id), false);
      assert.equal((await getJson(app, second.url, asCookie(cookie))).status, 404);
    });

    it('promotes the oldest remaining photo when the Profile Picture is deleted', async () => {
      const { cookie } = await loggedIn();
      await uploaded(cookie, 'small.png');
      await uploaded(cookie, 'small.webp');
      const [profilePicture, oldest, newest] = (await uploaded(cookie, 'small.png')).profile.photos;
      const me = await deleted(cookie, profilePicture.id);
      assert.deepEqual(me.profile.photos, [
        { ...oldest, isProfilePicture: true },
        { ...newest, isProfilePicture: false },
      ]);
      assert.equal((await session(cookie)).user?.profilePictureUrl, oldest.url);
    });

    it('makes the profile incomplete again when the last photo is deleted', async () => {
      const user = await createUser(app.db);
      const { photoId } = await completeProfile(app.db, user);
      const cookie = await logIn(app, user);
      assert.equal((await getJson(app, '/api/_test/complete', asCookie(cookie))).status, 200);

      const me = await deleted(cookie, photoId);
      assert.deepEqual(me.profile.photos, []);
      assert.equal(me.profileComplete, false);
      assert.equal((await session(cookie)).profileComplete, false);
      const gated = await getJson(app, '/api/_test/complete', asCookie(cookie));
      assert.equal(gated.status, 403);
      assert.equal(((await gated.json()) as ProtocolError).error.code, 'profile_incomplete');
    });

    it("answers 404 to another user's photo and keeps it", async () => {
      const owner = await loggedIn();
      const [photo] = (await uploaded(owner.cookie, 'small.png')).profile.photos;
      const { cookie } = await loggedIn();
      const response = await deletePhoto(cookie, photo.id);
      assert.equal(response.status, 404);
      assert.equal(((await response.json()) as ProtocolError).error.code, 'not_found');
      assert.equal(await photoCount(owner.user.id), 1);
      assert.equal((await storedFiles()).includes(photo.id), true);
    });

    it('answers 404 to a malformed or unknown id', async () => {
      const { cookie } = await loggedIn();
      for (const id of ['nope', "1' OR '1'='1", '0193a1b2-0000-7000-8000-000000000000']) {
        const response = await deletePhoto(cookie, id);
        assert.equal(response.status, 404, id);
        assert.equal(((await response.json()) as ProtocolError).error.code, 'not_found');
      }
    });

    it('answers 401 without a session', async () => {
      const { cookie } = await loggedIn();
      const [photo] = (await uploaded(cookie, 'small.png')).profile.photos;
      const response = await sendJson(app, 'DELETE', `/api/me/photos/${photo.id}`);
      assert.equal(response.status, 401);
    });

    it('answers 403 without an Origin or with a foreign one', async () => {
      const { user, cookie } = await loggedIn();
      const [photo] = (await uploaded(cookie, 'small.png')).profile.photos;
      const without = await fetch(`${app.url}/api/me/photos/${photo.id}`, { method: 'DELETE', headers: asCookie(cookie) });
      assert.equal(without.status, 403);
      assert.equal((await sendJson(app, 'DELETE', `/api/me/photos/${photo.id}`, undefined, { ...asCookie(cookie), Origin: 'https://evil.example' })).status, 403);
      assert.equal(await photoCount(user.id), 1);
      assert.equal((await storedFiles()).includes(photo.id), true);
    });
  });

  describe('PUT /api/me/profile-picture', () => {
    function choose(cookie: string | null, body: unknown): Promise<Response> {
      return sendJson(app, 'PUT', '/api/me/profile-picture', body, cookie ? asCookie(cookie) : {});
    }

    it('switches the Profile Picture and keeps exactly one', async () => {
      const { user, cookie } = await loggedIn();
      await uploaded(cookie, 'small.png');
      await uploaded(cookie, 'small.webp');
      const [first, second, third] = (await uploaded(cookie, 'small.png')).profile.photos;
      const response = await choose(cookie, { photoId: third.id });
      assert.equal(response.status, 200);
      const me = (await response.json()) as Me;
      assert.deepEqual(me.profile.photos, [
        { ...first, isProfilePicture: false },
        { ...second, isProfilePicture: false },
        { ...third, isProfilePicture: true },
      ]);
      assert.equal((await choose(cookie, { photoId: third.id })).status, 200);
      const pictures = await app.db.one<{ count: number }>(
        'SELECT count(*)::int AS count FROM photos WHERE user_id = $1 AND is_profile_picture',
        [user.id],
      );
      assert.equal(pictures?.count, 1);
      assert.equal((await session(cookie)).user?.profilePictureUrl, third.url);
    });

    it("answers 404 to another user's photo and changes nothing", async () => {
      const owner = await loggedIn();
      await uploaded(owner.cookie, 'small.png');
      const [, theirs] = (await uploaded(owner.cookie, 'small.webp')).profile.photos;
      const { cookie } = await loggedIn();
      const [mine] = (await uploaded(cookie, 'small.png')).profile.photos;
      const response = await choose(cookie, { photoId: theirs.id });
      assert.equal(response.status, 404);
      assert.equal(((await response.json()) as ProtocolError).error.code, 'not_found');
      const own = (await (await getJson(app, '/api/me', asCookie(cookie))).json()) as Me;
      assert.deepEqual(own.profile.photos, [mine]);
      const others = (await (await getJson(app, '/api/me', asCookie(owner.cookie))).json()) as Me;
      assert.deepEqual(
        others.profile.photos.map((photo) => photo.isProfilePicture),
        [true, false],
      );
    });

    it('answers 400 to a missing or malformed photoId', async () => {
      const { cookie } = await loggedIn();
      await uploaded(cookie, 'small.png');
      for (const body of [{}, { photoId: 42 }, { photoId: "1' OR '1'='1" }]) {
        const response = await choose(cookie, body);
        assert.equal(response.status, 400, JSON.stringify(body));
        assert.equal(((await response.json()) as ProtocolError).error.code, 'invalid_request');
      }
    });

    it('answers 401 without a session', async () => {
      const { cookie } = await loggedIn();
      const [photo] = (await uploaded(cookie, 'small.png')).profile.photos;
      assert.equal((await choose(null, { photoId: photo.id })).status, 401);
    });

    it('answers 403 without an Origin or with a foreign one', async () => {
      const { cookie } = await loggedIn();
      await uploaded(cookie, 'small.png');
      const [first, second] = (await uploaded(cookie, 'small.webp')).profile.photos;
      const without = await fetch(`${app.url}/api/me/profile-picture`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json', ...asCookie(cookie) },
        body: JSON.stringify({ photoId: second.id }),
      });
      assert.equal(without.status, 403);
      assert.equal((await sendJson(app, 'PUT', '/api/me/profile-picture', { photoId: second.id }, { ...asCookie(cookie), Origin: 'https://evil.example' })).status, 403);
      const me = (await (await getJson(app, '/api/me', asCookie(cookie))).json()) as Me;
      assert.deepEqual(me.profile.photos, [first, second]);
    });
  });

  describe('profile writes limit', () => {
    async function withLimitedApp(run: (limited: TestApp, cookie: string, photos: Me['profile']['photos']) => Promise<void>): Promise<void> {
      const limited = await startApp({ config: { uploadsDir, rateLimits: { login: 1000, loginIp: 1000, upload: 1000, profileWrites: 2 } } });
      try {
        const cookie = await logIn(limited, await createUser(limited.db));
        const send = async (name: string) =>
          fetch(`${limited.url}/api/me/photos`, {
            method: 'POST',
            headers: { Origin: limited.origin, ...asCookie(cookie) },
            body: photoForm(await fixture(name), name),
          });
        await send('small.png');
        const result = (await (await send('small.webp')).json()) as Uploaded;
        assert.ok(result.ok, JSON.stringify(result));
        await run(limited, cookie, result.me.profile.photos);
      } finally {
        await limited.close();
      }
    }

    it('counts DELETE /api/me/photos/:id in the Profile writes bucket', async () => {
      await withLimitedApp(async (limited, cookie, [first, second]) => {
        assert.equal((await sendJson(limited, 'PATCH', '/api/me', { gender: 'man' }, asCookie(cookie))).status, 200);
        assert.equal((await sendJson(limited, 'DELETE', `/api/me/photos/${first.id}`, undefined, asCookie(cookie))).status, 200);
        const third = await sendJson(limited, 'DELETE', `/api/me/photos/${second.id}`, undefined, asCookie(cookie));
        assert.ok(Number(third.headers.get('Retry-After')) > 0);
        assert.equal(((await third.json()) as ProtocolError).error.code, 'rate_limited');
      });
    });

    it('counts PUT /api/me/profile-picture in the Profile writes bucket', async () => {
      await withLimitedApp(async (limited, cookie, [first, second]) => {
        assert.equal((await sendJson(limited, 'PATCH', '/api/me', { gender: 'man' }, asCookie(cookie))).status, 200);
        assert.equal((await sendJson(limited, 'PUT', '/api/me/profile-picture', { photoId: second.id }, asCookie(cookie))).status, 200);
        const third = await sendJson(limited, 'PUT', '/api/me/profile-picture', { photoId: first.id }, asCookie(cookie));
        assert.ok(Number(third.headers.get('Retry-After')) > 0);
        assert.equal(((await third.json()) as ProtocolError).error.code, 'rate_limited');
      });
    });
  });

  describe('Account Deletion', () => {
    it("deletes the user's photo files and keeps other users' files", async () => {
      const { user, cookie } = await loggedIn();
      await uploaded(cookie, 'small.png');
      const own = (await uploaded(cookie, 'small.webp')).profile.photos.map((photo) => photo.id);
      const other = await loggedIn();
      const [theirs] = (await uploaded(other.cookie, 'small.png')).profile.photos;

      const response = await sendJson(app, 'DELETE', '/api/me', { currentPassword: user.password }, asCookie(cookie));
      assert.deepEqual(await response.json(), { ok: true });
      const files = await storedFiles();
      assert.deepEqual(
        own.filter((id) => files.includes(id)),
        [],
      );
      assert.equal(files.includes(theirs.id), true);
    });
  });

  describe('multipart on JSON routes', () => {
    it('answers 415 to a multipart body on PATCH /api/me', async () => {
      const { cookie } = await loggedIn();
      const form = new FormData();
      form.append('biography', 'Hello');
      const response = await fetch(`${app.url}/api/me`, { method: 'PATCH', headers: { Origin: app.origin, ...asCookie(cookie) }, body: form });
      assert.equal(response.status, 415);
    });
  });

  describe('GET /api/photos/:id', () => {
    it('serves the stored bytes with the fixed headers, to the owner and to another session', async () => {
      const { cookie } = await loggedIn();
      const [photo] = (await uploaded(cookie, 'small.png')).profile.photos;
      const stored = await readFile(join(uploadsDir, photo.id));
      const other = await loggedIn();
      for (const viewer of [cookie, other.cookie]) {
        const response = await getJson(app, photo.url, asCookie(viewer));
        assert.equal(response.status, 200);
        assert.equal(response.headers.get('Content-Type'), 'image/webp');
        assert.equal(response.headers.get('X-Content-Type-Options'), 'nosniff');
        assert.equal(response.headers.get('Cache-Control'), 'private, max-age=3600');
        assert.deepEqual(Buffer.from(await response.arrayBuffer()), stored);
      }
    });

    it('answers 401 without a session', async () => {
      const { cookie } = await loggedIn();
      const [photo] = (await uploaded(cookie, 'small.png')).profile.photos;
      assert.equal((await getJson(app, photo.url)).status, 401);
    });

    it('answers 404 to a malformed or unknown id', async () => {
      const { cookie } = await loggedIn();
      for (const id of ['nope', "1' OR '1'='1", '0193a1b2-0000-7000-8000-00000000000', '0193a1b2-0000-7000-8000-000000000000']) {
        const response = await getJson(app, `/api/photos/${encodeURIComponent(id)}`, asCookie(cookie));
        assert.equal(response.status, 404, id);
        assert.equal(((await response.json()) as ProtocolError).error.code, 'not_found');
      }
    });
  });
});
