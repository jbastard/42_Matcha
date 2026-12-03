# Database schema

Target schema of the mandatory part, its bonus hooks and the migration plan. Engine, id policy, query style and migration runner follow ADR 0003; vocabulary follows `GLOSSARY.md`. Decided in issue 27.

## Conventions

- Keys: `uuid default uuidv7()` for entities in URLs (users, photos, conversations); `bigint generated always as identity` for internal rows (ADR 0003).
- Every timestamp is `timestamptz`; `created_at` defaults to `now()`.
- Every foreign key to `users` is `on delete cascade`: Account Deletion is one `DELETE` of the `users` row (`docs/specs/account-lifecycle.md`). Photo files are deleted by the application.
- Simple invariants are mirrored as `CHECK` constraints for defence in depth. The hand-rolled server validation stays the source of error messages (R-SEC-05).
- Derived state that queries filter or sort on (`is_complete`, `popularity_score`) is a stored column, recomputed by one repository function in the same transaction as every write that affects it. No triggers.
- No enum types. Closed sets use `text` with a `CHECK`; open sets (notification types) use plain `text` typed in `shared/`.

## Accounts

### `users`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, default `uuidv7()` |
| `username` | `text` | not null, unique, `CHECK (username ~ '^[a-z0-9_]{3,20}$')` |
| `email` | `text` | not null, unique index on `lower(email)` |
| `pending_email` | `text` | nullable; an email change awaiting confirmation, not unique |
| `first_name` | `text` | not null, length 1..50 |
| `last_name` | `text` | not null, length 1..50 |
| `password_hash` | `text` | nullable: OAuth users have none (bonus hook) |
| `verified_at` | `timestamptz` | nullable; null means not verified |
| `last_seen_at` | `timestamptz` | nullable |
| `created_at` | `timestamptz` | not null |

### `sessions`

ADR 0004 and `docs/specs/authentication.md`.

| Column | Type | Constraints |
|---|---|---|
| `token_hash` | `bytea` | PK, SHA-256 of the cookie token |
| `user_id` | `uuid` | not null, FK `users` |
| `created_at` | `timestamptz` | not null |
| `last_used_at` | `timestamptz` | not null; idle expiry is 7 days after it |
| `expires_at` | `timestamptz` | not null; absolute expiry, 30 days after login |

### `one_time_tokens`

| Column | Type | Constraints |
|---|---|---|
| `token_hash` | `bytea` | PK, SHA-256 |
| `user_id` | `uuid` | not null, FK `users` |
| `purpose` | `text` | not null, `CHECK (purpose in ('email_verification', 'password_reset', 'email_change'))` |
| `expires_at` | `timestamptz` | not null |

## Profiles

### `profiles`

One row per user, created empty in the registration transaction. Columns stay null until the user fills them.

| Column | Type | Constraints |
|---|---|---|
| `user_id` | `uuid` | PK, FK `users` |
| `gender` | `text` | `CHECK (gender in ('man', 'woman'))` |
| `seeks_men` | `boolean` | not null, default `true` |
| `seeks_women` | `boolean` | not null, default `true`; `CHECK (seeks_men or seeks_women)` |
| `biography` | `text` | length 1..500 |
| `birth_date` | `date` | age >= 18 checked when written |
| `location` | `geography(Point,4326)` | stored as received, never exposed (ADR 0003) |
| `location_label` | `text` | neighbourhood label |
| `location_source` | `text` | `CHECK (location_source in ('gps', 'manual'))` |
| `location_updated_at` | `timestamptz` | |
| `popularity_score` | `smallint` | not null, default 0, `CHECK (popularity_score between 0 and 100)` |
| `is_complete` | `boolean` | not null, default `false` |

- **Compatible** in SQL: `viewer.gender = 'man'` matches `candidate.seeks_men`, `'woman'` matches `seeks_women`, both ways.
- `is_complete` is recomputed by `recomputeCompleteness(user)` after any write to profile fields, photos, tags or location: every field set, 1..10 tags, at least one photo with one Profile Picture, a location.
- `popularity_score` is recomputed by `recompute(user)` from current state (issue 16): each distinct other user counts once, an active Crush received +5, a Connection +5 more, a Visitor +1, a Fake Report received -10; blocks and messages are not signals. `raw = max(0, sum)`, `score = round(100 * raw / (raw + 50))`. No time window and no decay: the score changes only through writes, which recompute it in their transaction (Crush, Uncrush, Connection, first Visit by a visitor, Fake Report, Account Deletion of a user who acted). A global recompute script runs after seeding and doubles as a consistency check.

### `photos`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, default `uuidv7()`; also the file name |
| `user_id` | `uuid` | not null, FK `users` |
| `is_profile_picture` | `boolean` | not null, default `false`; unique partial index `(user_id) WHERE is_profile_picture` |
| `created_at` | `timestamptz` | not null |

The 5-photo cap and promoting the oldest photo when the Profile Picture is deleted happen in the repository, in a transaction that locks the user's `profiles` row.

### `tags` and `profile_tags`

| `tags` column | Type | Constraints |
|---|---|---|
| `id` | `bigint` | PK, identity |
| `name` | `text` | not null, unique, `CHECK (name ~ '^[a-z0-9-]{2,30}$')` |

| `profile_tags` column | Type | Constraints |
|---|---|---|
| `user_id` | `uuid` | FK `users`, PK with `tag_id` |
| `tag_id` | `bigint` | FK `tags` |

Orphan tags are kept. The 10-tag cap is enforced in the repository.

## Relations

All pair tables use the pair as primary key and `CHECK` that the two users differ.

| Table | Columns | Meaning |
|---|---|---|
| `crushes` | `sender_id`, `recipient_id`, `created_at` | an active Crush. A Connection is not stored: it is two crushes in opposite directions |
| `uncrushes` | `withdrawer_id`, `target_id`, `created_at` | notification suppression after an Uncrush; deleted when the withdrawer crushes the target again |
| `blocks` | `blocker_id`, `blocked_id`, `created_at` | a Block; every invisibility rule checks this table only |
| `fake_reports` | `reporter_id`, `target_id`, `created_at` | a Fake Report; inserting one also inserts the matching `blocks` row. Unblocking deletes the block and keeps the report, which still counts toward popularity |
| `visits` | `visitor_id`, `visited_id`, `first_visited_at`, `last_visited_at` | one row per pair, upserted on each Visit |

## Chat and notifications

### `conversations`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, default `uuidv7()` |
| `user_low` | `uuid` | not null, FK `users` |
| `user_high` | `uuid` | not null, FK `users`; `CHECK (user_low < user_high)`, unique `(user_low, user_high)` |
| `created_at` | `timestamptz` | not null |

Created at the pair's first Connection, never deleted; visibility follows the Connection (`docs/specs/chat-and-notifications.md`).

### `messages`

| Column | Type | Constraints |
|---|---|---|
| `id` | `bigint` | PK, identity; pagination cursor |
| `conversation_id` | `uuid` | not null, FK `conversations` |
| `sender_id` | `uuid` | not null, FK `users` |
| `body` | `text` | not null, length 1..1000 |
| `created_at` | `timestamptz` | not null |
| `read_at` | `timestamptz` | nullable; set for the recipient, who is the other member of the conversation |

### `notifications`

| Column | Type | Constraints |
|---|---|---|
| `id` | `bigint` | PK, identity |
| `recipient_id` | `uuid` | not null, FK `users` |
| `actor_id` | `uuid` | not null, FK `users` |
| `type` | `text` | not null, no `CHECK`: open list typed in `shared/` (bonus hook) |
| `created_at` | `timestamptz` | not null |
| `read_at` | `timestamptz` | nullable |

Unique partial index `(recipient_id, actor_id, type) WHERE read_at IS NULL`: inserts use `ON CONFLICT DO NOTHING`, so the database enforces rule 4 of the creation rule (no second unread notification of a type from the same actor), even under concurrent requests.

## Geocoding

### `geocode_cache`

| Column | Type | Constraints |
|---|---|---|
| `kind` | `text` | `CHECK (kind in ('reverse', 'search'))`, PK with `query` |
| `query` | `text` | normalised query, or coordinates rounded to 3 decimals for `reverse` |
| `response` | `jsonb` | not null |
| `fetched_at` | `timestamptz` | not null; a row older than 30 days is ignored on read and refreshed |

## Indexes

Beyond primary keys and the unique constraints above:

- `profiles`: GiST on `location`; partial `(user_id) WHERE is_complete`; `popularity_score`; `birth_date`.
- `crushes (recipient_id)`, `blocks (blocked_id)`, `visits (visited_id, last_visited_at desc)`, `profile_tags (tag_id)`.
- `messages (conversation_id, id desc)`; partial `(conversation_id) WHERE read_at IS NULL`.
- `notifications (recipient_id, id desc)`.
- `sessions (user_id)`, `one_time_tokens (user_id, purpose)`.

Nothing more at the scale of 500 profiles (R-GEN-06).

## Migrations

Migrations follow the build, each slice adding its own tables (ADR 0003 runner, forward only):

1. `0001_accounts.sql`: `create extension postgis`, `users`, `sessions`, `one_time_tokens`.
2. Then one migration per slice as it is built: profiles, photos and tags with `geocode_cache`; relations; chat and notifications.

Bonuses add their tables in their own migrations (`external_identities` for OAuth, `meetups`). The only bonus hook present from `0001` is the nullable `password_hash`.
