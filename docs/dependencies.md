# Dependencies

Every npm dependency of the repository, with its justification against the library admissibility test of ADR 0001: a library is allowed only if it does not (1) validate input against a schema, (2) model users, accounts or authentication flows, or (3) build or abstract SQL queries. Each one installs with no `npm warn` (`docs/specs/testing.md`, Zero server-side warnings). Workspace links (`@matcha/shared`) are not listed.

## Runtime

| Package | Workspace | Purpose | Admissibility |
|---|---|---|---|
| `react` | client | UI library named by the subject (R-GEN-03, ADR 0002) | renders components; no validation, accounts or SQL |
| `react-dom` | client | Renders React into the browser DOM (ADR 0002) | DOM renderer; no validation, accounts or SQL |
| `react-router` | client | Client routing in library (declarative) mode: `BrowserRouter`, `Routes`, `Route` (ADR 0002) | maps URLs to components; library mode runs no server code and validates nothing |
| `@fontsource-variable/fraunces` | client | Self-hosted Fraunces variable font (weight and optical size axes) for headings and the wordmark (`docs/specs/visual-identity.md`, `docs/specs/ui-stack.md`) | font files and `@font-face` CSS only |
| `@fontsource-variable/inter` | client | Self-hosted Inter variable font for body and UI text (`docs/specs/ui-stack.md`) | font files and `@font-face` CSS only |
| `@radix-ui/react-dialog`, `@radix-ui/react-alert-dialog`, `@radix-ui/react-popover`, `@radix-ui/react-dropdown-menu`, `@radix-ui/react-tooltip`, `@radix-ui/react-toast`, `@radix-ui/react-tabs`, `@radix-ui/react-select`, `@radix-ui/react-checkbox`, `@radix-ui/react-switch`, `@radix-ui/react-slider`, `@radix-ui/react-avatar`, `@radix-ui/react-visually-hidden` | client | Focus, keyboard and ARIA behaviour of the primitives listed in `docs/specs/ui-stack.md`, one package per primitive (ADR 0006); `@radix-ui/react-form` and the unified `radix-ui` package are absent from the tree | behaviour only; none of these packages validates input |
| `clsx` | client | Composes class names, the only helper allowed for it (`docs/specs/ui-stack.md`) | string helper; no validation, accounts or SQL |
| `lucide-react` | client | Line icons, imported one by one (`docs/specs/ui-stack.md`, `docs/specs/visual-identity.md`) | SVG components only |
| `express` | server | HTTP router and built-in server, the micro-framework named by the subject (R-GEN-02, R-GEN-07, ADR 0001, ADR 0007) | routing and responses; no validation, accounts or SQL |
| `helmet` | server | Sets the CSP, HSTS, `X-Content-Type-Options` and `Referrer-Policy` headers of `docs/specs/security.md` | response headers only; named as admissible by ADR 0001 |
| `compression` | server | Gzip and Brotli response compression, since the Traefik edge has none (ADR 0009) | response encoding only; no validation, accounts or SQL |
| `pg` | server | Raw PostgreSQL driver behind the homegrown `query`/`one`/`many`/`transaction` helper (R-GEN-05, ADR 0003) | sends hand-written SQL with `$n` parameters; builds no query; named as admissible by ADR 0001 |

## Development

Not shipped in the server image or the client bundle.

| Package | Workspace | Purpose | Admissibility |
|---|---|---|---|
| `typescript` | client, server, shared, e2e | `tsc` typechecking only; Node strips types at runtime and Vite builds the client | type checker; no validation, accounts or SQL |
| `@types/node` | server, client, e2e | Node API types for `tsc` (the client's token scripts and Vite config) | type declarations only |
| `@types/react`, `@types/react-dom` | client | React API types for `tsc` | type declarations only |
| `@types/express`, `@types/compression`, `@types/pg` | server | Types of the server's runtime dependencies for `tsc` | type declarations only |
| `concurrently` | root | Runs the server and Vite in parallel in `npm run dev`, with prefixed logs, stopping both together (`docs/specs/local-development.md`) | process runner; no validation, accounts or SQL |
| `vite` | client | Dev server with HMR and production build of the SPA (ADR 0002) | bundler; no validation, accounts or SQL |
| `@vitejs/plugin-react` | client | JSX transform and React Fast Refresh for Vite | build plugin; no validation, accounts or SQL |
| `tailwindcss` | client | Utility CSS generated at build time from the tokens of `client/src/styles/tokens.css` (`docs/specs/ui-stack.md`) | CSS generator; nothing of it ships but the CSS it emits |
| `@tailwindcss/node`, `@tailwindcss/oxide` | client | The token lint loads the project's Tailwind theme and extracts class candidates the way Tailwind does, to fail on utilities that no token backs (`docs/specs/design-system-brief.md`, acceptance criterion 5); both already come with `@tailwindcss/vite` | CSS compiler and source scanner; no validation, accounts or SQL |
| `@tailwindcss/vite` | client | Runs Tailwind CSS v4 inside the Vite build, with no JavaScript config file | build plugin; no validation, accounts or SQL |
| `eslint` | client, server, shared, e2e | Lint with `--max-warnings 0` (`docs/specs/testing.md`, R-GEN-01) | static analysis; no validation, accounts or SQL |
| `@eslint/js` | client, server, shared, e2e | ESLint's recommended JavaScript rules | lint rules only |
| `typescript-eslint` | client, server, shared, e2e | Parses TypeScript for ESLint and adds its recommended rules | lint parser and rules only |
| `eslint-plugin-react-dom` | client | `react-dom/no-dangerously-set-innerhtml` as an error (`docs/specs/security.md`, No HTML sinks) | lint rules only |
| `eslint-plugin-react-hooks` | client | Rules of Hooks and the React Compiler rules, `recommended` preset (`docs/specs/ui-stack.md`, R-GEN-01) | lint rules only |
| `eslint-plugin-jsx-a11y-x` | client | Accessibility rules on JSX, `strict` preset (`docs/specs/ui-stack.md`, `docs/specs/design-system-brief.md`) | lint rules only |
| `globals` | client, server | Browser and Node global names for ESLint | data list only |
| `@playwright/test` | e2e | Runs the production build on Firefox and Chromium at 375 and 1280 px, and the `/_design` showcase on the Vite dev server at 320, 375, 768 and 1280 px in both colour schemes, and fails on console warnings or errors, page errors and failed requests (R-GEN-01, R-GEN-08, R-GEN-10, `docs/specs/testing.md`, `docs/specs/design-system-brief.md`) | browser test runner; no validation, accounts or SQL |
| `@axe-core/playwright` | e2e | Runs axe on every `/_design` page and fails on any violation (`docs/specs/design-system-brief.md`, acceptance criterion 3) | accessibility checker; no validation, accounts or SQL |

## Version notes

- `typescript` stays on 6.0: `typescript-eslint` 8 supports `<6.1.0`, so TypeScript 7 would fail peer resolution in `npm ci`.
- `eslint-plugin-react-dom` rather than `eslint-plugin-react`: `eslint-plugin-react` 7.37 declares a peer range up to ESLint 9, so with ESLint 10 `npm ci` fails peer resolution, and every ESLint 9 release is deprecated (`npm warn deprecated`). `eslint-plugin-react-dom` (eslint-react project) declares any ESLint version and is built against ESLint 10.
- `eslint-plugin-jsx-a11y-x` rather than `eslint-plugin-jsx-a11y` (named in `docs/specs/ui-stack.md`): `eslint-plugin-jsx-a11y` 6.10.2, the latest, declares a peer range up to ESLint 9, so `npm ci` fails peer resolution with ESLint 10, and npm `overrides` do not apply to peer ranges. `eslint-plugin-jsx-a11y-x` is the es-tooling fork with the same rules and presets, declaring ESLint `^9 || ^10`.
- The root `overrides` raise the `minimatch` of `eslint-plugin-jsx-a11y-x` from 10.2 to 11: 10.2 carries a moderate `npm audit` advisory (GHSA-g3hv-75wg-m249, fixed in 11.0.1) and the plugin only calls `minimatch(name, pattern)`, unchanged in 11.
- The token lint calls `__unstable__loadDesignSystem` of `@tailwindcss/node`, the API the Tailwind editor tooling uses to tell whether a class produces CSS. It is not covered by semver: a Tailwind upgrade must rerun `npm test -w @matcha/client`, whose lint tests fail if it changes.
- `@playwright/test` stays on 1.65.1, whose Firefox build 1572 crashes intermittently under axe on `aria-labelledby` (Mozilla bug 2090055, microsoft/playwright#43967); the fix, Firefox build 1575 (microsoft/playwright#43982), ships only in the 1.66 alphas. The `design-firefox-*` projects are disabled until the stable 1.66 ships, tracked in issue #56.
