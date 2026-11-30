# Bonus overview

Which bonuses are built, in what order, and the hooks the mandatory part leaves for them (R-BONUS-01). Each bonus gets its own detailed spec later; this document fixes only selection, order and hooks. Feasibility research: issue 9.

## Selection and order

All five bonuses of the subject are designed. They are built in this order, and none starts before the mandatory part is complete and tested end to end (R-BONUS-01):

1. Interactive map
2. Meetups
3. Photo gallery
4. OAuth login (42 intra and GitHub)
5. Audio and video calls: stretch goal, designed but not committed

A bonus is merged only when finished. There are no feature flags.

## Interactive map

Detailed in `docs/specs/interactive-map.md` (issue 35).

- The map opens on the viewer's own stored Location; it never calls the browser Geolocation API.
- Users are placed at their stored point snapped server-side to a 0.01 degree grid (about 1 km). The raw point never leaves the server (ADR 0003, R-PROF-07).
- Shown users are the Search population, narrowed by the Criteria and the visible bounds, at most 1000, with marker clustering.
- Leaflet 1.9.4 with OpenStreetMap tiles; attribution displayed and the default `Referrer-Policy` kept so tile requests carry the origin.

Mandatory hook: none beyond ADR 0003.

## Meetups

Detailed in `docs/specs/meetups.md` (issue 36).

- A Meetup is proposed by one connected user to the other with a start time, a place found through Nominatim and an optional note; the invitee accepts or declines; the proposer can cancel a proposal and either can cancel an accepted Meetup. Two people only, at most one open Meetup per pair, never edited.
- A Meetup is cancelled automatically when the Connection breaks (uncrush, block, fake report).
- New notification types: meetup proposed, accepted, declined, cancelled, following the creation rule of the chat and notifications spec; a new `meetup` WebSocket event.
- Shown as a card pinned in the Conversation and in a Meetups tab of Activity.

Mandatory hook: notification types are an open list in `shared/`, not a closed database enum that forbids additions without a migration review.

## Photo gallery

Detailed in `docs/specs/gallery.md` (issue 37).

- The gallery replaces the photo manager in Onboarding and My profile: drag-and-drop upload of several files, a 4:5 crop, 90 degree rotation and five preset filters in the browser (`react-easy-crop` and canvas `filter`), and reordering (`@dnd-kit`). The cap stays at 5 photos (R-PROF-01).
- Editing happens only before upload. Edits are baked into the pixels; the server validates and re-encodes the result through the same pipeline as any upload (R-SEC-03, R-SEC-05, issue 8).
- The Profile Picture is always shown first, then the other photos in the order the user chose.

Mandatory hook: the photo upload endpoint accepts any valid image, with no assumption about its origin.

## OAuth login

Detailed in `docs/specs/oauth.md` (issue 38).

- Two providers, 42 intra and GitHub, through a hand-written authorization code flow: `state` and PKCE S256 always, one callback URI per provider against mix-up. No library that manages users or sessions (R-GEN-02, ADR 0001).
- One button per provider for both sign-in and sign-up. An unknown identity completes sign-up on a screen prefilled from the provider, without a password. The email counts as verified only when the provider asserts it (GitHub can, 42 never does); otherwise the usual verification email is sent (R-AUTH-03).
- An existing account is never linked automatically on a matching email. Linked Accounts are added and removed from Settings; the last way to log in cannot be removed.
- A user without a password can set one through the password reset flow.

Mandatory hooks: the password hash column is nullable; a separate table holds external identities (provider, subject at the provider, user).

## Audio and video calls

Detailed in `docs/specs/calls.md` (issue 39).

- One-to-one audio and video between connected users, over WebRTC; the callee must be Online, and a user is in at most one Call at a time.
- Signaling goes through HTTP `POST` requests relayed to the other user as WebSocket events, so the WebSocket stays push-only (ADR 0005). No trickle ICE: each full SDP is sent once.
- Media is always relayed through a coturn server on the VPS (`iceTransportPolicy: 'relay'`, ADR 0010), so neither user learns the other's IP address. Credentials are time-limited HMAC (`use-auth-secret`). It needs 3478 (UDP and TCP) and a UDP relay range open; no TURN over TLS.

Mandatory hook: WebSocket events are a typed union in `shared/` that new event types can extend.
