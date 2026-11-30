# Monitoring

How the dev learns that Matcha or its host is unhealthy. It builds on `docs/specs/hosting-and-release.md` (topology, backups, `deploy.sh`) and ADR 0009 (Traefik edge). It uses no resident monitoring daemon: the VPS is shared with Blackjack and has no swap.

## Signals

| Signal | Failure condition | Checked by |
|---|---|---|
| Matcha is up | `GET https://matcha.dishaah.fr/health` answers anything other than 200 | Better Stack HTTP monitor |
| Certificate | the certificate served for `matcha.dishaah.fr` expires in under 14 days, or does not name `matcha.dishaah.fr` (Traefik serving its default certificate) | host script |
| Daily backup | the newest daily dump in `data/backups` is older than 26 h or empty | host script and backup heartbeat |
| Disk | the root filesystem is 85 % full or more | host script |
| Memory | `MemAvailable` is under 10 % of `MemTotal` | host script |
| Pending reboot | `/var/run/reboot-required` has existed for more than 7 days (file mtime) | host script |
| App container | `app` is not `healthy`, or its restart count rose since the previous run | host script |
| TURN server | the `turn` container is not running, or nothing listens on 3478/udp; skipped until the calls bonus is built (`docs/specs/calls.md`) | host script |
| 42 OAuth secret | once a day, 42 rejects the client secret or its `secret_valid_until` is under 7 days away; skipped when 42 login is disabled (`docs/specs/oauth.md`) | host script |

Disk, memory and reboot cover the whole host; the application signals cover Matcha only. Blackjack has no probe of its own; Traefik is covered by the HTTP monitor, which goes through it. Out of scope: application metrics, dashboards, log retention beyond Docker's json-file rotation, and the `rrsync` pull of backups to the dev's machine, which is checked by hand before the defense.

## `/health`

`GET /health` runs `SELECT 1` with a 1 s timeout. It answers 200 `{ "status": "ok", "version": "X.Y.Z" }` when the query succeeds and 503 `{ "status": "error", "version": "X.Y.Z" }` otherwise. The HTTP monitor reads only the status code. The Compose health check uses the same route, so `deploy.sh` (`up --wait`) also fails, and rolls back, when the database is unreachable.

## External service

One Better Stack account on the free plan, alerting by email to an address kept only in that account. It holds three of the ten free monitors and heartbeats:

- **HTTP monitor** on `/health`, every 3 min. It alerts after two consecutive failures if the free plan allows a confirmation period, otherwise on the first failure. It notifies the recovery.
- **`matcha-monitor` heartbeat**: period 10 min, grace 20 min.
- **`matcha-backup` heartbeat**: period 1 day, grace 2 h, pinged by the backup service after a successful dump.

Each incident alerts once, with no repetition. The host cannot send mail itself (exim4 is local-only), so every alert leaves from Better Stack.

## Host script

- `deploy/monitor.sh` in the repo, installed as `/opt/matcha/monitor.sh`.
- Run every 10 min by the system units `matcha-monitor.timer` and `matcha-monitor.service` (`User=matcha`, `Type=oneshot`), as for the backup timer.
- It runs every check of the table above and pings `MONITOR_HEARTBEAT_URL` only when all of them pass. Each failing check is written as one line to the journal (`journalctl -u matcha-monitor`). An alert therefore reads "heartbeat missing", and the reason is found over SSH.
- `deploy.sh status` also runs the checks and prints their result.
- It needs no sudo: `df`, `/proc/meminfo`, `stat` on `reboot-required`, `docker inspect` (user `matcha` is in the `docker` group) and `openssl s_client` against `matcha.dishaah.fr:443`. The last restart count it saw is kept in `/opt/matcha/data/monitor/`.
- The backup service pings `BACKUP_HEARTBEAT_URL` after a non-empty dump has been written.

## Configuration

Added to `/opt/matcha/.env` (R-GEN-11) and declared empty in `.env.example`:

| Variable | Secret | Purpose |
|---|---|---|
| `MONITOR_HEARTBEAT_URL` | yes | Better Stack heartbeat pinged by `monitor.sh` |
| `BACKUP_HEARTBEAT_URL` | yes | Better Stack heartbeat pinged after the daily dump |

Both are empty in development, where the script and the ping are skipped.

## Human-only steps (wizard input)

1. Create the Better Stack account on the free plan with the alert email address. Check whether a confirmation period ("two failures before alerting") is available on the free plan.
2. Create the HTTP monitor on `https://matcha.dishaah.fr/health` and the two heartbeats with the periods and grace times above.
3. Write both heartbeat URLs to `/opt/matcha/.env`.
4. Install `monitor.sh` and the `matcha-monitor` units, then enable the timer.
5. Check each alert once: stop `app`, then start it again, to see the HTTP alert and its recovery.
