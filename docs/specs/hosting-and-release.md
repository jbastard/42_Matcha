# Hosting and release

How Matcha runs on the OVH VPS (Debian 13, 4 vCPU, 7.6 GiB RAM, Docker + Compose, shared with Blackjack) and how a pushed tag becomes a deployment. The serving model follows ADR 0007 and the edge proxy ADR 0009; the process model follows ADR 0005; migrations follow ADR 0003. Steps only a human can perform run through the wizard `deploy/wizard.sh` (`mattpocock-skills:wizard`), started from the repository root on the operator's machine.

## Topology

- **`traefik` stack** (`/opt/traefik`, root, in place since 2026-11-30): `traefik:v3.7` publishing 80/tcp, 443/tcp and 443/udp (HTTP/3), Docker provider with `exposedbydefault=false` on the external network `proxy`, Let's Encrypt over HTTP-01 stored in the `traefik_letsencrypt` volume (never treated as a cache), HTTP to HTTPS redirect, no compression middleware. Logging json-file 10 MB x 5. A reference copy lives in this repo at `deploy/traefik/compose.yml` (R-GEN-12); changes are applied to the host by hand through the wizard, never by Matcha's deploy.
- **`matcha` stack** (`/opt/matcha`, user `matcha`): publishes no port.
  - `app`: `ghcr.io/jbastard/matcha-app:X.Y.Z`, one Node process serving `/api`, `/ws` and the SPA build (R-GEN-07 built-in server). On networks `proxy` and the stack's default network, with labels `traefik.enable=true`, a router `matcha` on `Host(\`matcha.dishaah.fr\`)` and entrypoint `websecure`, service port 3000. Express trusts exactly one proxy hop (`trust proxy` set to 1) so that `req.ip` is the client address. Health check on `GET /health`, which answers `{ "status": "ok", "version": "X.Y.Z" }` with the version baked into the image, or 503 with `"status": "error"` when the database does not answer (`docs/specs/monitoring.md`). Security headers and response compression (`compression` middleware) set by Express.
  - `migrate`: same image, runs the forward-only migrations and exits; `app` depends on it with `service_completed_successfully`.
  - `db`: `postgis/postgis` pinned to PostgreSQL 18, default network only.
- **Blackjack** (already behind Traefik): unchanged images; a host-side `/opt/blackjack/compose.override.yml` and `Caddyfile.proxy` make its web Caddy listen on `:80`, drop its published ports and join `proxy` with a `gamble.dishaah.fr` router. Its `deploy.sh` runs a plain `docker compose up`, so the override survives its releases.
- **DNS** (OVH): `matcha.dishaah.fr` A `151.80.233.236` and AAAA `2001:41d0:305:2100::7a51`.
- **Firewall**: ufw is active, default deny incoming, allowing 22, 80 and 443/tcp. Ports published by Docker bypass ufw (Docker writes its own rules), so 443/udp works without a ufw rule; host-networked services do not.
- **Calls bonus**: a host-networked coturn service `turn` in the `matcha` stack, listening on 3478 (tcp/udp) with the UDP relay range 49160-49200, each opened by a ufw rule; no 5349 (`docs/specs/calls.md`, ADR 0010).

## Files and data on the VPS

```
/opt/matcha/
  deploy.sh          from deploy/deploy.sh, target of the forced deploy key
  backup.sh          from deploy/backup.sh, run by matcha-backup.timer (deploy/systemd/)
  common.sh          from deploy/common.sh, .env reader and checked pg_dump shared by both scripts
  compose.yml        extracted from the deployed image
  .env               production secrets, chmod 600, owner matcha (R-GEN-11)
  data/postgres/     bind mount, database files
  data/uploads/      bind mount, re-encoded photos
  data/backups/      daily pg_dump and pre-deploy dumps
```

- The repo holds `.env.example` with no secret (see `docs/specs/local-development.md`). The `.env` also holds `IMAGE_TAG` and `APP_UID`/`APP_GID`, rewritten by `deploy.sh` for the tag.
- Memory: no swap on the host (about 6.5 GiB available once Valheim left); `mem_limit` of 1 GiB for `db`, 512 MiB for `app`, 256 MiB for `migrate`.
- Logging: json-file, 10 MB x 5, as Blackjack.

## Release flow

0. A CI workflow runs the checks on every push to `main`; a release is cut only from a `main` commit whose CI is green.
1. A `vX.Y.Z` tag is pushed. The workflow (`on: push: tags: ['v*']`, one deploy at a time via `concurrency`) runs the CI checks, builds `matcha-app` and pushes it to GHCR as `X.Y.Z`. The image embeds the production `compose.yml` at `/deploy/compose.yml`.
2. The deploy job, in a GitHub Environment `production` restricted to `v*` tags, SSHes as `matcha` with a key forced to `/opt/matcha/deploy.sh` and sends `deploy vX.Y.Z`.
3. `deploy.sh` (same shape as Blackjack's, accepts only `deploy <vX.Y.Z>` and `status`):
   - pulls the image and extracts `compose.yml`, keeping the previous one;
   - writes a `pg_dump` to `data/backups/pre-<tag>.sql.gz`;
   - sets `IMAGE_TAG` and runs `docker compose up -d --remove-orphans --wait`;
   - on failure (migration error or failed health check) restores the previous `compose.yml` and tag and starts again; then prunes images.

## Rollback

- Rolling back is redeploying the previous tag: the release workflow also accepts `workflow_dispatch`, run with the tag as ref (`gh workflow run release.yml --ref vX.Y.Z`), so the `production` Environment restriction to `v*` still holds; the build is skipped when `matcha-app:X.Y.Z` already exists on GHCR. The faulty tag is never deleted. Migrations are never reversed: each one stays compatible with the previous image (expand, then contract in a later release).
- A migration that damages data is repaired by hand from the pre-deploy dump.

## Release skill

Cutting a release goes through a project skill, `.claude/skills/release/SKILL.md`, with `disable-model-invocation: true`: only the user starts it (`/release`), never an agent.

1. **Checks**, each one blocking: current branch is `main`; working tree clean; local `main` equals `origin/main` after a fetch; the `main` CI run for HEAD is green; the target tag does not exist yet.
2. **Version**: semver in the `v0.Y.Z` series until the mandatory part is ready for the defense, which is `v1.0.0`; the first release is `v0.1.0`. Minor for a feature, patch for a fix. The skill reads the commits and migrations since the last tag, proposes the bump with its reason, and the user confirms or corrects it. No commit convention is required.
3. **Migrations**: the skill lists the migrations added since the last tag and flags destructive operations by heuristic (`DROP`, `RENAME`, `ALTER ... TYPE`, `SET NOT NULL`, `ADD ... NOT NULL` without `DEFAULT`). Each flagged migration needs the user's explicit confirmation that it keeps the previous image working; nothing flagged, nothing asked.
4. **Notes and tag**: the skill drafts release notes from the commits since the last tag, with a section listing the migrations, and uses them as the message of an annotated tag, which it pushes.
5. **Report**: it follows the tag's workflow run (`gh run watch`), then reads `https://matcha.dishaah.fr/health` and compares `version` with the tag, which also detects an automatic rollback by `deploy.sh`. On success it creates the GitHub Release from the same notes (`gh release create`).
6. **Rollback**: when the run fails, the version does not match, or the user reports a problem afterwards, the skill offers to redeploy the previous tag through `workflow_dispatch` (see Rollback) and does so only after the user confirms.

## Backups

- Daily `pg_dump` into `data/backups`, kept 7 days, run by a system timer `matcha-backup.timer` whose service has `User=matcha`, as Blackjack's `blackjack-backup.timer` (04:30). Matcha's runs at a different time and pings `BACKUP_HEARTBEAT_URL` after a successful dump (`docs/specs/monitoring.md`).
- A second restricted SSH key pulls `data/backups` and `data/uploads` off the host with `rrsync` in read-only mode.

## Secrets and access

- User `matcha` in the `docker` group, which is root-equivalent; accepted as for `blackjack`.
- GHCR packages are public (the repository is), so the VPS needs no registry token.
- GitHub holds only the deploy key, host, user and `known_hosts`, scoped to the `production` Environment. The Environment variable `DEPLOY_KEY_PUBLIC` holds the public half of the deploy key; only the wizard reads it, to detect an interrupted rotation.
- Rotating the deploy key goes through the wizard: the new key is authorized next to the current one, stored in GitHub, then the older key is removed from the host.

## Human-only steps (wizard input)

`deploy/wizard.sh` covers steps 2 to 7 and the backup timer of step 8. It opens with a read-only scan of the host, skips the stages already done, and checks each stage before the next.

1. Done on 2026-11-30: Valheim removed, `proxy` network and `/opt/traefik` created, Blackjack moved behind Traefik, `gamble.dishaah.fr` serving a Traefik certificate.
2. Reboot the host if `/var/run/reboot-required` exists (unattended upgrades never reboot it).
3. Create user `matcha` (docker group), `/opt/matcha` and `data/` directories, install `deploy.sh`; add `matcha` to sshd `AllowUsers`, which lists the users allowed to log in.
4. Generate the deploy key (forced command) and the backup key (`rrsync -ro`); store the deploy key, host, user and `known_hosts` in the `production` Environment.
5. Write `/opt/matcha/.env` from `.env.example`.
6. Add the `matcha.dishaah.fr` A and AAAA records.
7. Push the first tag; make the GHCR package public after its first publish; check the certificate and `/health`.
8. Install the daily backup timer; seed the 500+ profiles (R-GEN-06).
9. Set up monitoring as listed in `docs/specs/monitoring.md`.
