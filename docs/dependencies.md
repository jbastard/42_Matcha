# Dependencies

Every npm dependency of the repository, with its justification against the library admissibility test of ADR 0001: a library is allowed only if it does not (1) validate input against a schema, (2) model users, accounts or authentication flows, or (3) build or abstract SQL queries. Each one installs with no `npm warn` (`docs/specs/testing.md`, Zero server-side warnings). Workspace links (`@matcha/shared`) are not listed.

## Runtime

| Package | Workspace | Purpose | Admissibility |
|---|---|---|---|
| `react` | client | UI library named by the subject (R-GEN-03, ADR 0002) | renders components; no validation, accounts or SQL |
| `react-dom` | client | Renders React into the browser DOM (ADR 0002) | DOM renderer; no validation, accounts or SQL |
| `react-router` | client | Client routing in library (declarative) mode: `BrowserRouter`, `Routes`, `Route` (ADR 0002) | maps URLs to components; library mode runs no server code and validates nothing |
| `@tanstack/react-query` | client | Caches server data behind the homegrown `fetch` client, starting with the profile (`Me`) data (ADR 0002) | caches what the `fetch` client returns; no validation, accounts or SQL |
| `@fontsource-variable/fraunces` | client | Self-hosted Fraunces variable font (weight and optical size axes) for headings and the wordmark (`docs/specs/visual-identity.md`, `docs/specs/ui-stack.md`) | font files and `@font-face` CSS only |
| `@fontsource-variable/inter` | client | Self-hosted Inter variable font for body and UI text (`docs/specs/ui-stack.md`) | font files and `@font-face` CSS only |
| `@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`, `@radix-ui/react-popover`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-tooltip`, `@radix-ui/react-toast`, `@radix-ui/react-tabs`, `@radix-ui/react-select`, `@radix-ui/react-checkbox`, `@radix-ui/react-switch`, `@radix-ui/react-slider`, `@radix-ui/react-avatar`, `@radix-ui/react-visually-hidden` | client | Focus, keyboard and ARIA behaviour of the primitives listed in `docs/specs/ui-stack.md`, one package per primitive (ADR 0006); `@radix-ui/react-form` and the unified `radix-ui` package are absent from the tree | behaviour only; none of these packages validates input |
| `clsx` | client | Composes class names, the only helper allowed for it (`docs/specs/ui-stack.md`) | string helper; no validation, accounts or SQL |
| `lucide-react` | client | Line icons, imported one by one (`docs/specs/ui-stack.md`, `docs/specs/visual-identity.md`) | SVG components only |
| `leaflet` | client | Interactive map of the Map bonus and the small place maps of Meetups (`docs/specs/interactive-map.md`, `docs/specs/meetups.md`), version 1.9, not the 2.0 beta | map rendering; no validation, accounts or SQL |
| `leaflet.markercluster` | client | Clusters the map markers and spiders a cell at zoom 14 (`docs/specs/interactive-map.md`) | map plugin; no validation, accounts or SQL |
| `react-easy-crop` | client | Crop frame, zoom and rotation of the gallery editor, with its stylesheet imported instead of injected (`docs/specs/gallery.md`) | image cropping UI; no validation, accounts or SQL |
| `@dnd-kit/core`, `@dnd-kit/sortable`, `@dnd-kit/utilities` | client | Drag-and-drop and keyboard reordering of gallery photos (`docs/specs/gallery.md`); `@dnd-kit/utilities` turns a sortable transform into CSS | drag-and-drop behaviour; no validation, accounts or SQL |
| `express` | server | HTTP router and built-in server, the micro-framework named by the subject (R-GEN-02, R-GEN-07, ADR 0001, ADR 0007) | routing and responses; no validation, accounts or SQL |
| `helmet` | server | Sets the CSP, HSTS, `X-Content-Type-Options` and `Referrer-Policy` headers of `docs/specs/security.md` | response headers only; named as admissible by ADR 0001 |
| `compression` | server | Gzip and Brotli response compression, since the Traefik edge has none (ADR 0009) | response encoding only; no validation, accounts or SQL |
| `express-rate-limit` | server | In-memory request counting behind the `rate_limited` business code, with IP keys through `ipKeyGenerator` (`docs/specs/security.md`, Rate limits; ADR 0008) | counts requests; no validation, accounts or SQL |
| `argon2` | server | Hashes passwords with argon2id, m=19 MiB, t=2, p=1 (`docs/specs/authentication.md`, R-SEC-01) | hashing only; no validation, account modelling or SQL |
| `nodemailer` | server | Sends the plain-text emails over SMTP, Mailpit in development (`docs/research/transactional-email.md`, `docs/specs/security.md`, No HTML sinks); ships its own types, so no `@types/nodemailer` | mail transport only; no validation, account modelling or SQL |
| `multer` | server | Parses the `multipart/form-data` body of `POST /api/me/photos` only, in memory, with the limits of `docs/specs/security.md` (Upload pipeline; `docs/research/image-upload.md`) | multipart parser; checks no image and validates no field |
| `sharp` | server | Decodes uploaded photos with only the JPEG, PNG and WebP loaders unblocked, under a pixel limit, and re-encodes them to WebP without metadata (`docs/specs/security.md`, Upload pipeline, R-SEC-03) | image processing; no schema validation, accounts or SQL |
| `pg` | server | Raw PostgreSQL driver behind the homegrown `query`/`one`/`many`/`transaction` helper (R-GEN-05, ADR 0003) | sends hand-written SQL with `$n` parameters; builds no query; named as admissible by ADR 0001 |

## Development

Not shipped in the server image or the client bundle.

| Package | Workspace | Purpose | Admissibility |
|---|---|---|---|
| `typescript` | client, server, shared | `tsc` typechecking only; Node strips types at runtime and Vite builds the client | type checker; no validation, accounts or SQL |
| `@types/node` | server, client, shared | Node API types for `tsc` (the client's token scripts and Vite config) | type declarations only |
| `@types/leaflet`, `@types/leaflet.markercluster` | client | Types of Leaflet and its cluster plugin for `tsc` | type declarations only |
| `@types/react`, `@types/react-dom` | client | React API types for `tsc` | type declarations only |
| `@types/express`, `@types/compression`, `@types/multer`, `@types/pg` | server | Types of the server's runtime dependencies for `tsc` | type declarations only |
| `concurrently` | root | Runs the server and Vite in parallel in `npm run dev`, with prefixed logs, stopping both together (`docs/specs/local-development.md`) | process runner; no validation, accounts or SQL |
| `vite` | client | Dev server with HMR and production build of the SPA (ADR 0002) | bundler; no validation, accounts or SQL |
| `@vitejs/plugin-react` | client | JSX transform and React Fast Refresh for Vite | build plugin; no validation, accounts or SQL |
| `tailwindcss` | client | Utility CSS generated at build time from the tokens of `client/src/styles/tokens.css` (`docs/specs/ui-stack.md`) | CSS generator; nothing of it ships but the CSS it emits |
| `@tailwindcss/node`, `@tailwindcss/oxide` | client | The token lint loads the project's Tailwind theme and extracts class candidates the way Tailwind does, to fail on utilities that no token backs (`docs/specs/design-system-brief.md`, acceptance criterion 4); both already come with `@tailwindcss/vite` | CSS compiler and source scanner; no validation, accounts or SQL |
| `@tailwindcss/vite` | client | Runs Tailwind CSS v4 inside the Vite build, with no JavaScript config file | build plugin; no validation, accounts or SQL |
| `eslint` | client, server, shared | Lint with `--max-warnings 0` (`docs/specs/testing.md`, R-GEN-01) | static analysis; no validation, accounts or SQL |
| `@eslint/js` | client, server, shared | ESLint's recommended JavaScript rules | lint rules only |
| `typescript-eslint` | client, server, shared | Parses TypeScript for ESLint and adds its recommended rules | lint parser and rules only |
| `eslint-plugin-react-dom` | client | `react-dom/no-dangerously-set-innerhtml` as an error (`docs/specs/security.md`, No HTML sinks) | lint rules only |
| `eslint-plugin-react-hooks` | client | Rules of Hooks and the React Compiler rules, `recommended` preset (`docs/specs/ui-stack.md`, R-GEN-01) | lint rules only |
| `eslint-plugin-jsx-a11y-x` | client | Accessibility rules on JSX, `strict` preset (`docs/specs/ui-stack.md`, `docs/specs/design-system-brief.md`) | lint rules only |
| `globals` | client, server | Browser and Node global names for ESLint | data list only |

## Version notes

- `argon2` runs an install script that loads its prebuilt binary (`node-gyp-build`). npm 11 prints `npm warn install-scripts` for any dependency script it has not approved, so the root `package.json` lists `argon2@0.45.2` under `allowScripts` (`npm install-scripts approve argon2`); a version bump asks for a new approval.
- `sharp` is kept at or above 0.35.3, the first release past advisory GHSA-f88m-g3jw-g9cj (`docs/specs/security.md`). It runs no install script: its prebuilt libvips comes from the platform's `@img/sharp-*` optional dependency, so nothing goes under `allowScripts`. The test fixtures of `server/test/fixtures/photos` are built once with `server/scripts/build-photo-fixtures.ts`.
- The server-only list `server/src/common-passwords.txt` is built from `@zxcvbn-ts/language-en` and `@zxcvbn-ts/language-common` (MIT) with `server/scripts/build-common-passwords.ts`. The two packages are not dependencies: they were fetched once with `npm pack` and used as data. Sources and licences are in `server/src/common-passwords-notice.txt`.
- `typescript` stays on 6.0: `typescript-eslint` 8 supports `<6.1.0`, so TypeScript 7 would fail peer resolution in `npm ci`.
- `eslint-plugin-react-dom` rather than `eslint-plugin-react`: `eslint-plugin-react` 7.37 declares a peer range up to ESLint 9, so with ESLint 10 `npm ci` fails peer resolution, and every ESLint 9 release is deprecated (`npm warn deprecated`). `eslint-plugin-react-dom` (eslint-react project) declares any ESLint version and is built against ESLint 10.
- `eslint-plugin-jsx-a11y-x` rather than `eslint-plugin-jsx-a11y` (named in `docs/specs/ui-stack.md`): `eslint-plugin-jsx-a11y` 6.10.2, the latest, declares a peer range up to ESLint 9, so `npm ci` fails peer resolution with ESLint 10, and npm `overrides` do not apply to peer ranges. `eslint-plugin-jsx-a11y-x` is the es-tooling fork with the same rules and presets, declaring ESLint `^9 || ^10`.
- The root `overrides` raise the `minimatch` of `eslint-plugin-jsx-a11y-x` from 10.2 to 11: 10.2 carries a moderate `npm audit` advisory (GHSA-g3hv-75wg-m249, fixed in 11.0.1) and the plugin only calls `minimatch(name, pattern)`, unchanged in 11.
- The token lint calls `__unstable__loadDesignSystem` of `@tailwindcss/node`, the API the Tailwind editor tooling uses to tell whether a class produces CSS. It is not covered by semver: a Tailwind upgrade must rerun `npm test -w @matcha/client`, whose lint tests fail if it changes.
