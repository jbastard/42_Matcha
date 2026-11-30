# Account lifecycle

Email change, Account Deletion, Fake Reports and Unblock (R-PROF-03, R-VIEW-08, R-VIEW-09). Builds on `docs/specs/authentication.md` for tokens, passwords and rate limiting, and on `docs/specs/database-schema.md` for storage. Decided in issue 30.

## Email change

R-PROF-03 makes the email editable; R-AUTH-03 requires that every address be verified.

1. In Settings the user enters the new address and their current password: `PUT /api/me/email`.
2. The server checks the password, then that no user holds the address (case-insensitive). It stores the address as the user's pending email and sends a confirmation link to it. The token has the purpose `email_change` and lives 24 h, under the one-time token rules of the authentication spec.
3. The current address stays in use (login notices, password reset) until the link is followed. A new request replaces the pending email and its token.
4. The link opens `/confirm-email?token=`, which sends the token in a POST, never consumes it on GET: `POST /api/auth/email-change/confirm`. This route is public, so the link works from a device without a session.
5. On confirmation the server checks uniqueness again, makes the pending email the email, clears the pending email, and deletes the user's `email_change` and `password_reset` tokens, so a reset link sent to the old address stops working. A notice goes to the old address. Sessions are kept and the user stays verified.

- Settings shows "Waiting for confirmation: <address>" with a Cancel button: `DELETE /api/me/email/pending` clears the pending email and deletes its token.
- A taken address answers `validation_failed` on the `email` field, as registration does: registration already reveals taken addresses.
- A pending email reserves nothing. If another user takes the address first, confirmation answers `validation_failed`.
- Password reset always mails the current email, never the pending one.

## Account Deletion

Permanent and immediate: no grace period, no deactivation.

- Settings has a "Delete account" action; a dialog asks for the current password and states that deletion cannot be undone: `DELETE /api/me`.
- In one transaction, the server collects the users whose Popularity Score depends on the deleted user (recipients of their crushes, profiles they visited, targets of their fake reports), the deleted user's connections, and the recipients of their unread messages and notifications. It then deletes the `users` row, which cascades to everything attached, and recomputes those Popularity Scores.
- After commit:
  - the photo files are deleted;
  - `conversation-closed` is pushed to each former connection;
  - an updated `counts` is pushed to each user who had something unread from the deleted user;
  - the deleted user's WebSocket connections are closed;
  - the response clears the session cookie, and the SPA lands on `/` with a confirmation toast.
- Conversations and messages disappear for both members. The username and email become free again.
- Any screen still showing the deleted user answers `unavailable` on its next request.

## Users without a password

A user created through OAuth (bonus, `docs/specs/bonus-overview.md`) has no password. Email change and Account Deletion both need one, so for such a user Settings replaces both actions with a prompt to set a password through the password reset flow. The server answers `password_required` if either route is called without a password hash.

## Fake Reports

- A Fake Report needs no reason. It also blocks the target and lowers their Popularity Score (`docs/specs/database-schema.md`, issue 16).
- There is no moderation and no admin screen. No number of reports hides a profile or suspends a user: a few coordinated accounts could otherwise erase anyone.
- A Fake Report cannot be withdrawn. The confirmation dialog on the Profile view says so. An Unblock lifts its block; the report stays and keeps counting.

## Unblock

- Settings has a "Blocked users" section listing everyone the user has blocked, newest first: Profile Picture, first name, username, date, and a "Reported" badge when a Fake Report was also sent. Each row has an Unblock button. Rows do not link to the profile, which stays invisible while blocked.
- This list is the only place to unblock: `DELETE /api/profiles/:id/block`.
- An Unblock deletes the block row and nothing else. The crushes the block removed are not restored, so there is no Connection; the Conversation, never deleted, shows again only if the two connect again. Notifications from that user, filtered while blocked and never deleted, show again.
- A user is never told they were blocked, reported or unblocked. To them the other profile is `unavailable`, like a missing or incompatible one (`docs/specs/api-contract.md`).

## Routes

Shapes and business codes are in `docs/specs/api-contract.md`.

| Route | Purpose |
|---|---|
| `PUT /api/me/email` | Request an email change |
| `DELETE /api/me/email/pending` | Cancel a pending email change |
| `POST /api/auth/email-change/confirm` | Confirm an email change from the link |
| `DELETE /api/me` | Account Deletion |
| `GET /api/me/blocks` | Blocked users list |
| `DELETE /api/profiles/:id/block` | Unblock |
