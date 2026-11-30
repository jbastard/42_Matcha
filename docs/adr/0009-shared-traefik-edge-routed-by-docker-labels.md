---
status: accepted
---

# Shared Traefik edge routed by Docker labels

The host edge that owns ports 80 and 443 is Traefik v3.7 (`/opt/traefik`, root), not the Caddy `edge` stack planned in ADR 0007. It was set up on the VPS on 2026-11-30, when Blackjack was moved behind a shared proxy. Traefik reads routes from Docker labels (`providers.docker`, `exposedbydefault=false`, network `proxy`), terminates TLS with Let's Encrypt over the HTTP-01 challenge, redirects HTTP to HTTPS and serves HTTP/3. The rest of ADR 0007 still holds: Express is the built-in server of R-GEN-07, and no web server sits inside Matcha's own stack.

## Considered Options

- **Caddy `edge` stack with one site block per app** (ADR 0007): every new app means a human edits a shared root-owned file. With Traefik, each app declares its own route in its own Compose file.

## Consequences

- Matcha's route lives in its production `compose.yml` (shipped in the image) as labels on `app`, which joins the external `proxy` network. The edge needs no change to add or move Matcha.
- Traefik mounts the Docker socket read-only. Any container on the host can be exposed by labels, so the `docker` group of the deploying users remains root-equivalent, as before.
- Certificates live in the `traefik_letsencrypt` volume (`acme.json`). Losing it means reissuing every certificate and risks Let's Encrypt rate limits.
- The edge has no compression middleware: Express compresses Matcha's responses itself, so Matcha does not depend on an edge option.
- Traefik adds `X-Forwarded-For`. Express must trust exactly one proxy hop, or every client shares the proxy's IP for rate limiting.
- Blackjack keeps its own Caddy behind Traefik, listening on `:80`, through a host-side `compose.override.yml` and `Caddyfile.proxy`, with no change to its images.
