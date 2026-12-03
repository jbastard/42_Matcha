# Browse and search

How users narrow and order lists of profiles on Discover and Search (R-BROW-05, R-BROW-06, R-SRCH-01, R-SRCH-02). The default order of both lists is the Suggestion ranking of issue 17 (distance band ascending, then `0.6 * min(common_tags, 5) / 5 + 0.4 * popularity_score / 100` descending, then distance, then id); screens and routes come from `docs/specs/screens-and-navigation.md`. Decided in issue 29.

## One model, two screens

Discover and Search share one set of Criteria, one sort, one query and one parameter set, typed once in the `shared/` package as `BrowseCriteria`.

| | Discover | Search |
|---|---|---|
| Population | Suggestions: Complete Profile, Compatible, not the viewer, no block either way (a Fake Report blocks; an Unblock restores visibility while the report keeps counting in the Popularity Score), not already crushed by the viewer | Same, but profiles the viewer has crushed or is connected with are included |
| Criteria | Optional | At least one required (R-SRCH-01) |
| Default order | Suggestion ranking | Suggestion ranking |

On Search, the Criteria form stays editable above the results: changing a criterion is how results are filtered (R-SRCH-02). There is no second set of filters on the results.

## Criteria

All bounds are inclusive. Any combination may be set; each one narrows the list.

| Criterion | Parameters | Values | Meaning |
|---|---|---|---|
| Age range | `ageMin`, `ageMax` | 18..99, 99 meaning 99 and over | Age derived from the Birth Date on the current day, Europe/Paris |
| Distance | `distanceMax` | 1..500 km, integer; absent means no limit | Distance from the viewer's own Location. No search around another place |
| Popularity range | `popularityMin`, `popularityMax` | 0..100 | Popularity Score |
| Common Tags count | `tagsMin` | 0..5 | At least this many Common Tags with the viewer |
| Interest Tags | `tags` | 1..10 tag names, comma-separated | The profile has all of them |

- A min greater than its max is a validation error.
- Tags are written by normalised name: lowercase, no `#`, for example `tags=vegan,geek`. An unknown tag yields no results, not an error. The tag input only proposes existing tags.
- On Search, `sort` and `order` are not criteria: they alone do not start a search.

## Sort

| `sort` | Orders by | Default `order` |
|---|---|---|
| `age` | age | `asc` |
| `distance` | distance from the viewer | `asc` |
| `popularity` | Popularity Score | `desc` |
| `tags` | number of Common Tags | `desc` |

- `order` is `asc` or `desc`; absent, the key's default applies.
- A chosen sort replaces the Suggestion ranking entirely: no distance bands. Ties fall back to the Suggestion ranking (band, score, distance, id).
- No `sort`: the Suggestion ranking.
- Sorting by distance uses the exact distance server-side; cards still show only the distance band.

## Query string

- The state lives only in the query string, with the same names on the SPA route and the API: `/discover?ageMin=25&sort=distance` loads `GET /api/suggestions?ageMin=25&sort=distance`; `/search?...` loads `GET /api/search?...`. Back, forward and shared links work. Nothing is stored server-side or in browser storage.
- A parameter at its default or at its outermost bound is left out of the URL.
- `offset` exists on the API only; pages hold 20 profiles. The page is never in the SPA URL.
- The API rejects an invalid parameter with 400 and per-field errors (hand-rolled validation, ADR 0001), and `GET /api/search` without any criterion with 400. A parameter sent at its default or outermost bound (`ageMin=18`, `popularityMax=100`, `tagsMin=0`) counts as absent. The SPA ignores an invalid parameter it reads from the URL instead of showing an error.
- The full HTTP contract is in `docs/specs/api-contract.md`.

## Screen behaviour

The spec fixes behaviour; layout (panel, sheet on narrow screens) is the design agent's choice, recorded in its pull request.

- Controls: RangeSlider for age and Popularity Score, a single-thumb slider for distance with a "No limit" end, a number control for Common Tags count, the Interest Tag input with chips, a sort select with a direction toggle.
- Criteria apply on an explicit "Apply" button; a "Reset" button clears them all. Sort applies at once.
- Discover shows a "Criteria" button with the number of active Criteria.
- Results load 20 at a time with a "Load more" button at the end of the list, hidden once a page answers `next: null`. No infinite scroll, no total count.

States:

| Screen | Situation | Shows |
|---|---|---|
| Discover | No Criteria, no Suggestion | One warm sentence that nobody new is around yet |
| Discover | Criteria set, nothing left | "Criteria too narrow" with Reset |
| Search | No criterion yet | The Criteria form alone, no list |
| Search | No result | "No profile matches" with the Criteria still editable |
