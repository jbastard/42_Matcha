# Local development

How a developer runs Matcha on their machine and how environment variables are laid out and kept out of Git (R-GEN-11, R-GEN-12). The monorepo layout and the Vite proxy follow ADR 0002; the database image and migration runner follow ADR 0003; Mailpit follows issue 7. Production hosting is in `docs/specs/hosting-and-release.md`. Decided in issue 31.

## Topology

- **Docker Compose runs the infrastructure only**: `db` (`postgis/postgis:18-3.7`, the production image) and `mailpit` (`axllent/mailpit`), plus `turn` (coturn) once the calls bonus is built (`docs/specs/calls.md`). Defined in `compose.yaml` at the repository root, so `docker compose up` works with no flag. The production file stays `deploy/compose.yml`, embedded in the image.
- **Node runs on the host**: Express and Vite, with the Vite proxy forwarding `/api` and `/ws` to Express (ADR 0002).
- **No HTTPS in development**: `localhost` is a secure context, so the browser Geolocation API works over HTTP (R-PROF-07). Small screens are checked with browser device emulation (R-GEN-10); a real phone is checked against production.
- **Nominatim is the real service**, through the `geocode_cache` table (ADR 0003), with the contact address from `NOMINATIM_EMAIL` in the User-Agent. The seed never calls it: it stores the city name of each cluster centre.

## Ports

Every host port is a variable in `.env`; the defaults avoid the usual collisions with a local Postgres or mail catcher.

| Service | Variable | Default |
|---|---|---|
| Express | `PORT` | 3000 |
| Vite | `VITE_PORT` | 5173 |
| Postgres | `DB_PORT` | 5433 |
| Mailpit SMTP | `SMTP_PORT` | 1026 |
| Mailpit web UI | `MAILPIT_UI_PORT` | 8025 |

## Node version and hot reload

- Node 26, the active LTS: `.nvmrc` holds `26`, the root `package.json` sets `engines.node` to `>=26 <27`, and the production image uses the same major version.
- The server runs TypeScript directly with Node's native type stripping and reloads with `node --watch`; no `tsx` or `ts-node`. The server and `shared/` tsconfigs set `erasableSyntaxOnly` (no `enum`, no parameter properties) and imports carry their `.ts` extension.
- The client reloads through Vite's HMR.

## Environment files

- **One `.env` at the repository root**, read by Compose (variable substitution in `compose.yaml`) and by the server through `node --env-file=.env`; no `dotenv`. The client has no `VITE_*` variables: it is same-origin with the API.
- **Same names in every environment.** The production `.env` on the VPS (`/opt/matcha/.env`) uses the same names, plus `IMAGE_TAG`, `APP_UID` and `APP_GID` written by `deploy.sh`.
- **`server/src/config.ts`**, hand-written, reads and validates every variable at startup and exits with the list of missing or invalid ones. The rest of the server reads configuration only from this module, never from `process.env`.
- **`.env.example` is committed with no secret**: every name, a one-line comment each, non-secret values filled (hosts, ports, `MAIL_FROM`), secrets left empty. `docs/specs/hosting-and-release.md` reads "no secret" where it said "names only".
- **`npm run env:init`** copies `.env.example` to `.env` and fills the development secrets with random values (`POSTGRES_PASSWORD`, and the matching `DATABASE_URL` and `DATABASE_URL_TEST`; `SEED_DEMO_PASSWORD`). It never overwrites an existing `.env`. Written in Node with no dependency.
- **`.gitignore`** lists `.env` and `data/`; `.env.example` stays tracked.

Initial variables, each spec adding its own (the rate-limit thresholds of `docs/specs/authentication.md` among them):

| Variable | Secret | Purpose |
|---|---|---|
| `NODE_ENV` | no | `development`, `test` or `production` |
| `PORT`, `VITE_PORT` | no | Express and Vite ports |
| `PUBLIC_URL` | no | origin used in email links and the WebSocket Origin check |
| `POSTGRES_USER`, `POSTGRES_PASSWORD`, `POSTGRES_DB` | password | read by the `db` container |
| `DB_PORT` | no | host port of `db` |
| `DATABASE_URL`, `DATABASE_URL_TEST` | yes | server connection strings |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_SECURE`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` | user and pass | Nodemailer transport (issue 7) |
| `MAILPIT_UI_PORT` | no | host port of the Mailpit UI |
| `NOMINATIM_EMAIL` | no | contact in the Nominatim User-Agent |
| `NOMINATIM_URL` | no | Nominatim base URL, default the public instance; switchable without a release (usage policy) and pointed at a stub in tests |
| `UPLOADS_DIR` | no | re-encoded photos, `data/uploads` in development |
| `SEED_DEMO_PASSWORD` | yes | password of the two Demo Accounts (`docs/specs/seed.md`) |
| `MONITOR_HEARTBEAT_URL`, `BACKUP_HEARTBEAT_URL` | yes | Better Stack heartbeats, production only (`docs/specs/monitoring.md`) |
| `OAUTH_42_CLIENT_ID`, `OAUTH_42_CLIENT_SECRET`, `OAUTH_GITHUB_CLIENT_ID`, `OAUTH_GITHUB_CLIENT_SECRET` | yes | OAuth bonus; empty disables the provider (`docs/specs/oauth.md`) |
| `OAUTH_42_BASE_URL`, `OAUTH_GITHUB_BASE_URL`, `OAUTH_GITHUB_API_URL` | no | provider origins, overridden by tests |
| `TURN_SECRET` | yes | coturn shared secret for Call credentials, generated by `env:init` (`docs/specs/calls.md`) |
| `TURN_URLS` | no | comma-separated `turn:` URLs returned to the client |

## Local data

- Postgres uses a named Docker volume, which avoids ownership clashes between the container's postgres user and the developer.
- Uploads go to `data/uploads/`, a bind mount ignored by Git, matching the VPS layout.
- A Compose init script creates a second database, `matcha_test`, in the same container; tests reach it through `DATABASE_URL_TEST`. The test strategy is in `docs/specs/testing.md`.

## Commands

All from the repository root:

- **`npm run dev`**: `docker compose up -d --wait`, then `db:migrate`, then the server and Vite in parallel through `concurrently` (prefixed logs, both stopped together). It never seeds.
- **`npm run db:migrate`**: the forward-only runner of ADR 0003.
- **`npm run db:seed`**: loads the seed data set; refuses to run when any user exists, so it is never applied on top of data. Seeded users are verified directly in the database, so no email is sent. The same command seeds production (human step 9 of the hosting spec).
- **`npm run db:reset`**: drops and recreates the database, migrates, then seeds; refuses to run when `NODE_ENV=production`.
- **`npm run env:init`**: see Environment files.

Mailpit's UI is at `http://localhost:8025`; integration tests read verification and reset links through its REST API (issue 7).

## First run

1. `nvm use`
2. `npm install`
3. `npm run env:init`
4. `npm run dev`
5. `npm run db:seed`
