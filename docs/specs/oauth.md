# OAuth login

Sign-up and log-in through 42 intra and GitHub, and Linked Accounts in Settings, fourth bonus of `docs/specs/bonus-overview.md` (R-BONUS-01). Built only after the mandatory part, the interactive map, Meetups and the gallery are complete and tested end to end. It extends `docs/specs/authentication.md` (sessions per ADR 0004, business codes per ADR 0008); vocabulary follows `GLOSSARY.md`. Decided in issue 38. Provider facts below were gathered for that issue; the 42 ones come from community code because 42's documentation is behind its login, and are marked unverified.

## Stack

- A hand-written authorization code flow over native `fetch`: no OAuth or OpenID library, nothing that manages users or sessions (R-GEN-02, ADR 0001). No new dependency.
- `state` on every request, and PKCE S256 sent to both providers. GitHub supports S256 since 2025-07-14; whether 42 enforces the verifier is unverified, and sending it costs nothing.
- Scopes: `public` for 42, `user:email` for GitHub. Nothing else.
- Provider access tokens are used once to read the profile, then dropped. They are neither stored nor revoked, so a later sign-in does not ask for consent again.
- 42 endpoints: `https://api.intra.42.fr/oauth/authorize`, `/oauth/token`, `/v2/me`. GitHub: `https://github.com/login/oauth/authorize`, `/login/oauth/access_token` (with `Accept: application/json`), `https://api.github.com/user` and `/user/emails`. Base URLs come from the configuration, so tests point them at a fake provider.

## Rules

- One flow for sign-in and sign-up. The buttons "Continue with 42" and "Continue with GitHub" carry no intent: a Linked Account logs its user in; an unknown provider identity goes to sign-up completion.
- An existing user is never linked automatically, even on a matching email. Linking is done from Settings while logged in.
- At most one Linked Account per provider per user; a provider identity belongs to at most one user.
- Every 42 intra account is accepted, whatever its kind (student, pisciner, alumni, staff). The site is not reserved to 42.
- A provider whose client id or secret is missing from the configuration is disabled: its buttons are not rendered and its routes answer `provider_unavailable`. This is configuration, not a feature flag; CI and tests run without real secrets.

## Flow

### Start

`POST /api/auth/oauth/:provider/start` with `{ intent: "sign-in" | "link" }`, under the `Origin` check of ADR 0004. A cross-site page therefore cannot start a link.

- `sign-in` is public and refused with a 400 when a session exists (only a buggy client sends it); `link` needs a session and records its user.
- The server creates an OAuth Flow row, sets the cookie `__Host-oauth` (opaque 256-bit token, `Secure`, `HttpOnly`, `Path=/`, `SameSite=Lax` so that it comes back on the provider's top-level redirect) and answers `{ ok: true, url }`. The SPA then navigates to `url`.
- Starting a new flow replaces the browser's previous one.

### Callback

One URI per provider, registered with exact matching: `${PUBLIC_URL}/api/auth/oauth/42/callback` and `${PUBLIC_URL}/api/auth/oauth/github/callback`. On GitHub the per-URL wildcard is turned off. Neither provider sends the `iss` parameter, so the distinct URIs are the mix-up defence of RFC 9700 §4.4.2.2.

The callback is a GET imposed by the provider. It aborts, deleting the flow, unless the `__Host-oauth` cookie names a live flow whose provider is the one of this callback URI and whose `state` equals the returned one. It then exchanges the code (with the client secret and the PKCE verifier), reads the profile, drops the token and answers a 303 to an SPA route:

| Situation | Redirect |
|---|---|
| `sign-in`, Linked Account of a verified user | `/`, with a new session (same issuance as password login) |
| `sign-in`, Linked Account of an unverified user | `/login?oauth_error=email_not_verified`; the flow is kept for the resend |
| `sign-in`, unknown identity | `/register/complete`; the flow keeps the provider profile |
| `link`, identity free | `/settings?linked=<provider>` |
| `link`, identity held by another user | `/settings?oauth_error=identity_taken` |
| `link`, current session is not the one of the flow's user | `/login?oauth_error=session_changed` |
| user denied consent at the provider | `/login?oauth_error=cancelled` (or `/settings?...` for `link`) |
| missing, expired or mismatched flow | `/login?oauth_error=expired` (or `/settings?...`) |
| provider error, including `invalid_client` | `/login?oauth_error=provider_unavailable` (or `/settings?...`) |

Pages that read these codes load no third-party resource (RFC 9700 §4.2.4). The codes are read once and removed from the URL with `history.replaceState`.

### Sign-up completion

Screen Complete sign-up at `/register/complete`, public. It shows the four fields of R-AUTH-01 except the password, prefilled from the provider and all editable, validated exactly as registration (R-SEC-05):

- **Username**: the provider login lowercased, `-` replaced by `_`, leading and trailing `_` removed, truncated to 20. 42 logins can contain hyphens, including trailing ones; GitHub logins allow uppercase, hyphens and up to 39 characters. When the result is under 3 characters or taken, the field shows its error as soon as the screen opens. No numeric suffix is ever added.
- **First name, last name**: 42 `first_name` and `last_name`. GitHub's `name` is one nullable string: split at the first space, the head as first name and the rest as last name; both empty when `name` is null.
- **Email**: 42's `email`, which 42 never asserts as verified. On GitHub, the `primary && verified` entry of `/user/emails`, else the primary entry, unverified. `/user`'s `email` is never used.

On submit:

- The registration conflict rules apply unchanged, including the deletion of unverified users older than 7 days holding the username or email. A taken email answers "This email is already used. Log in to that account and link 42 from Settings." (with the provider's name).
- The user is created without a password hash, with its Linked Account, in one transaction.
- When the submitted email equals the one the provider asserted as verified, the user is verified at once and a session opens. Otherwise the user is created unverified, the verification email is sent (R-AUTH-03) and no session opens, as in registration. A 42 sign-up therefore always receives the verification email.
- The flow is deleted.

### Unverified users

A user created through a provider whose email is not verified cannot log in until they verify it, as for password registration. `/login?oauth_error=email_not_verified` shows a "Resend the link" button that calls `POST /api/auth/oauth/verify/resend`, authorised by the kept flow: the provider has just proved the identity, and the user has no password for `POST /api/auth/verify/resend`.

## Lifetimes

| OAuth Flow stage | Lifetime | Ends |
|---|---|---|
| authorizing (start to callback) | 10 min, the life of a GitHub code | at the callback |
| sign-up completion | 30 min after the callback | on successful submit |
| verification resend | 30 min after the callback | on resend |

Expired rows are deleted lazily when a flow is created, with no scheduled job, as for one-time tokens.

## Settings

A "Linked accounts" section of Settings lists 42 and GitHub:

- A linked provider shows the provider login stored at link time (never refreshed) and an "Unlink" button.
- Unlinking is allowed only if the user keeps a way to log in: a password or another Linked Account. Otherwise the button is replaced by "Set a password first", which starts the password reset flow, as for email change and Account Deletion (`docs/specs/account-lifecycle.md`).
- An unlinked provider shows "Link", which starts a flow with intent `link`.
- A disabled provider is not listed.

A password-less user's password section shows "Set a password" in place of password change, through the password reset flow (R-AUTH-05). Password login with a password-less user's username answers the generic `invalid_credentials`.

## API

| Route | Access | Body | Success | Business codes |
|---|---|---|---|---|
| `POST /api/auth/oauth/:provider/start` | public (`sign-in`), auth (`link`) | `intent` | `{ ok: true, url }` | `provider_unavailable`, `rate_limited` |
| `GET /api/auth/oauth/:provider/callback` | provider redirect | query `code, state` or `error` | 303 per the table above | |
| `GET /api/auth/oauth/signup` | `__Host-oauth` cookie | | `{ ok: true, provider, username, firstName, lastName, email }` | `expired` |
| `POST /api/auth/oauth/signup` | `__Host-oauth` cookie | `email, username, firstName, lastName` | `{ ok: true, verified: true }` + session payload of `GET /api/session`, or `{ ok: true, verified: false }` | `validation_failed` (taken username or email, invalid field), `identity_taken`, `expired`, `rate_limited` |
| `POST /api/auth/oauth/verify/resend` | `__Host-oauth` cookie | | `{ ok: true }` | `expired`, `already_verified`, `rate_limited` |
| `DELETE /api/me/linked-accounts/:provider` | auth | | `Me` | `last_login_method` |

- `:provider` is `42` or `github`; any other value is a 404.
- `Me` gains `linkedAccounts: { provider: "42" | "github"; login: string }[]`. `hasPassword` already exists.
- `providers: ("42" | "github")[]`, the enabled providers, is added to the payload of `GET /api/session`, so logged-out screens know which buttons to render.

Rate limits (`express-rate-limit`, configurable, `docs/specs/authentication.md`):

| Route | Limits |
|---|---|
| Start | 20 per 15 min per IP |
| Sign-up completion | 5 per hour per IP, as registration |
| Resend | 3 per hour per flow; 10 per hour per IP |

The callback has no limit of its own: it does nothing without a live flow.

## Schema

Migration `oauth` after the gallery migration (`docs/specs/database-schema.md`). `users.password_hash` is already nullable.

`external_identities`:

| Column | Type | Constraints |
|---|---|---|
| `id` | `bigint` | PK, identity |
| `user_id` | `uuid` | not null, FK `users` on delete cascade |
| `provider` | `text` | not null, `CHECK (provider IN ('42', 'github'))` |
| `subject` | `text` | not null; the provider's stable numeric id as text, never the login |
| `login` | `text` | not null; display only |
| `created_at` | `timestamptz` | not null |

Unique `(provider, subject)` and unique `(user_id, provider)`.

`oauth_flows`:

| Column | Type | Constraints |
|---|---|---|
| `id` | `bigint` | PK, identity |
| `token_hash` | `bytea` | not null, unique; SHA-256 of the cookie token |
| `provider` | `text` | not null, same `CHECK` |
| `intent` | `text` | not null, `CHECK (intent IN ('sign-in', 'link'))` |
| `stage` | `text` | not null, `CHECK (stage IN ('authorizing', 'signup', 'unverified'))` |
| `state` | `text` | not null |
| `code_verifier` | `text` | not null |
| `user_id` | `uuid` | nullable, FK `users` on delete cascade; the linking user, or the unverified user of a resend |
| `profile` | `jsonb` | nullable; subject, login, email, whether the provider asserted it verified, first and last name |
| `expires_at` | `timestamptz` | not null |

## Configuration

Added to `.env.example` (`docs/specs/local-development.md`) and `/opt/matcha/.env`:

| Variable | Secret | Purpose |
|---|---|---|
| `OAUTH_42_CLIENT_ID`, `OAUTH_42_CLIENT_SECRET` | secret | 42 intra application; empty disables 42 |
| `OAUTH_GITHUB_CLIENT_ID`, `OAUTH_GITHUB_CLIENT_SECRET` | secret | GitHub OAuth App; empty disables GitHub |
| `OAUTH_42_BASE_URL`, `OAUTH_GITHUB_BASE_URL`, `OAUTH_GITHUB_API_URL` | no | provider origins, defaulting to the real ones; tests point them at the fake provider |

Development and production use separate provider applications, so a leaked development secret never reaches production. The development callback is the one built from `PUBLIC_URL`.

## 42 secret rotation

Community sources report that a 42 application secret expires about monthly, with a "next secret" shown on the intra application page, and that token responses carry `secret_valid_until` (unverified).

- `deploy/monitor.sh` gains a check run once a day (`docs/specs/monitoring.md`): a `client_credentials` token request to 42 that fails when the secret is rejected or when `secret_valid_until` is less than 7 days away. It is skipped when 42 is disabled.
- When the secret is rejected at runtime, users see "42 sign-in is unavailable right now" (`provider_unavailable`) and the app logs one `error` line.
- Rotation is a wizard step: copy the next secret into `/opt/matcha/.env`, then restart `app`.

## UI

- Log in and Sign up show the enabled providers' buttons below the form, after an "or" separator: secondary variant of the design system, labels "Continue with 42" and "Continue with GitHub".
- Provider logos are monochrome inline SVGs from each provider's official brand assets, filled with `currentColor`. Lucide has no 42 logo and deprecates brand icons (`docs/specs/visual-identity.md`).
- Complete sign-up states: form prefilled, field errors (including a username error on open), flow expired (with a link back to Sign up), link sent ("Check your inbox").
- Error banners on Log in and Settings render the `oauth_error` codes in plain sentences.

## Seed

Unchanged: seeded users and Demo Accounts have no Linked Account.

## Human-only steps (wizard input)

1. Register a 42 intra application for development (`http://localhost:<PORT>/api/auth/oauth/42/callback`) and one for production (`https://matcha.dishaah.fr/api/auth/oauth/42/callback`), scope `public`. Check whether 42 rejects a wrong PKCE verifier, and whether it issues `secret_valid_until`.
2. Register a GitHub OAuth App for each environment with its callback URL, the wildcard turned off.
3. Write the four production secrets to `/opt/matcha/.env` and the development ones to the local `.env`.

## Tests

A fake provider (a small HTTP server started by the test harness) serves authorize, token and profile endpoints for both shapes, with switches for an unverified email, a null GitHub `name`, a denied consent, `invalid_client` and a wrong verifier.

Integration tests (`docs/specs/testing.md`) cover: state, provider and expiry checks at the callback; sign-in of a linked verified user; unverified user and resend; unknown identity to completion; username normalisation and its errors; GitHub name split; email kept (verified, session) or changed (unverified, mail in Mailpit); taken email without linking; linking, `identity_taken` and `session_changed`; unlinking and `last_login_method`; a disabled provider; password login refused for a password-less user; cascade on Account Deletion. One E2E test signs up through the fake GitHub provider, completes the profile and logs in again through it. The real providers are checked by hand.
