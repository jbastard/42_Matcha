# API contract

The JSON API under `/api` and the event stream under `/ws` that the SPA uses for every screen of `docs/specs/screens-and-navigation.md`. Transport follows ADR 0002 (same origin), ADR 0004 (sessions, CSRF) and ADR 0005 (push-only WebSocket); status codes follow ADR 0008. Vocabulary follows `GLOSSARY.md`. Decided in issue 28.

Bonus routes are specified by each bonus spec and follow the conventions below. Security headers, rate limits, field validation, photo access and the upload pipeline follow `docs/specs/security.md`.

## Types in `shared/`

- `shared/src/api/` holds one module per domain (`auth`, `session`, `me`, `profiles`, `browse`, `activity`, `chat`, `notifications`, and per bonus, such as `map` of `docs/specs/interactive-map.md`, `meetups` of `docs/specs/meetups.md` and `oauth` of `docs/specs/oauth.md`) and an `ApiRoutes` type keyed by `"METHOD /path"`, giving for each route `{ query?, body?, response }`.
- `shared/src/ws.ts` holds `WsEvent`, a discriminated union on `type` that bonuses extend.
- These are TypeScript types only: nothing validates at runtime from them. Validation is the homegrown module of `shared/` (ADR 0001), run by the client before sending and always again by the server (R-SEC-05).
- The homegrown `fetch` client and the Express handlers are typed through `ApiRoutes`.

## Conventions

### Requests

- Bodies are `application/json`, except `POST /api/me/photos` (multipart). Anything else: 415.
- Every non-GET request must carry an `Origin` equal to the app's origin, otherwise 403 (ADR 0004).
- Query parameters use the names of the SPA route where one exists (`docs/specs/browse-and-search.md`).
- `PATCH` is partial: an absent field is unchanged, `null` is rejected.
- No version prefix: client and server ship in the same image. `GET /api/session` returns the server `version`; a client that sees a different version on reconnection reloads the page.

### Serialisation

- JSON keys in camelCase.
- Instants as ISO 8601 UTC strings (`2026-11-30T14:02:00.000Z`); the Birth Date as `YYYY-MM-DD`.
- Every id is a string, `bigint` ids included. Cursors are opaque to the client.

### Responses

ADR 0008 splits outcomes in two:

- **Business outcomes**: any result an honest user can reach through the UI. Always `200`. A route that has business outcomes answers a union:

  ```ts
  type Result<T> = ({ ok: true } & T) | { ok: false; error: ApiError };
  ```

  Each such route lists its business codes below. A route without any answers its resource directly.
- **Protocol errors**: only a buggy or tampered client reaches them. A 4xx or 5xx with `{ "error": ApiError }`.

```ts
type ApiError = {
  code: string;                     // stable, snake_case
  message: string;                  // plain English sentence, ready to show
  fields?: Record<string, string>;  // field name -> message, from the shared validation module
};
```

Every success is `200` with a JSON body: no `201`, no `204`. A mutation returns the updated resource so the client updates its cache without refetching.

### Protocol errors

| Status | `code` | When |
|---|---|---|
| 400 | `invalid_request` | Body or query fails a rule of the shared validation module, with `fields`; unknown parameters are ignored |
| 401 | `unauthenticated` | Authenticated route without a valid session |
| 403 | `forbidden` | `Origin` check failed, or acting on a resource the user does not own |
| 403 | `profile_incomplete` | Route of the `complete` level called without a Complete Profile |
| 403 | `no_profile_picture` | Crush sent without a Profile Picture (R-VIEW-03); the UI disables the button |
| 404 | `not_found` | Unknown `/api` route, or an id that is not the user's to see (another user's conversation, a missing photo) |
| 413 | `payload_too_large` | JSON body over 16 kB (32 kB on Call routes), upload over 10 MB |
| 415 | `unsupported_media_type` | Wrong `Content-Type` |
| 500 | `internal_error` | Unexpected failure; logged server-side, message generic |

### Business codes shared by several routes

| `code` | Meaning |
|---|---|
| `validation_failed` | A rule only the server can check failed (common password, uniqueness), with `fields` |
| `rate_limited` | Over a limit of `docs/specs/security.md` or of a spec it lists; `Retry-After` header set |
| `unavailable` | The other user is missing, blocked either way (a Fake Report blocks), incompatible or incomplete; never says which. A repeated Block or Fake Report answers `ok` (idempotent) |

### Pagination

Every paged list answers `{ items: T[], next: string | null }`. The server reads `limit + 1` rows; `next` is the value to pass back, `null` at the end.

| List | Parameter | Page size | Order |
|---|---|---|---|
| Suggestions, Search | `offset` | 20 | Suggestion ranking or chosen sort |
| Visitors, Crushes received | `offset` | 20 | most recent first |
| Notifications | `before` (id) | 20 | newest first |
| Messages | `before` (id) | 50 | newest first; the client reverses for display |

The conversation list is not paged.

## Shared shapes

```ts
type Gender = 'man' | 'woman';
type UserRef = { id: string; username: string; profilePictureUrl: string | null };
type Photo = { id: string; url: string; isProfilePicture: boolean };
type Counts = { unreadConversations: number; unreadNotifications: number };
type DistanceBand = 'near' | 'mid' | 'far';  // < 10 km, 10-50 km, >= 50 km (issue 17)

type ProfileCard = UserRef & {
  firstName: string;
  age: number;
  locationLabel: string;
  distanceBand: DistanceBand;
  popularityScore: number;
  commonTagsCount: number;
};

type Relation = {
  crushedByMe: boolean;
  crushedMe: boolean;
  connected: boolean;
  conversationId: string | null;  // set while connected
};

type ProfileDetail = ProfileCard & {
  lastName: string;
  gender: Gender;
  interestedIn: Gender[];
  biography: string;
  tags: string[];
  photos: Photo[];
  distanceKm: number;             // rounded to the kilometre (ADR 0003)
  online: boolean;
  lastSeenAt: string | null;
  relation: Relation;
};

type Me = {
  id: string;
  username: string;
  email: string;
  pendingEmail: string | null;
  hasPassword: boolean;
  firstName: string;
  lastName: string;
  profile: {
    gender: Gender | null;
    interestedIn: Gender[];
    biography: string | null;
    birthDate: string | null;
    tags: string[];
    photos: Photo[];
    location: { label: string; source: 'gps' | 'manual'; updatedAt: string } | null;
    popularityScore: number;
  };
  profileComplete: boolean;
};

type BlockedUser = UserRef & { firstName: string; blockedAt: string; reported: boolean };
```

No shape ever carries another user's email, password hash, Birth Date or raw point (R-VIEW-01, R-PROF-07). Photo URLs are `/api/photos/:id`.

## Routes

Access levels are those of the screen inventory: `public` (no session needed), `auth` (any session), `complete` (Complete Profile).

### Session

| Route | Access | Body / query | Response |
|---|---|---|---|
| `GET /api/session` | public | | `{ version, user: null }` or `{ version, user: UserRef, profileComplete, counts: Counts }` |
| `GET /health` | public | | version, outside `/api` (`docs/specs/hosting-and-release.md`) |

`GET /api/session` always answers 200: it is how the SPA starts and how it checks a session before opening `/ws`.

### Authentication

Behaviour in `docs/specs/authentication.md`.

| Route | Access | Body | Success | Business codes |
|---|---|---|---|---|
| `POST /api/auth/register` | public | `email, username, firstName, lastName, password` | `{ ok: true }` | `validation_failed` (taken username or email, common password), `rate_limited` |
| `POST /api/auth/verify` | public | `token` | `{ ok: true }` | `invalid_token` (unknown, used or expired) |
| `POST /api/auth/verify/resend` | public | `username, password` | `{ ok: true }` | `invalid_credentials`, `already_verified`, `rate_limited` |
| `POST /api/auth/login` | public | `username, password` | `{ ok: true }` + session payload of `GET /api/session` | `invalid_credentials`, `email_not_verified`, `rate_limited` |
| `POST /api/auth/password-reset/request` | public | `email` | `{ ok: true }`, whether or not the email exists | `rate_limited` |
| `POST /api/auth/password-reset` | public | `token, password` | `{ ok: true }` | `invalid_token`, `validation_failed` |
| `POST /api/auth/email-change/confirm` | public | `token` | `{ ok: true }` | `invalid_token`, `validation_failed` (address taken meanwhile) |
| `POST /api/auth/logout` | public | | `{}` | |

### Me

| Route | Access | Body / query | Success | Business codes |
|---|---|---|---|---|
| `GET /api/me` | auth | | `Me` | |
| `PATCH /api/me` | auth | any of `firstName, lastName, gender, interestedIn, biography, birthDate` | `Me` | |
| `PUT /api/me/password` | auth | `currentPassword, newPassword` | `{ ok: true }` | `wrong_password`, `password_required`, `validation_failed`, `rate_limited` |
| `PUT /api/me/email` | auth | `email, currentPassword` | `{ ok: true, me: Me }` | `wrong_password`, `password_required`, `validation_failed` (address taken), `rate_limited` |
| `DELETE /api/me/email/pending` | auth | | `Me` | |
| `DELETE /api/me` | auth | `currentPassword` | `{ ok: true }`, session cookie cleared | `wrong_password`, `password_required`, `rate_limited` |
| `GET /api/me/blocks` | auth | | `BlockedUser[]`, newest first, not paged | |
| `PUT /api/me/tags` | auth | `tags: string[]` (1..10 normalised names; unknown ones are created) | `Me` | |
| `GET /api/tags` | auth | `prefix` | `string[]`, at most 10 existing tags by usage | |
| `POST /api/me/photos` | auth | multipart, one field `photo` | `{ ok: true, me: Me }` | `photo_limit_reached`, `invalid_image` |
| `DELETE /api/me/photos/:id` | auth | | `Me` | |
| `PUT /api/me/profile-picture` | auth | `photoId` | `Me` | |
| `GET /api/locations/search` | auth | `q` | `{ ok: true, candidates: { label, lat, lng }[] }`, at most 5 | `geocoding_unavailable` |
| `PUT /api/me/location` | auth | `source: 'gps' \| 'manual', lat, lng` | `{ ok: true, me: Me }` | `geocoding_unavailable`, `location_unknown` |
| `GET /api/photos/:id` | auth | | the image, `Content-Type` fixed, `X-Content-Type-Options: nosniff`, `Cache-Control: private, max-age=3600`; 404 after a Block or Fake Report either way (`docs/specs/security.md`) | |

- Email change, Account Deletion and the blocked users list follow `docs/specs/account-lifecycle.md`. `password_required` answers a user without a password (OAuth bonus).
- `PUT /api/me/password` keeps the current session and deletes the others (`docs/specs/authentication.md`).
- Location: the device position (R-PROF-07) and a manual candidate (R-PROF-08) both arrive as coordinates; the server reverse-geocodes them (Nominatim zoom 14, cached) and stores its own label ("<neighbourhood>, <city>": the first of `suburb`, `neighbourhood`, `quarter`, `city_district`, then the first of `city`, `town`, `village`, `municipality`; the city alone without a neighbourhood; `location_unknown` without a city), never one sent by the client. Manual search runs on submit, never per keystroke (Nominatim usage policy, `docs/research/geolocation.md`).
- Photos: upload pipeline of `docs/specs/security.md`; `invalid_image` covers any file the decoder rejects. Deleting the Profile Picture promotes the oldest photo (`docs/specs/database-schema.md`).

### Browse

`GET /api/suggestions` and `GET /api/search`, access `complete`, parameters and rules in `docs/specs/browse-and-search.md`. Both answer `{ items: ProfileCard[], next }`. `GET /api/search` without any criterion is a 400: the SPA never sends it.

### Profiles

| Route | Access | Body | Success | Business codes |
|---|---|---|---|---|
| `GET /api/profiles/:id` | complete | | `{ ok: true, profile: ProfileDetail }` | `unavailable` |
| `POST /api/profiles/:id/visits` | complete | | `{ ok: true }` | `unavailable` |
| `PUT /api/profiles/:id/crush` | complete | | `{ ok: true, relation: Relation }` | `unavailable` |
| `DELETE /api/profiles/:id/crush` | complete | | `{ ok: true, relation: Relation }` | `unavailable` |
| `PUT /api/profiles/:id/block` | complete | | `{ ok: true }` | `unavailable` |
| `PUT /api/profiles/:id/fake-report` | complete | | `{ ok: true }` | `unavailable` |

- `GET` is a pure read, refetched for presence (`docs/specs/chat-and-notifications.md`). The Profile view screen posts the Visit once when it opens (R-VIEW-02); the `visits` upsert and the unread-collapse index make a repeat harmless.
- The user's own id answers `unavailable`; the SPA links to `/me` instead.
- Relation routes are idempotent: repeating one changes nothing and creates no second notification.
- `DELETE /api/profiles/:id/block` (Unblock) is reached from Settings, so its access level is `auth`, not `complete`; it answers `{ ok: true }` even when no block exists (`docs/specs/account-lifecycle.md`).

### Activity

| Route | Access | Query | Success |
|---|---|---|---|
| `GET /api/activity/visitors` | complete | `offset` | `{ items: (ProfileCard & { visitedAt })[], next }` (R-PROF-04) |
| `GET /api/activity/crushes` | complete | `offset` | `{ items: (ProfileCard & { crushedAt })[], next }` (R-PROF-05) |

Blocked and fake-reported users, in either direction, are left out.

### Chat

| Route | Access | Body / query | Success | Business codes |
|---|---|---|---|---|
| `GET /api/conversations` | complete | | `ConversationSummary[]`, visible conversations by last message | |
| `GET /api/conversations/:id` | complete | | `{ id, other: UserRef & { online, lastSeenAt }, open: boolean }` | |
| `GET /api/conversations/:id/messages` | complete | `before` | `{ ok: true, items: Message[], next }` | `conversation_closed` |
| `POST /api/conversations/:id/messages` | complete | `body` | `{ ok: true, message: Message }` | `conversation_closed`, `rate_limited` |
| `POST /api/conversations/:id/read` | complete | | `Counts` | |

```ts
type ConversationSummary = {
  id: string;
  other: UserRef & { online: boolean; lastSeenAt: string | null };
  lastMessage: { body: string; sentByMe: boolean; createdAt: string } | null;
  unread: boolean;
};
type Message = { id: string; conversationId: string; senderId: string; body: string; createdAt: string };
```

- A conversation id that is not one of the user's is a 404. One of theirs that is closed answers `open: false`; its messages stay hidden (`conversation_closed`) until the pair connects again.
- `conversation_closed` on send covers a Connection broken while the user was typing (R-VIEW-05).
- Messages carry no read state: there is no read receipt.

### Notifications and counts

| Route | Access | Body / query | Success |
|---|---|---|---|
| `GET /api/notifications` | complete | `before` | `{ items: Notification[], next }` |
| `POST /api/notifications/read` | complete | `upToId` | `Counts` |
| `GET /api/counts` | complete | | `Counts`, refetched on every `/ws` (re)connection |

```ts
type Notification = {
  id: string;
  type: NotificationType;
  actor: UserRef;
  conversationId: string | null;
  createdAt: string;
  read: boolean;
};
```

`NotificationType` is the open union of `docs/specs/chat-and-notifications.md`.

`conversationId` is the Conversation of the recipient and the actor for the types whose row links to it: the Meetup types of `docs/specs/meetups.md` and `call_missed` of `docs/specs/calls.md`. It is `null` for every other type, whose row links to the actor's profile. If the Connection has broken since, the link opens the closed Conversation (`open: false`).

## WebSocket `/ws`

- Opened only after `GET /api/session` returned a user, so the upgrade is never refused in normal use. The upgrade checks the cookie and `Origin` (ADR 0004).
- Server to client only (ADR 0005). Each frame is JSON `{ "type": ..., "data": ... }`:

| `type` | `data` |
|---|---|
| `message` | `Message` |
| `notification` | `Notification` |
| `counts` | `Counts` |
| `conversation-closed` | `{ conversationId }` |

- Close code `4001` means the session ended (logout, password change or reset, expiry). Close code `4002` means a newer socket of the same user replaced this one: the client does not reconnect until the tab regains focus. The client does not reconnect: it calls `GET /api/session` and goes to Log in.
- Other closes: the client reconnects with the backoff of the chat spec, checking `GET /api/session` first.
- A forming Connection needs no event: the user who crushed back reads `connected: true` from the `PUT` response, the other gets the `connection` notification; both invalidate the conversation list.

## Amended specs

Issue 28 aligned three earlier specs with this contract: `rate_limited` and login outcomes in `docs/specs/authentication.md`, `conversation_closed` in `docs/specs/chat-and-notifications.md`, and "Load more" driven by `next` in `docs/specs/browse-and-search.md`.
