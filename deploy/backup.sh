#!/usr/bin/env bash
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
source ./common.sh

readonly BACKUPS="data/backups"
readonly RETENTION_DAYS=7

file="$BACKUPS/daily-$(date +%F).sql.gz"
dump_database "$file"
find "$BACKUPS" -name 'daily-*.sql.gz' -mtime +$((RETENTION_DAYS - 1)) -delete
echo "Backup written to $file"

heartbeat="$(env_var BACKUP_HEARTBEAT_URL)"
if [[ -n "$heartbeat" ]]; then
	curl --fail --silent --show-error --max-time 10 --retry 3 "$heartbeat" >/dev/null
fi
