#!/usr/bin/env bash
# Installed as /opt/matcha/backup.sh and run daily by matcha-backup.timer.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

readonly BACKUPS="data/backups"
readonly RETENTION_DAYS=7

file="$BACKUPS/daily-$(date +%F).sql.gz"
mkdir -p "$BACKUPS"
docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip >"$file.partial"
gzip -dc "$file.partial" | tail -n 5 | grep -q 'PostgreSQL database dump complete' || { rm -f "$file.partial"; echo "Incomplete dump" >&2; exit 1; }
mv "$file.partial" "$file"
find "$BACKUPS" -name 'daily-*.sql.gz' -mtime +$((RETENTION_DAYS - 1)) -delete
echo "Backup written to $file"

heartbeat="$(sed -n 's/^BACKUP_HEARTBEAT_URL=//p' .env)"
if [[ -n "$heartbeat" ]]; then
	curl --fail --silent --show-error --max-time 10 --retry 3 "$heartbeat" >/dev/null
fi
