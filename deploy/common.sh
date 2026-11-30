#!/usr/bin/env bash
env_var() {
	sed -n "s/^$1=//p" .env
}

dump_database() (
	set -euo pipefail
	local file="$1"
	trap 'rm -f "$file.partial"' EXIT
	mkdir -p "$(dirname "$file")"
	docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip >"$file.partial"
	if ! gzip -dc "$file.partial" | tail -n 5 | grep -q 'PostgreSQL database dump complete'; then
		echo "Incomplete dump: $file" >&2
		exit 1
	fi
	mv "$file.partial" "$file"
)
