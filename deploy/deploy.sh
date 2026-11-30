#!/usr/bin/env bash
# The CI deploy key is forced to run this script, so it must only ever accept the commands below.
set -euo pipefail
cd "$(dirname "$(readlink -f "$0")")"
source ./common.sh

readonly IMAGE="ghcr.io/jbastard/matcha-app"
readonly TAG_PATTERN='^v[0-9]+\.[0-9]+\.[0-9]+$'
readonly EX_USAGE=64

usage() {
	echo "usage: deploy <vX.Y.Z> | status" >&2
	exit "$EX_USAGE"
}

current_version() {
	env_var IMAGE_TAG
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

require_running_db() {
	[[ -f compose.yml ]] || return 0
	if ! docker compose ps --status running --services | grep -qx db; then
		echo "db is not running: start it before deploying, so the pre-deploy dump can be taken" >&2
		exit 1
	fi
}

deploy() {
	local tag="$1" version="${1#v}" previous
	previous="$(current_version)"
	require_running_db
	docker pull --quiet "$IMAGE:$version"
	if [[ -f compose.yml ]]; then
		dump_database "data/backups/pre-$tag.sql.gz"
	fi
	docker run --rm --entrypoint cat "$IMAGE:$version" /deploy/compose.yml >compose.yml.new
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
		if start; then
			echo "Rolled back to v$previous" >&2
		fi
	fi
	docker image prune --force >/dev/null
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
