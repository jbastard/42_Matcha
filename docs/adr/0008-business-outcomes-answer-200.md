# Business outcomes answer 200, 4xx means a client bug

Any result an honest user can reach through the UI (wrong credentials, unverified email, expired token, taken username, rate limit, a Connection broken while typing, a profile that became unavailable) answers `200` with `{ ok: false, error: { code, message, fields? } }`. A 4xx or 5xx is reserved for requests only a buggy or tampered client sends: invalid input the shared validation module would have caught, a failed `Origin` check, a wrong `Content-Type`, someone else's resource, an unknown route. The SPA checks a session with `GET /api/session`, which always answers 200, before calling authenticated routes or opening `/ws`.

Chrome logs every 4xx `fetch` response as a console error ("Failed to load resource"), and both Chrome and Firefox log a refused WebSocket upgrade, whatever the page code does (verified with Playwright 1.65 on Chromium and Firefox 159, issue 28). R-GEN-01 demands an empty console, so a red line on a mistyped password would look like a defect at the defense. With this split, any 4xx in the console is a real bug.

## Considered Options

- **Conventional REST statuses (401 on bad login, 409 on conflict, 429, 404 on unavailable profiles)**: the usual reading of HTTP, but every expected failure an evaluator tries prints an error in Chrome's console.
- **200 for everything, errors only in the body**: hides real bugs from the network tab and from monitoring, and breaks the meaning of the status for tampered requests.

## Consequences

- Each route with business outcomes lists its codes in `docs/specs/api-contract.md`; the client branches on `ok`, not on the status.
- `express-rate-limit` uses a custom handler answering 200 `rate_limited` with `Retry-After`.
