# Dependencies

Every npm dependency of the repository, with its justification against the library admissibility test of ADR 0001: a library is allowed only if it does not (1) validate input against a schema, (2) model users, accounts or authentication flows, or (3) build or abstract SQL queries. Each one installs with no `npm warn` (`docs/specs/testing.md`, Zero server-side warnings). Workspace links (`@matcha/shared`) are not listed.

## Runtime

| Package | Workspace | Purpose | Admissibility |
|---|---|---|---|
| `react` | client | UI library named by the subject (R-GEN-03, ADR 0002) | renders components; no validation, accounts or SQL |
| `react-dom` | client | Renders React into the browser DOM (ADR 0002) | DOM renderer; no validation, accounts or SQL |

## Development

Not shipped in the server image or the client bundle.

| Package | Workspace | Purpose | Admissibility |
|---|---|---|---|
| `typescript` | client, server, shared | `tsc` typechecking only; Node strips types at runtime and Vite builds the client | type checker; no validation, accounts or SQL |
| `@types/node` | server | Node API types for `tsc` | type declarations only |
| `@types/react`, `@types/react-dom` | client | React API types for `tsc` | type declarations only |
| `vite` | client | Dev server with HMR and production build of the SPA (ADR 0002) | bundler; no validation, accounts or SQL |
| `@vitejs/plugin-react` | client | JSX transform and React Fast Refresh for Vite | build plugin; no validation, accounts or SQL |
| `eslint` | client | Lint with `--max-warnings 0` (`docs/specs/ui-stack.md`, R-GEN-01) | static analysis; no validation, accounts or SQL |
| `@eslint/js` | client | ESLint's recommended JavaScript rules | lint rules only |
| `typescript-eslint` | client | Parses TypeScript for ESLint and adds its recommended rules | lint parser and rules only |
| `eslint-plugin-react` | client | `react/no-danger` as an error (`docs/specs/security.md`, No HTML sinks) | lint rules only |
| `globals` | client | Browser global names for ESLint | data list only |

## Version notes

- `typescript` stays on 6.0: `typescript-eslint` 8 supports `<6.1.0`, so TypeScript 7 would fail peer resolution in `npm ci`.
- `eslint-plugin-react` 7.37 declares a peer range up to ESLint 9, and every ESLint 9 release is deprecated, so installing it would print `npm warn deprecated`. The root `package.json` overrides its `eslint` peer to ESLint 10. Only `react/no-danger` is enabled; it reports `dangerouslySetInnerHTML` under ESLint 10.
