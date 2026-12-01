# Testing

What is tested at which level, what the `main` CI workflow runs, and how zero server-side warnings is enforced (R-GEN-01). The client-side zero-warning mechanisms are in `docs/specs/ui-stack.md`; the design-system gates in `docs/specs/design-system-brief.md`; the `matcha_test` database and Mailpit in `docs/specs/local-development.md`; the release flow in `docs/specs/hosting-and-release.md`. Decided in issue 32.

## Runner and layout

- `server/` and `shared/` use `node:test` and `node:assert`, run by Node 26 with native type stripping: no test dependency.
- No unit tests of React components: the UI is covered by Playwright. Pure client logic (query-string Criteria, validation rules) lives in `shared/` and is tested there.
- Tests sit next to the module they test: `foo.test.ts` for unit tests, `foo.int.test.ts` for integration tests. Shared helpers live in `server/test/`. End-to-end tests live in `e2e/` at the repository root.
- No coverage threshold.

## Levels

| Level | Scope | Runs against |
|---|---|---|
| Unit | Pure logic only: popularity formula, password policy, validators, Criteria parsing | nothing external |
| Integration | The real Express app on an ephemeral port, called with `fetch`; `/ws` through a `ws` client. At least one test per route of `docs/specs/api-contract.md`. The database is never mocked | `matcha_test` (PostGIS) and Mailpit |
| End-to-end | Critical journeys and the console smoke test, on the production build | the real server, `matcha_test`, Mailpit |

Integration carries most of the effort.

## Integration tests

- Migrations run once at the start of the run. Before each test, every table is emptied with `TRUNCATE ... CASCADE`. Test files run serially (`--test-concurrency=1`). Wrapping tests in a rolled-back transaction is ruled out: application code opens its own transactions.
- Tests build their data with small factories in `server/test/` (`createUser`, `completeProfile`, ...), never with the seed.
- One integration test runs the seed against `matcha_test` and asserts at least 500 Complete Profiles (R-GEN-06).
- Every test uses unique email addresses. A helper reads verification and reset links (R-AUTH-03, R-AUTH-05) through Mailpit's search API by recipient, polling briefly. Mailpit is never purged globally.
- The server reads the time through a `clock` module (`now()`) that tests can set. Where time decides a business rule (link expiry, sessions, last seen), SQL receives that instant as a parameter instead of calling `now()`.

## End-to-end journeys

Playwright, on Firefox and Chromium (R-GEN-08), at 375 and 1280px:

1. Sign up, verify the email through Mailpit, log in, complete Onboarding up to a Complete Profile.
2. Password reset.
3. Browse, then Search with filters and sorting.
4. Crush, then Connection, then real-time chat between two browser contexts, with notifications and badges.
5. Visit.
6. Block and Fake Report: mutual invisibility.
7. Log out.

The console smoke test of `docs/specs/ui-stack.md` and the axe check run in the same suite. Temporary exception: the `/_design` showcase runs on Chromium only until Playwright 1.66 is stable, because of an intermittent Firefox crash under axe (issue #56, `docs/specs/design-system-brief.md`). The application journeys still run on both browsers. The security tests of `docs/specs/security.md` run in the integration and E2E suites. Each bonus adds its own journeys in its spec.

## Zero server-side warnings

Three sources count as server-side warnings under R-GEN-01. Each one fails CI:

1. **Node process warnings** (deprecations, experimental features, a library's runtime deprecation): the test harness listens to `process.on('warning')` and fails the run on the first one.
2. **Application logs**: a small homegrown logger writes JSON lines with a level. A business outcome (wrong password, taken username, ADR 0008) is never logged at `warn` or `error`. During the end-to-end run the server's output is captured and the job fails on any `warn` or `error` line.
3. **`npm ci` output**: the job fails if it prints `npm warn`, including deprecations of transitive dependencies. This weighs on every dependency choice (ADR 0001).

Warnings are never hidden with `--no-warnings` or `--disable-warning`: the cause is fixed.

## CI workflow

One workflow on every push to `main` and every `pull_request`, with three jobs:

| Job | Steps |
|---|---|
| `static` | `npm ci` with the `npm warn` check, `tsc` strict on every workspace, ESLint `--max-warnings 0`, the contrast script, the token lint, unit tests |
| `integration` | `docker compose up -d --wait` with the development `compose.yaml` (the init script creates `matcha_test`), migrations, integration tests |
| `e2e` | production build, the real server, Playwright on Firefox and Chromium with the console, axe and server-log checks, the assertion that `/_design` is absent from the production bundle |

CI uses the same `compose.yaml` as development rather than GitHub Actions service containers: service containers start before checkout and cannot mount the init script. The release workflow reuses this workflow through `workflow_call`.
