# Seed

The data set that fills the database with at least 500 distinct profiles for the evaluation (R-GEN-06), plus two Demo Accounts for the defense. Sources come from issue 5 (`research/seed-profiles` branch); commands and constraints from `docs/specs/local-development.md` and `docs/specs/testing.md`. Covers the mandatory part only: each bonus spec adds its own seed steps. Decided in issue 33.

## Running it

- `npm run db:seed` on an empty migrated database. It refuses when any user exists, and when `SEED_DEMO_PASSWORD` is unset.
- `npm run db:reset` reseeds in development only.
- On the VPS: a stage of `deploy/wizard.sh` writes `SEED_DEMO_PASSWORD` and runs the seed script with `node` directly in a one-off `app` container, as the `migrate` service does (the container has no `.env` file for `npm run`).
- No network access: no Nominatim, no download. The integration test of `docs/specs/testing.md` runs it against `matcha_test`.

## Determinism and time

- `@faker-js/faker` with `fakerFR`, a fixed `faker.seed()`, and an exact pinned version, so every run produces the same people, tags and relations. Listed in `docs/dependencies.md`: it passes the admissibility test of ADR 0001.
- Every timestamp (`created_at`, Visits, Crushes, Messages, `last_seen_at`) is an offset from the run instant read through the `clock` module, spread over the last 60 days. Seeded users are never Online.

## Seeded users

- **500 users**, all Verified Users with a Complete Profile.
- Username and names from `fakerFR` with the drawn sex; email `<username>@seed.invalid` (reserved TLD, no mail can leave).
- **Password**: one random password generated per run, hashed once with argon2id; every seeded user stores that same hash. The password is never printed or stored, so nobody can log in as a seeded user.
- **Gender**: 50 % man, 50 % woman.
- **Sexual Preference**: 60 % the other gender, 15 % the same gender, 25 % both.
- **Age**: 18 to 60, concentrated on 22-35.
- **Biography**: short English text from faker sentences, within 1..500 characters.

## Photos

- The 200 CC0 AI-generated faker portraits (100 men, 100 women, 256 px) are committed under the server's seed directory (R-GEN-12) and shipped in the image.
- **One photo per seeded profile**, its Profile Picture, matching the profile's gender. Each face is reused about 2.5 times; two profiles sharing a face never sit in the same location cluster.
- Every portrait goes through the photo storage module (sharp re-encode, UUID name, `UPLOADS_DIR`), like an upload.

## Locations

Points come from `faker.location.nearbyGPSCoordinate` around weighted cluster centres; the stored approximate location is the centre's city name (R-PROF-08). The clusters fill the three distance bands of the Suggestion ranking (< 10, 10-50, >= 50 km) as seen from the defense campus, 42 Le Havre.

| Share | Clusters |
|---|---|
| 40 % | Le Havre, most points within 10 km of the campus |
| 15 % | Satellites 10-50 km away: Honfleur, Étretat, Bolbec, Fécamp |
| 45 % | Rouen, Caen, Paris, Lille, Nantes, Lyon, Bordeaux, Marseille |

The campus coordinates are a constant in the seed, checked against the real address when implemented.

## Interest Tags

- A fixed vocabulary of about 40 English tags.
- 3 to 7 tags per profile, drawn with Zipf-like weights so popular tags give frequent Common Tags.

## Relations

A hidden attractiveness value per profile biases who receives Visits and Crushes, so Popularity Scores spread instead of clustering.

- **Crushes**: 0 to 15 per profile, towards Compatible profiles, biased towards nearby ones and high attractiveness.
- **Visits**: about twice the Crushes; every Crush implies a Visit of its recipient.
- **Connections**: emerge from reciprocal Crushes.
- **Messages**: 30 % of Connections have a Conversation of 2 to 20 messages, drawn from a fixed list of generic English lines; all are read except, sometimes, the last ones.
- **Blocks**: about 1 % of pairs. No Fake Reports, no Uncrushes.
- **Notifications**: none. Visits and Crushes received (R-PROF-04, R-PROF-05) are read from their own tables.

## Demo Accounts

- Two users with fixed usernames, Verified, with a Complete Profile and placed within 3 km of the campus.
- Mutually Compatible and with no relation between them, so the evaluator shows Crush, Connection and chat live.
- Each already has a few Visits and Crushes from seeded profiles, so R-PROF-04 and R-PROF-05 have something to show.
- Their password is `SEED_DEMO_PASSWORD` from `.env`; `.env.example` lists the key with an empty value (R-GEN-11).
- One Profile Picture each, like seeded users; the evaluator uploads more live.

## Writing

- One transaction: bulk `INSERT`s in SQL, then the domain's recompute functions for every seeded user (`recomputeCompleteness`, then the global Popularity Score recompute), so no rule is duplicated in the seed.
- The run ends by printing counts (users, Complete Profiles, Crushes, Connections, Messages) and the Demo Account usernames, never a password.
