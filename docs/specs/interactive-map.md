# Interactive map

The interactive user map, first bonus of `docs/specs/bonus-overview.md` (R-BONUS-01). Built only after the mandatory part is complete and tested end to end. Location precision follows R-PROF-07 and ADR 0003; Criteria follow `docs/specs/browse-and-search.md`; vocabulary follows `GLOSSARY.md`. Decided in issue 35; library research in issue 9 (`docs/research/bonus-feasibility.md`).

## Stack

- Leaflet 1.9.4 (BSD-2-Clause) and `leaflet.markercluster` 1.5.3 (MIT), both on the dependency ledger (ADR 0001). Not the Leaflet 2.0 beta.
- Tiles from `tile.openstreetmap.org`, loaded by the browser. The OSM tile usage policy applies: attribution always visible, the default `Referrer-Policy` kept so tile requests carry the origin, no prefetch or bulk download. If a Content Security Policy is added (issue 40), `img-src` allows `https://tile.openstreetmap.org`.
- Tiles are not filtered in dark mode.

## Who is on the map

The population of Search: Complete Profile, Compatible with the viewer, no Block or Fake Report in either direction, Crushes and Connections included. The viewer is never in the list.

The Criteria of `BrowseCriteria` apply, with the same parameter names and rules, except:

- `distanceMax` is not used: the visible bounds replace it.
- `sort` and `order` are not used.
- No criterion is required.

## Precision

- Every user is placed at their stored point snapped to a 0.01 degree grid (`ST_SnapToGrid` on the geometry), about 1.1 km by 0.7 km at Le Havre. No jitter: users of one cell share one point.
- Every filter and order uses the snapped point, never the raw one. Filtering the raw point by bounds would let a client move one edge of the bounds to locate a user to any precision.
- The raw point never leaves the server (ADR 0003).
- Zoom levels 3 to 14. Above 14 the grid carries no more information (14 is also the Nominatim zoom of Locations).

## Loading

- The map opens on the viewer's own snapped point at zoom 12, read from `GET /api/map/origin`. The browser Geolocation API is not called: the map asks for no new consent.
- After each `moveend` (debounced 300 ms), the SPA calls `GET /api/map/points` with the visible bounds and the Criteria. A newer request replaces an older one in flight.
- The server answers at most 1000 points, ordered by distance between snapped points (the viewer's and theirs), then by id. When more exist, the answer says so and the map shows "Zoom in to see everyone".
- No real-time updates. Markers change only on the next fetch.

## Markers

- Each user is a plain round marker in the accent colour, without photo.
- Markers are clustered by `leaflet.markercluster`; at zoom 14 a cluster opens as a spider so every user of a cell can be clicked.
- The viewer's own cell carries a separate neutral marker labelled "You", outside the clusters.

## Preview

- Clicking a marker opens a preview loaded on demand from `GET /api/map/profiles/:id`: the `ProfileCard` (Profile Picture, first name, age, Location label, distance band, Popularity Score, Common Tags count) plus Online, read at fetch time.
- The preview links to Profile view (`/profiles/:id`). Opening the preview is not a Visit; only Profile view posts one (R-VIEW-02).
- A user who became unavailable since the last fetch answers `unavailable`: the preview says the profile is no longer available and the marker is removed.

## Screen

| Screen | Route | Access | States |
|---|---|---|---|
| Map | `/map` | complete | map with markers, loading, nobody in view, capped ("Zoom in to see everyone"), points error with retry, preview open, preview unavailable |

- Wide shell: a "Map" text link after Search in the header.
- Narrow shell: no sixth tab. Discover and Search each show a "Map" button that opens `/map` with the Criteria of the current URL.
- The Criteria form is the one of Discover (Apply, Reset, "Criteria" button with the active count), without the distance control and the sort.
- The query string holds only the Criteria, as on Discover. Centre and zoom are not kept: opening `/map` again starts on the viewer's cell.
- "Nobody in view" shows one sentence suggesting to zoom out or Reset.
- If tiles fail to load, markers still show on the empty background; nothing else changes.

## API

Access `complete` for all three. Bounds and Criteria are checked by the shared validation module (ADR 0001).

| Route | Query | Success | Business codes |
|---|---|---|---|
| `GET /api/map/origin` | | `{ lat, lng }`, the viewer's snapped point | |
| `GET /api/map/points` | `west, south, east, north`, Criteria of `BrowseCriteria` except `distanceMax` | `{ points: MapPoint[], capped: boolean }` | |
| `GET /api/map/profiles/:id` | | `{ ok: true, card: ProfileCard & { online: boolean } }` | `unavailable` |

```ts
type MapPoint = { id: string; lat: number; lng: number };  // snapped to 0.01 degree
```

- `west` and `east` in -180..180 with `west <= east`; `south` and `north` in -85..85 with `south <= north`. The SPA sets `maxBounds` to the world so bounds never cross the antimeridian. Anything else is a 400 `invalid_request`.
- `GET /api/map/profiles/:id` applies the population of this spec; the viewer's own id answers `unavailable`.
- These routes extend `ApiRoutes` in a `map` module of `shared/src/api/`.

## Tests

Integration tests (`docs/specs/testing.md`) cover: the population and Criteria, the bounds filter on the snapped point at a cell edge, the 1000 cap and `capped`, no raw coordinate in any answer, `unavailable` on block, fake report and own id, and no Visit created by the preview. Checked by hand: open `/map`, click a marker and follow the preview to Profile view.
