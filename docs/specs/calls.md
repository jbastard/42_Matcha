# Calls

One-to-one audio and video Calls between connected users, fifth and stretch bonus of `docs/specs/bonus-overview.md` (R-BONUS-01). Built only after the mandatory part and the four other bonuses are complete and tested end to end. Signaling follows the push-only WebSocket of ADR 0005; media is always relayed through our own coturn (ADR 0010). Conversations, notifications and WebSocket events follow `docs/specs/chat-and-notifications.md`; vocabulary follows `GLOSSARY.md`. Decided in issue 39.

## Rules

- A Call involves exactly two users: the caller and the callee. Only connected users can call each other, and either one may call.
- The caller picks the kind, `audio` or `video`, when calling. The kind never changes during the Call: no upgrade from audio to video. Either participant can mute their microphone or turn their camera off (`track.enabled`), with no renegotiation. The callee can pick up a video Call without their camera.
- The callee must be Online (at least one open socket); otherwise the Call is refused with `callee_offline` and never rings.
- A user is in at most one `ringing` or `active` Call at a time, as caller or callee. Calling a user who is in one answers `callee_busy`; calling while in one answers `already_in_call`.
- Calls have no effect on the Popularity Score.

## Lifecycle

Stored status: `ringing`, `active`, `ended`. An ended Call carries one outcome.

| Action | Who | Allowed when | Result |
|---|---|---|---|
| Call | either connected user | both free, callee Online | `ringing` |
| Accept | callee | `ringing` | `active` |
| Decline | callee | `ringing` | `ended`, `declined` |
| Cancel | caller | `ringing` | `ended`, `cancelled` |
| Fail | either | `ringing` (callee refused media permission) or `active` before media connected | `ended`, `failed` |
| Hang up | either | `active` | `ended`, `completed` |
| No answer | system | `ringing` for 30 s | `ended`, `missed` |
| Participant gone | system | `active`, a participant has had no open socket for 30 s | `ended`, `completed` |
| Connection breaks | system | `ringing` or `active` | `ended`, `connection_broken` |

- An action on a Call that is not in the required state answers `call_closed`.
- Timers live in the single Node process (ADR 0005): a sweep every 5 s ends `ringing` Calls older than 30 s and `active` Calls whose participant has been without a socket for 30 s. After a restart the sweep runs at once and the socket grace starts from the restart, so reconnecting clients keep their Call; media already flows through coturn and does not depend on the app.
- After Accept, the clients have 20 s to reach `connectionState === 'connected'`; otherwise the first to time out sends Fail. A media path lost after connecting ends with Hang up.
- An uncrush, block or fake report that breaks the Connection ends the pair's Call in the same transaction. Account Deletion ends the deleted user's Call as `connection_broken` and pushes it to the other participant before the cascade.
- On `pagehide` the client sends Cancel or Hang up with `fetch(..., { keepalive: true })`; the socket grace covers a crash. A reload therefore ends the Call.

## Signaling

- Signaling is HTTP `POST` relayed as WebSocket events; the WebSocket stays push-only (ADR 0005).
- No trickle ICE. With relay-only ICE (ADR 0010) gathering yields only relay candidates and ends quickly: each side waits for `iceGatheringState === 'complete'`, at most 3 s, then sends its full SDP. The offer goes with Call, the answer with Accept. There is no candidates route.
- The server never interprets SDP. It checks only that it is a string starting with `v=0` and at most 20 kB (R-SEC-05), stores it on the Call while needed and clears both SDPs when the Call ends.
- Multi-tab: a `ringing` Call rings in every tab of the callee. The first tab whose Accept commits owns the Call; the other tabs see `active` in the next `call` event and stop ringing. Only the tab that called owns the caller's side.

## ICE servers

- coturn is the only ICE server, for STUN and TURN; every `RTCPeerConnection` uses `iceTransportPolicy: 'relay'` (ADR 0010).
- `GET /api/calls/ice` returns time-limited credentials of the TURN REST scheme (`use-auth-secret`): `username` is `<expiry unix seconds>:<user id>`, `credential` is base64 HMAC-SHA1 of the username with `TURN_SECRET`. Validity 24 h, so a long Call never loses its relay. The client fetches them with `with` set to the other user just before calling or accepting; the server checks the Connection or the ringing Call (`docs/specs/security.md`).
- URLs: `turn:matcha.dishaah.fr:3478?transport=udp` and `?transport=tcp`. No TURN over TLS on 5349: its certificate lives in the Traefik volume (ADR 0009), and the TCP transport covers networks that block UDP.

## Media

- `getUserMedia` with `audio: true`, plus `video: { width: { ideal: 640 }, height: { ideal: 480 } }` for a video Call. The video sender is capped at 800 kb/s through `RTCRtpSender.setParameters` to bound the relay bandwidth.
- The caller calls `getUserMedia` before `POST /api/calls`. If permission is refused, no Call is created and the UI explains how to allow the microphone or camera.
- The callee calls `getUserMedia` on Accept, before sending it. If permission is refused, the client sends Fail and both sides show "The call could not connect".
- Latest Firefox and Chromium only (R-GEN-08).

## Notifications

One new type, following the creation rule of `docs/specs/chat-and-notifications.md`:

| Type | Recipient | Trigger |
|---|---|---|
| `call_missed` | the callee | a Call ended `missed` |

- A ringing Call is not a notification: it is the `call` WebSocket event and the incoming Call dialog.
- Declined, cancelled, failed and completed Calls notify no one. A `call_missed` notification row links to the Conversation of the pair.

## WebSocket

- New event `call`, payload the full `Call` as seen by its recipient, pushed to every socket of both participants on every change of status.
- The callee's payload carries `offer` while the Call is `ringing`; the caller's payload carries `answer` when it becomes `active`. Otherwise both are `null`.
- On every (re)connection the client fetches `GET /api/calls/current`, so a tab that reconnects during a ring still rings.

## Screens

| Screen | Route | Access | States |
|---|---|---|---|
| Conversation | `/chat/:id` | complete | adds "Audio call" and "Video call" buttons in the header, disabled with a tooltip when the other user is not Online, the Conversation is closed or the viewer is already in a Call |

- **Incoming Call dialog**, on any logged-in page (Radix Dialog, `role="alertdialog"`): the caller's Profile Picture and username, the kind, "Accept", "Accept without camera" for a video Call, and "Decline". A self-hosted ringtone plays when the browser allows audio playback; otherwise the dialog alone signals the Call.
- **Call overlay**, full screen above the shell, from calling until the Call ends; no navigation during a Call.
  - Outgoing: "Calling <username>", Cancel.
  - Connecting: after Accept, until media connects or Fail.
  - In progress: remote video large and local preview small for video, the other user's Profile Picture for audio or a camera turned off; duration; Mute, Camera off (video only), Hang up.
  - Ended: "Call ended" with the duration, "No answer", "Declined", "The call could not connect", "Connection ended", and the refusals `callee_offline`, `callee_busy`, `rate_limited`; closes after 3 s or on Close.
- No new header link, no new tab bar entry, no call history screen, and nothing added to the Conversation's message list.

## API

Access `complete` for all. The routes extend `ApiRoutes` in a `calls` module of `shared/src/api/`.

| Route | Body | Success | Business codes |
|---|---|---|---|
| `GET /api/calls/ice?with=<userId>` | | `{ ok: true, iceServers: RTCIceServer[] }`, only with a Connection to that user or a `ringing` Call from them (`docs/specs/security.md`) | `not_connected`, `rate_limited` |
| `GET /api/calls/current` | | `{ call: Call \| null }`, the viewer's `ringing` or `active` Call | |
| `POST /api/calls` | `calleeId, kind, offer` | `{ ok: true, call: Call }` | `not_connected`, `callee_offline`, `callee_busy`, `already_in_call`, `validation_failed`, `rate_limited` |
| `POST /api/calls/:id/accept` | `answer` | `{ ok: true, call: Call }` | `call_closed`, `not_connected` |
| `POST /api/calls/:id/decline` | | `{ ok: true, call: Call }` | `call_closed` |
| `POST /api/calls/:id/cancel` | | `{ ok: true, call: Call }` | `call_closed` |
| `POST /api/calls/:id/fail` | | `{ ok: true, call: Call }` | `call_closed` |
| `POST /api/calls/:id/hangup` | | `{ ok: true, call: Call }` | `call_closed` |

```ts
type CallKind = 'audio' | 'video';
type CallStatus = 'ringing' | 'active' | 'ended';
type CallOutcome = 'completed' | 'missed' | 'declined' | 'cancelled' | 'failed' | 'connection_broken';

type Call = {
  id: string;
  role: 'caller' | 'callee';              // the viewer's role
  other: UserRef;                          // Profile Picture, username, id
  conversationId: string;
  kind: CallKind;
  status: CallStatus;
  outcome: CallOutcome | null;
  offer: string | null;                    // to the callee while ringing
  answer: string | null;                   // to the caller once active
  createdAt: string;
  answeredAt: string | null;
  endedAt: string | null;
};
```

- `POST /api/calls` and `GET /api/calls/ice` share one limit of 10 per 10 minutes per user, with `express-rate-limit` as elsewhere. Call routes accept JSON bodies up to 32 kB.
- A Call id unknown to the viewer answers 404 (ADR 0008: only a buggy client reaches it).
- `POST /api/calls` takes `pg_advisory_xact_lock` on both user ids in a fixed order, then checks the Connection, that neither user has a `ringing` or `active` Call and that the callee is Online in the socket registry, then inserts, in one transaction. Accept checks the Connection again in its transaction.

## Schema

Migration `calls` after the chat and notifications slice (`docs/specs/database-schema.md`).

### `calls`

| Column | Type | Constraints |
|---|---|---|
| `id` | `uuid` | PK, `uuidv7()` |
| `caller_id` | `uuid` | not null, FK `users` `ON DELETE CASCADE` |
| `callee_id` | `uuid` | not null, FK `users` `ON DELETE CASCADE`; `CHECK (caller_id <> callee_id)` |
| `kind` | `text` | not null, `CHECK (kind in ('audio', 'video'))` |
| `status` | `text` | not null, `CHECK (status in ('ringing', 'active', 'ended'))` |
| `outcome` | `text` | null unless `ended`, `CHECK` on the six outcomes |
| `offer_sdp` | `text` | nullable, cleared when the Call ends |
| `answer_sdp` | `text` | nullable, cleared when the Call ends |
| `created_at` | `timestamptz` | not null |
| `answered_at` | `timestamptz` | nullable |
| `ended_at` | `timestamptz` | nullable |

- Partial indexes on `caller_id` and on `callee_id` `WHERE status <> 'ended'`, used by the busy check and the sweep.
- Ended Calls are kept as history, with no screen; Account Deletion removes them by cascade.

## Hosting

- A `turn` service in the production `compose.yml`: `coturn/coturn` pinned to a version tag, `network_mode: host`, `mem_limit` 128 MiB, json-file logging as the other services, configuration in `deploy/turnserver.conf` shipped in the image with the secret passed from `.env`.
- Configuration: `listening-port=3478` (UDP and TCP), `min-port=49160`, `max-port=49200` (about 20 simultaneous Calls), `use-auth-secret` with `static-auth-secret` from `TURN_SECRET`, `realm=matcha.dishaah.fr`, `external-ip` set to the VPS IPv4, `no-tls`, `no-dtls`, `no-cli`, `fingerprint`, `no-multicast-peers`, `no-tcp-relay`, `user-quota=2`, `total-quota=20`, `max-bps=1000000`, `denied-peer-ip` for every private, loopback and link-local range so the relay cannot reach the host or Docker networks, and `allowed-peer-ip` for the VPS public address, since both peers of a relay-only Call are relayed by this same server. The working set is checked by the production smoke test of the wizard.
- ufw rules (wizard): 3478/udp, 3478/tcp and 49160-49200/udp.
- New variables: `TURN_SECRET` (secret, random 32 bytes, production and development) and `TURN_URLS` (comma-separated `turn:` URLs returned by `GET /api/calls/ice`).

## Monitoring

`docs/specs/monitoring.md` gains one host-script signal: the `turn` container is not running, or nothing listens on 3478/udp.

## Local development

- `compose.yaml` gains a `turn` service from the same image with published ports 3478/udp, 3478/tcp and a short relay range 49160-49170/udp, `allow-loopback-peers` and `external-ip=127.0.0.1`, so local and CI Calls use the relay-only path of production.
- `.env.example` sets `TURN_URLS=turn:localhost:3478?transport=udp`; `env:init` generates `TURN_SECRET`.

## Seed

Nothing: Calls are live and seed no history.

## Tests

Integration tests (`docs/specs/testing.md`) cover: Calls only between connected users; `callee_offline`, `callee_busy` and `already_in_call`, including two users calling each other at once; each action's allowed states and `call_closed`; the 30 s `missed` sweep and the `call_missed` notification under the creation rule; the socket grace ending an `active` Call; first Accept wins across two callee sockets; `connection_broken` on uncrush, block and fake report; SDP validation and clearing; TURN credential format; 404 for a non-participant; cascade on Account Deletion. One E2E test per browser, Chromium with `--use-fake-device-for-media-stream` and `--use-fake-ui-for-media-stream`, Firefox with `media.navigator.streams.fake` and `media.navigator.permission.disabled`: a video Call between two browser contexts, accepted, reaches `connected` over a candidate pair of type `relay` (from `getStats`), then is hung up and both overlays show the ended state.
