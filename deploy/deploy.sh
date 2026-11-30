#!/usr/bin/env bash
# Installed as /opt/matcha/deploy.sh. The CI deploy key is forced to run this script,
# so it must only ever accept the commands below.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"

readonly IMAGE="ghcr.io/jbastard/matcha-app"
readonly TAG_PATTERN='^v[0-9]+\.[0-9]+\.[0-9]+$'

usage() {
	echo "usage: deploy <vX.Y.Z> | status" >&2
	exit 64
}

current_version() {
	sed -n 's/^IMAGE_TAG=//p' .env
}

set_var() {
	if grep -q "^$1=" .env; then
		sed -i "s/^$1=.*/$1=$2/" .env
	else
		echo "$1=$2" >>.env
	fi
}

start() {
	docker compose up -d --remove-orphans --wait --wait-timeout 120
}

dump_database() {
	local tag="$1"
	[[ -f compose.yml ]] || return 0
	docker compose ps --status running --services | grep -qx db || return 0
	mkdir -p data/backups
	docker compose exec -T db sh -c 'pg_dump -U "$POSTGRES_USER" "$POSTGRES_DB"' | gzip >"data/backups/pre-$tag.sql.gz"
}

deploy() {
	local tag="$1" version="${1#v}" previous
	previous="$(current_version)"
	docker pull --quiet "$IMAGE:$version"
	docker run --rm --entrypoint cat "$IMAGE:$version" /deploy/compose.yml >compose.yml.new
	dump_database "$tag"
	cp compose.yml compose.yml.previous 2>/dev/null || true
	mv compose.yml.new compose.yml
	set_var IMAGE_TAG "$version"
	set_var APP_UID "$(id -u)"
	set_var APP_GID "$(id -g)"
	if start; then
		docker image prune --force >/dev/null
		echo "Deployed $tag"
		return
	fi
	echo "Deployment of $tag failed its migration or health check" >&2
	if [[ -n "$previous" && -f compose.yml.previous ]]; then
		mv compose.yml.previous compose.yml
		set_var IMAGE_TAG "$previous"
		start && echo "Rolled back to v$previous" >&2
	fi
	exit 1
}

read -r command tag extra <<<"${SSH_ORIGINAL_COMMAND:-$*}" || true
case "${command:-}" in
deploy)
	[[ "${tag:-}" =~ $TAG_PATTERN && -z "${extra:-}" ]] || usage
	deploy "$tag"
	;;
status)
	[[ -z "${tag:-}" ]] || usage
	echo "Deployed version: $(current_version)"
	docker compose ps
	;;
*)
	usage
	;;
esac
