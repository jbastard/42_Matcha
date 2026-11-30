# Dependencies

Every npm dependency of the repository, with its justification against the library admissibility test of ADR 0001: a library is allowed only if it does not (1) validate input against a schema, (2) model users, accounts or authentication flows, or (3) build or abstract SQL queries. Each one installs with no `npm warn` (`docs/specs/testing.md`, Zero server-side warnings). Workspace links (`@matcha/shared`) are not listed.

## Runtime

| Package | Workspace | Purpose | Admissibility |
|---|---|---|---|
| `react` | client | UI library named by the subject (R-GEN-03, ADR 0002) | renders components; no validation, accounts or SQL |
| `react-dom` | client | Renders React into the browser DOM (ADR 0002) | DOM renderer; no validation, accounts or SQL |
| `express` | server | HTTP router and built-in server, the micro-framework named by the subject (R-GEN-02, R-GEN-07, ADR 0001, ADR 0007) | routing and responses; no validation, accounts or SQL |
| `helmet` | server | Sets the CSP, HSTS, `X-Content-Type-Options` and `Referrer-Policy` headers of `docs/specs/security.md` | response headers only; named as admissible by ADR 0001 |
| `compression` | server | Gzip and Brotli response compression, since the Traefik edge has none (ADR 0009) | response encoding only; no validation, accounts or SQL |
| `pg` | server | Raw PostgreSQL driver behind the homegrown `query`/`one`/`many`/`transaction` helper (R-GEN-05, ADR 0003) | sends hand-written SQL with `$n` parameters; builds no query; named as admissible by ADR 0001 |

## Development

Not shipped in the server image or the client bundle.

| Package | Workspace | Purpose | Admissibility |
|---|---|---|---|
| `typescript` | client, server, shared, e2e | `tsc` typechecking only; Node strips types at runtime and Vite builds the client | type checker; no validation, accounts or SQL |
| `@types/node` | server, e2e | Node API types for `tsc` | type declarations only |
| `@types/react`, `@types/react-dom` | client | React API types for `tsc` | type declarations only |
| `@types/express`, `@types/compression`, `@types/pg` | server | Types of the server's runtime dependencies for `tsc` | type declarations only |
| `concurrently` | root | Runs the server and Vite in parallel in `npm run dev`, with prefixed logs, stopping both together (`docs/specs/local-development.md`) | process runner; no validation, accounts or SQL |
| `vite` | client | Dev server with HMR and production build of the SPA (ADR 0002) | bundler; no validation, accounts or SQL |
| `@vitejs/plugin-react` | client | JSX transform and React Fast Refresh for Vite | build plugin; no validation, accounts or SQL |
| `eslint` | client, server, shared, e2e | Lint with `--max-warnings 0` (`docs/specs/testing.md`, R-GEN-01) | static analysis; no validation, accounts or SQL |
| `@eslint/js` | client, server, shared, e2e | ESLint's recommended JavaScript rules | lint rules only |
| `typescript-eslint` | client, server, shared, e2e | Parses TypeScript for ESLint and adds its recommended rules | lint parser and rules only |
| `eslint-plugin-react-dom` | client | `react-dom/no-dangerously-set-innerhtml` as an error (`docs/specs/security.md`, No HTML sinks) | lint rules only |
| `globals` | client, server | Browser and Node global names for ESLint | data list only |
| `@playwright/test` | e2e | Runs the production build on Firefox and Chromium at 375 and 1280 px and fails on console warnings or errors, page errors and failed requests (R-GEN-01, R-GEN-08, R-GEN-10, `docs/specs/testing.md`) | browser test runner; no validation, accounts or SQL |

## Version notes

- `typescript` stays on 6.0: `typescript-eslint` 8 supports `<6.1.0`, so TypeScript 7 would fail peer resolution in `npm ci`.
- `eslint-plugin-react-dom` rather than `eslint-plugin-react`: `eslint-plugin-react` 7.37 declares a peer range up to ESLint 9, so with ESLint 10 `npm ci` fails peer resolution, and every ESLint 9 release is deprecated (`npm warn deprecated`). `eslint-plugin-react-dom` (eslint-react project) declares any ESLint version and is built against ESLint 10.
