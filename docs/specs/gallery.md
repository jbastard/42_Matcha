# Photo gallery

The photo manager upgraded with drag-and-drop, in-browser editing and reordering, third bonus of `docs/specs/bonus-overview.md` (R-BONUS-01). Built only after the mandatory part, the interactive map and Meetups are complete and tested end to end. The upload pipeline is the one of issue 8 (R-SEC-03, R-SEC-05); vocabulary follows `GLOSSARY.md`. Decided in issue 37.

## Stack

- `react-easy-crop` 6.2.5 (MIT) for the crop frame, zoom and rotation, with arrow-key moves. It runs with `disableAutomaticStylesInjection` and its stylesheet imported, since the CSP forbids injected styles (`docs/specs/security.md`). The cropped area it reports is drawn by our own code on a canvas together with the filter.
- `@dnd-kit/core` 6.3.1 and `@dnd-kit/sortable` 10.0.0 (MIT) for reordering, with the `KeyboardSensor`. Not the pre-1.0 `@dnd-kit/react`.
- Both on the dependency ledger (ADR 0001). Cropper.js is not used.

## Rules

- The cap stays at 5 photos (R-PROF-01).
- The gallery replaces the photo manager everywhere: Onboarding step 3 and My profile (`docs/specs/screens-and-navigation.md`). There is no feature flag.
- Display order is the same everywhere: the Profile Picture first, then the other photos in the order the user chose.
- Editing happens only before upload. A photo already uploaded is never edited: the user deletes it and uploads another. The server keeps no original, so this avoids re-encoding an already re-encoded image.

## Adding photos

- The whole gallery panel is a drop zone for files, next to an "Add photos" button opening a file input with `multiple` and `accept` set to JPEG, PNG and WebP.
- A counter "N of 5" is always visible. At 5 photos the button and the drop zone are gone.
- On drop or selection, the client first rejects files of another type or over 10 MB, then the files beyond the free slots, each with a message. The server stays the authority on both checks.
- The remaining files go through the editor one at a time. Each one is uploaded as soon as it is saved, with one `POST /api/me/photos` per photo, unchanged from the mandatory route.
- An `invalid_image` from the server is shown on that file; the queue continues.
- A new photo takes the last position.

## Editor

A Radix Dialog (ADR 0006), opened for each queued file:

- Crop frame locked to 4:5, the ratio photos are shown in (`docs/specs/design-system-brief.md`), centred by default; a zoom slider.
- "Rotate left" and "Rotate right" by steps of 90 degrees.
- Filters as a radio group with thumbnails, applied through the canvas `filter` property: Original, Black and white, Warm, Cool, Vivid. No free sliders.
- Actions: "Save" uploads the edited image, "Use as is" uploads the original file untouched, "Cancel" skips this file and moves to the next one.
- An edited image is exported from the canvas as JPEG at quality 0.92, its long side capped at 2000 px. The server validates and re-encodes it like any upload.

## Reordering

- The Profile Picture tile is pinned first and cannot be dragged. "Set as Profile Picture" on another photo moves it to that place; the former Profile Picture goes back among the others at its stored position.
- The other photos are reordered by drag-and-drop with mouse or touch, or by keyboard through the sortable keyboard sensor.
- The new order is saved on drop: the grid updates at once and returns to the previous order if the request fails.

## API

| Route | Access | Body | Success | Business errors |
|---|---|---|---|---|
| `PUT /api/me/photos/order` | auth | `photoIds: string[]` | `Me` | |

- `photoIds` must list exactly the user's photos other than the Profile Picture, each once. Anything else is a 400: only a buggy client sends it (ADR 0008).
- `photos` in `Me` and in a profile is returned in display order. `Photo` gains no field.
- Deleting the Profile Picture promotes the first photo in display order, replacing the "oldest photo" rule of the mandatory part (`docs/specs/database-schema.md`).

## Schema

Migration `gallery` after the Meetups migration (`docs/specs/database-schema.md`):

- `photos.position smallint not null`, backfilled by `created_at` per user, starting at 1.
- Constraint `UNIQUE (user_id, position) DEFERRABLE INITIALLY DEFERRED`, so a reorder can swap positions in one transaction. A unique index cannot be deferred.
- Every photo has a position, the Profile Picture included; display order ignores it for the Profile Picture.
- Insert and delete keep positions contiguous from 1. A reorder hands the positions currently held by the listed photos, sorted, to those photos in the new order, so the Profile Picture keeps its own.
- All three run in the same transaction that locks the user's `profiles` row, as the cap does.

## Seed

Unchanged: seeded users have one photo each, so the backfill gives it position 1.

## Tests

Integration tests (`docs/specs/testing.md`) cover: the backfill order; a new photo taking the last position; positions closing up on delete; promotion of the first photo when the Profile Picture is deleted; `PUT /api/me/photos/order` with a valid list, a missing id, an extra id, a duplicate and the Profile Picture id; display order in `Me` and in a profile. One E2E test uploads two photos in one drop, crops and filters the first, uses the second as is, reorders them by keyboard and sees the order on reload.
