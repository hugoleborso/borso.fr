#!/usr/bin/env bash
# Start and stop one app's dev server without touching anyone else's.
#
#   scripts/dev-server.sh start <app> [--as <label>]   prints the site URL once site and API answer
#   scripts/dev-server.sh stop  <app> [--as <label>]   stops that server and every child it started
#
# Agents share this machine. A server started with `pnpm dev &` shares the
# caller's process group, so the only way left to stop it was a name pattern,
# and `scripts/hooks/checks/no-broad-kill.core.ts` refused that 86 times across the archived
# friction logs by 2026-11-16. This script starts the server as the leader of
# its own process group and keeps that id, so `stop` kills exactly its group.
# A label tells two agents running the same app apart. In the same checkout the
# second one gets its own site on the API already running. In another checkout it
# gets a whole app: a git worktree has API ports of its own, derived from its
# path as its local database is (scripts/local-postgres.sh). Without --as, the
# label is the checkout's folder name.
#
# See docs/dantotsus/the-dev-server-nobody-could-stop.md.

set -euo pipefail

REPO_ROOT="$(cd "$(dirname "$0")/.." && pwd)"
STATE_DIR="${TMPDIR:-/tmp}/borso-dev-servers"
START_TIMEOUT_SECONDS=180
SITE_ALONE='pnpm dev:site'

usage() {
  echo "usage: scripts/dev-server.sh start|stop <app> [--as <label>]" >&2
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
if [[ $# -eq 4 && "$3" == "--as" ]]; then LABEL="$4"; elif [[ $# -ne 2 ]]; then usage; fi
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
  grep -aoE 'Local:[[:space:]]+http://localhost:[0-9]+/' "${1:-$LOG_FILE}" 2>/dev/null |
    tail -1 | grep -oE 'http://localhost:[0-9]+/'
}

serves_site_alone() {
  grep -aqx "$SITE_ALONE" "$1"
}

started_from_this_checkout() {
  grep -aqx "checkout $REPO_ROOT" "$1"
}

api_answers() {
  [[ ! -d "$REPO_ROOT/apps/$APP/api" ]] ||
    grep -aqE '^\[api\] .*listening on http' "${WHOLE_APP_LOG:-$LOG_FILE}"
}

case "$ACTION" in
  start)
    command='pnpm dev'
    for other in "$STATE_DIR/$APP".*.pgid; do
      [[ -d "$REPO_ROOT/apps/$APP/api" && "$other" != "$GROUP_FILE" ]] && GROUP_FILE="$other" running_group >/dev/null || continue
      serves_site_alone "${other%.pgid}.log" && continue
      started_from_this_checkout "${other%.pgid}.log" || continue
      command="$SITE_ALONE"
      WHOLE_APP_LOG="${other%.pgid}.log"
      for ((waited = 0; waited < START_TIMEOUT_SECONDS; waited++)); do
        site_url "$WHOLE_APP_LOG" >/dev/null || ! GROUP_FILE="$other" running_group >/dev/null && break
        sleep 1
      done
      echo "[dev-server] $APP already runs at $(site_url "${other%.pgid}.log"), from this checkout. This starts a second site on that API. A passkey made there works on that first site only." >&2
      grep -aE '^\[dev:db\]' "${other%.pgid}.log" >&2 || true
    done
    if group="$(running_group)" && [[ "$(head -1 "$LOG_FILE")" != "$command" ]]; then
      echo "[dev-server] the server whose API $APP ($LABEL) used has stopped, so this starts the whole app." >&2
      kill -- "-$group"
    fi
    if [[ "$(head -1 "$LOG_FILE" 2>/dev/null)" == "$command" ]] && running_group >/dev/null; then
      echo "[dev-server] $APP ($LABEL) already runs, log $LOG_FILE. Its seed loaded when it started, so stop then start to load a changed seed." >&2
    else
      rm -f "$GROUP_FILE"
      printf '%s\ncheckout %s\n' "$command" "$REPO_ROOT" >"$LOG_FILE"
      set -m
      bash -c 'cd "$1" && exec $2' _ "$REPO_ROOT/apps/$APP" "$command" >>"$LOG_FILE" 2>&1 </dev/null &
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
