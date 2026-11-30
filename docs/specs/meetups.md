# Meetups

Planning real-life meetings between connected users, second bonus of `docs/specs/bonus-overview.md` (R-BONUS-01). Built only after the mandatory part and the interactive map are complete and tested end to end. Conversations, notifications and WebSocket events follow `docs/specs/chat-and-notifications.md`; vocabulary follows `GLOSSARY.md`. Decided in issue 36.

## Rules

- A Meetup involves exactly two users: the proposer and the invitee. Only connected users can propose one, and the proposal is checked against the Connection in the same transaction as the insert.
- A Meetup has a start time, a place and an optional note. No end time or duration.
- A Meetup is never edited. To change it, cancel or decline it and propose again. There is no counter-proposal.
- At most one open Meetup per pair, in either direction. A Meetup is open while it is `proposed` or `accepted` and its start time is in the future.
- Meetups have no effect on the Popularity Score.

## Lifecycle

Stored status: `proposed`, `accepted`, `declined`, `cancelled`. Two more are derived from the clock at read time, with no scheduled job:

- `expired`: `proposed` and the start time has passed.
- `past`: `accepted` and the start time has passed.

| Action | Who | Allowed when | Result |
|---|---|---|---|
| Propose | either connected user | no open Meetup for the pair | `proposed` |
| Accept | invitee | `proposed`, before the start time | `accepted` |
| Decline | invitee | `proposed`, before the start time | `declined` |
| Cancel | proposer | `proposed`, before the start time | `cancelled` |
| Cancel | either | `accepted`, before the start time | `cancelled` |
| Connection breaks | system | open | `cancelled`, by the Connection |

- An uncrush, block or fake report that breaks the Connection cancels the pair's open Meetup in the same transaction.
- Any other action on a Meetup that is not in the required state, or whose start time has passed, answers `meetup_closed`.

## Visibility

- Like the Conversation, a pair's Meetups are visible to both only while they are connected. When the Connection breaks they leave every list; they are kept in the database and reappear with their history if the pair connects again.
- The place point is shown exactly to both participants: it is a public venue, not a Location, and R-PROF-07 does not apply to it.

## Validation

All checks run in the shared validation module, in the client before sending and always again on the server (R-SEC-05, ADR 0001).

- **Start time**: ISO 8601 with offset, at least 1 hour and at most 90 days after the proposal. Stored as `timestamptz`, displayed in the browser's time zone.
- **Place**: `lat` and `lng` of a candidate from the place search. The server reverse-geocodes the point at Nominatim zoom 18 (building or venue) and stores its own label, never one sent by the client. If Nominatim fails, the proposal answers `geocoding_unavailable`.
- **Note**: optional plain text, 0 to 500 characters after trim, always rendered as text (R-SEC-02).
- **Rate limit**: 10 proposals per hour per user, with `express-rate-limit` as elsewhere.

## Place search

- `GET /api/locations/search` is reused, with the same rules: on submit, never per keystroke, cached in `geocode_cache`.
- The optional query parameter `near=me` adds a Nominatim `viewbox` of 0.5 degree around the user's stored Location, not bounded, so nearby venues rank first. Manual Location search does not send it.
- Reverse geocoding at zoom 18 is cached in `geocode_cache` with the zoom in its key, so it never collides with the zoom 14 entries of Locations.

## Notifications

Four new types, all following the creation rule of `docs/specs/chat-and-notifications.md`:

| Type | Recipient | Trigger |
|---|---|---|
| `meetup_proposed` | the invitee | a proposal |
| `meetup_accepted` | the proposer | an accept |
| `meetup_declined` | the proposer | a decline |
| `meetup_cancelled` | the other participant | a cancel by a participant |

- A cancel caused by a broken Connection notifies no one: the break has its own notification, or is silent for a block or fake report.
- A Meetup notification row links to the Conversation of the pair, where the Meetup card is.
- No reminder before the start time, no email.

## WebSocket

- New event `meetup`, payload the full `Meetup` as seen by its recipient, pushed to every socket of both participants after any change of status, including a cancel by the Connection.
- On a `meetup` event the client updates the Conversation card and the Meetups tab of Activity. On reconnection it invalidates its Meetup queries with the chat and notification ones.
- No new badge: a received proposal is counted by the notification badge.

## Screens

| Screen | Route | Access | States |
|---|---|---|---|
| Conversation | `/chat/:id` | complete | adds: "Propose a Meetup" button in the header, Meetup card (proposed by me, proposed to me, accepted), no open Meetup |
| Profile view | `/profiles/:id` | complete | connected state adds: "Propose a Meetup", or "See Meetup" linking to the Conversation when one is open |
| Activity | `/activity` | complete | adds a third tab Meetups: Upcoming and Past lists, empty, loading |

- **Proposal dialog**, opened from Conversation and Profile view: native `datetime-local` input, place search with candidates and a small Leaflet map of the chosen candidate, note, Send. Field errors and `meetup_already_open`, `not_connected`, `geocoding_unavailable`, `rate_limited` shown in the dialog.
- **Meetup card**, pinned above the messages of the Conversation, outside the message list: the open Meetup with start time, place label, a small Leaflet map with a link to OpenStreetMap, the note, and its actions (Accept and Decline for the invitee, Cancel for whoever may cancel). Cancel asks for confirmation. Closed Meetups are not shown in the Conversation.
- **Meetups tab**: Upcoming lists open Meetups by start time ascending, received proposals first; Past lists every closed one (`past`, `declined`, `cancelled` by whom or by the Connection, `expired`) by start time descending. Each row shows the other user's Profile Picture and username, the start time, the place label and the status, and links to the Conversation.
- No new header link and no new tab bar entry.

## API

Access `complete` for all. The routes extend `ApiRoutes` in a `meetups` module of `shared/src/api/`.

| Route | Body / query | Success | Business codes |
|---|---|---|---|
| `POST /api/meetups` | `inviteeId, startsAt, lat, lng, note?` | `{ ok: true, meetup: Meetup }` | `not_connected`, `meetup_already_open`, `validation_failed`, `geocoding_unavailable`, `rate_limited` |
| `POST /api/meetups/:id/accept` | | `{ ok: true, meetup: Meetup }` | `meetup_closed` |
| `POST /api/meetups/:id/decline` | | `{ ok: true, meetup: Meetup }` | `meetup_closed` |
| `POST /api/meetups/:id/cancel` | | `{ ok: true, meetup: Meetup }` | `meetup_closed` |
| `GET /api/meetups` | `scope: 'upcoming' \| 'past', offset` | `{ items: Meetup[], next }`, pages of 20 | |
| `GET /api/conversations/:id/meetup` | | `{ meetup: Meetup \| null }`, the open Meetup of the pair | |

```ts
type MeetupStatus = 'proposed' | 'accepted' | 'declined' | 'cancelled' | 'expired' | 'past';

type Meetup = {
  id: string;
  role: 'proposer' | 'invitee';           // the viewer's role
  other: UserRef;                          // Profile Picture, username, id
  conversationId: string;
  startsAt: string;                        // ISO 8601
  place: { label: string; lat: number; lng: number };
  note: string | null;
  status: MeetupStatus;
  cancelledBy: 'me' | 'other' | 'connection' | null;
  createdAt: string;
};
```

- A Meetup id unknown to the viewer, or of a pair that is not connected, answers 404 (ADR 0008: only a buggy client reaches it).
- `GET /api/meetups` returns only Meetups of currently connected pairs.

## Schema

Migration `meetups` after the chat and notifications slice (`docs/specs/database-schema.md`).

### `meetups`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, `uuidv7()` |
| `proposer_id` | `uuid` | not null, FK `users` `ON DELETE CASCADE` |
| `invitee_id` | `uuid` | not null, FK `users` `ON DELETE CASCADE`; `CHECK (proposer_id <> invitee_id)` |
| `starts_at` | `timestamptz` | not null |
| `place_label` | `text` | not null, from the server's reverse geocoding |
| `place` | `geography(Point,4326)` | not null |
| `note` | `text` | nullable, 1..500 characters when set |
| `status` | `text` | not null, `CHECK (status in ('proposed', 'accepted', 'declined', 'cancelled'))` |
| `cancelled_by` | `uuid` | nullable, FK `users` `ON DELETE CASCADE`; null on a cancelled Meetup means the Connection broke |
| `created_at` | `timestamptz` | not null |
| `updated_at` | `timestamptz` | not null |

- Indexes on `(proposer_id, starts_at)` and `(invitee_id, starts_at)`.
- The one-open-Meetup rule depends on the clock, so no index enforces it. `POST /api/meetups` takes `pg_advisory_xact_lock` on the ordered pair, then checks the Connection and the absence of an open Meetup, then inserts, in one transaction.
- Account Deletion removes the user's Meetups by cascade.

## Seed

Added to `docs/specs/seed.md` when this bonus is built, with no network access:

- For each Demo Account, three seeded Compatible profiles near the campus become Connections (crushes both ways, timestamps from the `clock` module), each with one Meetup: a proposal received by the Demo Account starting in 2 days, an accepted Meetup starting in 5 days, and a `past` one 10 days ago.
- Places come from a fixed committed list of venues near 42 Le Havre, with label and point.
- The Popularity Score recompute runs after these inserts, as in the rest of the seed.

## Tests

Integration tests (`docs/specs/testing.md`) cover: proposal only between connected users; start time bounds; server-side place label; one open Meetup per pair under two concurrent proposals; each action's allowed states and `meetup_closed` after the start time; derived `expired` and `past`; cancel by the Connection on uncrush, block and fake report, with no `meetup_cancelled` notification; the four notification types and the creation rule; visibility only while connected and reappearance after reconnection; 404 for a non-participant; cascade on Account Deletion. One E2E test proposes a Meetup from a Conversation, accepts it as the other user in a second browser context, and sees the card update in the first without reload.
