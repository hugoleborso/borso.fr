#!/usr/bin/env bash
# Start and stop one app's local server without touching anyone else's.
#
#   scripts/dev-server.sh start <app> [--built]   prints the site URL once site and API answer
#   scripts/dev-server.sh stop  <app>             stops that server and every child it started
#
# Agents share this machine, and a server started with `pnpm dev &` could only be
# stopped by a name pattern. This script starts it as the leader of its own
# process group and keeps that id, so `stop` kills exactly its group.
# A checkout has one server per app. A git worktree has API ports of its own,
# derived from its path as its local database is (scripts/local-postgres.sh), so
# two agents share neither rows nor code. A start first stops the servers whose
# worktree is gone, which kept the usual ports. --built serves the production build:
# one page is a few files instead of a request per module, the service worker
# runs, and an edit reloads nothing.
#
# See docs/dantotsus/the-dev-server-nobody-could-stop.md.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STATE_DIR="${TMPDIR:-/tmp}/borso-dev-servers"
START_TIMEOUT_SECONDS=180

usage() {
  echo "usage: scripts/dev-server.sh start <app> [--built] | stop <app>" >&2
  exit 2
}

if [[ "${1:-}" == --help ]]; then
  sed -n '2,/^set -euo pipefail$/{/^set /d;s/^# \{0,1\}//;p;}' "$0" | sed '/^  scripts\//d' | cat -s
  exit 0
fi

[[ $# -ge 2 ]] || usage
ACTION="$1"
APP="$2"
LABEL="$(basename "$REPO_ROOT")"
COMMAND='pnpm dev'
if [[ "$ACTION $#" == 'start 3' && "$3" == --built ]]; then
  # The usual port of the site is the one its passkeys are signed for.
  SITE="pnpm preview --port $(sed -nE 's/.*(LOCAL_SITE_PORT = |port: )([0-9]+).*/\2/p' "$REPO_ROOT/apps/$APP/vite.config.ts" | head -1)"
  COMMAND="pnpm build && $SITE"
  [[ ! -d "$REPO_ROOT/apps/$APP/api" ]] ||
    COMMAND="pnpm build && pnpm dev:db && pnpm exec concurrently -k -n api,site 'pnpm dev:api' '$SITE'"
elif [[ $# -ne 2 ]]; then
  usage
fi
[[ -f "$REPO_ROOT/apps/$APP/package.json" ]] || {
  echo "[dev-server] no app named $APP: ls -d apps/*/" >&2
  exit 2
}

if [[ -f "$REPO_ROOT/.git" ]]; then
  PORT=$((20000 + $(printf '%s' "$REPO_ROOT/$APP" | cksum | cut -d' ' -f1) % 5000 * 2))
  export PORT SOCKET_PORT=$((PORT + 1))
fi

mkdir -p "$STATE_DIR"
GROUP_FILE="$STATE_DIR/$APP.$LABEL.pgid"
LOG_FILE="$STATE_DIR/$APP.$LABEL.log"

running_group() {
  [[ -f "$GROUP_FILE" ]] || return 1
  local group
  group="$(cat "$GROUP_FILE")"
  kill -0 -- "-$group" 2>/dev/null || return 1
  echo "$group"
}

site_url() {
  grep -aoE 'Local:[[:space:]]+http://localhost:[0-9]+/' "$LOG_FILE" 2>/dev/null |
    tail -1 | grep -oE 'http://localhost:[0-9]+/'
}

api_answers() {
  [[ ! -d "$REPO_ROOT/apps/$APP/api" ]] ||
    grep -aqE '^\[api\] .*listening on http' "$LOG_FILE"
}

case "$ACTION" in
  start)
    for file in "$STATE_DIR"/*.pgid; do
      [[ "$(readlink "/proc/$(cat "$file")/cwd")" != *' (deleted)' ]] || { kill -- "-$(cat "$file")" || true; rm -f "$file"; }
    done 2>/dev/null
    if running_group >/dev/null; then
      [[ "$(head -1 "$LOG_FILE")" == "$COMMAND" ]] || {
        echo "[dev-server] $APP ($LABEL) runs as \`$(head -1 "$LOG_FILE")\`. Stop it first." >&2
        exit 1
      }
      echo "[dev-server] $APP ($LABEL) already runs, log $LOG_FILE. Its seed loaded when it started, so stop then start to load a changed seed." >&2
    else
      rm -f "$GROUP_FILE"
      printf '%s\n' "$COMMAND" >"$LOG_FILE"
      set -m
      bash -c 'cd "$1" && eval "$2"' _ "$REPO_ROOT/apps/$APP" "$COMMAND" >>"$LOG_FILE" 2>&1 </dev/null &
      set +m
      echo "$!" >"$GROUP_FILE"
    fi
    for ((second = 0; second < START_TIMEOUT_SECONDS; second++)); do
      site_url >/dev/null && api_answers && break
      running_group >/dev/null || {
        echo "[dev-server] $APP exited before it answered. Log:" >&2
        tail -20 "$LOG_FILE" >&2
        exit 1
      }
      sleep 1
    done
    grep -aE '^\[dev:db\]' "$LOG_FILE" >&2 || true
    grep -aE '^\[api\] \[dev:api\]' "$LOG_FILE" | sed 's/^\[api\] //' | awk '!seen[$0]++' >&2 || true
    { api_answers && site_url; } || {
      echo "[dev-server] $APP did not answer within ${START_TIMEOUT_SECONDS}s, log $LOG_FILE" >&2
      exit 1
    }
    ;;
  stop)
    if group="$(running_group)"; then
      kill -- "-$group"
      echo "[dev-server] stopped $APP ($LABEL), process group $group" >&2
    else
      echo "[dev-server] $APP ($LABEL) was not running" >&2
    fi
    rm -f "$GROUP_FILE"
    ;;
  *) usage ;;
esac
