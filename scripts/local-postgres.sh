#!/usr/bin/env bash
# Boot a sandbox-owned Postgres for any borso app that wants a real
# Postgres (Drizzle / postgres-js) without Docker.
#
# Why this exists: testcontainers needs a Docker daemon, which the
# claude.ai/code sandbox doesn't ship. This script uses the system
# `/usr/lib/postgresql/16/bin/initdb` + `pg_ctl` to spin up a private
# cluster under `/tmp/borso-pg-<app>` on a per-app port, with trust auth
# and a `<app>_test_<checkout>` database pre-created, one per git checkout.
#
# Reusability contract (for the next app):
#   1. Add a `pretest` script that calls `scripts/local-postgres.sh start
#      <app-slug>` and prints `DATABASE_URL`.
#   2. The vitest `globalSetup` reads `DATABASE_URL` from the env — if
#      set, it skips testcontainers and uses the existing Postgres.
#   3. CI on GitHub Actions keeps using a `services: postgres:` block
#      that also exposes `DATABASE_URL`; the globalSetup uses the same
#      branch.
#
# Subcommands:
#   start <app-slug> [purpose]  init + start cluster, create
#                        `<app>_<purpose>_<checkout>` db, print DATABASE_URL to
#                        stdout. Idempotent. `purpose` defaults to
#                        `test`; a dev server passes `dev` so the test
#                        harness, which drops the whole `public` schema
#                        before replaying the migrations, cannot reach
#                        the database a dev server is reading.
#   stop  <app-slug>     stop the cluster (cluster files kept).
#   wipe  <app-slug>     stop + rm -rf the cluster data dir.
#   url   <app-slug> [purpose]  just print the DATABASE_URL (cluster
#                        must run).

set -euo pipefail

PG_VERSION="${PG_VERSION:-16}"
PG_BIN="/usr/lib/postgresql/${PG_VERSION}/bin"
PG_USER_OS="postgres"
PG_USER_DB="lastloop"   # Same role for every app; the schema is the app's database.

usage() {
  cat >&2 <<EOF
usage: $0 <start|stop|wipe|url> <app-slug> [purpose]

start <app> [purpose]   init + start a private Postgres cluster, print
              DATABASE_URL. Hashes the app slug to pick a stable port in
              [50000, 65000). One cluster per app, one database per
              purpose and checkout: \`test\` (the default) is the harness's to drop,
              \`dev\` is a dev server's to keep.
stop  <app>   stop the cluster (kept on disk; restart is fast).
wipe  <app>   stop and rm -rf the cluster data dir.
url   <app> [purpose]   just echo DATABASE_URL (cluster must be running).
EOF
  exit 64
}

require_app_slug() {
  if [ -z "${1:-}" ]; then usage; fi
}

resolve_paths() {
  APP_SLUG="$1"
  DB_PURPOSE="${2:-test}"
  PG_HOME="/tmp/borso-pg-${APP_SLUG}"
  PG_LOG="/tmp/borso-pg-${APP_SLUG}.log"
  # Stable port derived from the app slug — same app → same port across runs,
  # different apps → different ports (no cross-app interference). The range
  # sits above Linux's ephemeral ports (32768-60999), so a client socket left
  # in TIME_WAIT by one app's run never holds another app's port.
  PORT_BASE=61000
  PORT_RANGE=4000
  HASH=$(printf '%s' "$APP_SLUG" | cksum | awk '{print $1}')
  PG_PORT=$(( PORT_BASE + (HASH % PORT_RANGE) ))
  # One database per checkout, not per app. Parallel agents each run in their
  # own git worktree, and with one `<app>_test` database between them every
  # back-e2e run truncated and re-migrated the tables another run was using:
  # four agents of one weekend saw 49 to 76 tests fail on duplicate app_config
  # rows and missing relations that a rerun alone did not reproduce. The
  # cluster stays shared, so the port and the start-up cost do not multiply.
  # See docs/dantotsus/four-worktrees-one-test-database.md.
  CHECKOUT_ROOT=$(git rev-parse --show-toplevel 2>/dev/null || pwd -P)
  CHECKOUT_KEY=$(printf '%s' "$CHECKOUT_ROOT" | cksum | awk '{print $1}')
  DB_NAME="${APP_SLUG//-/_}_${DB_PURPOSE}_${CHECKOUT_KEY}"
}

ensure_pg_installed() {
  if [ ! -x "${PG_BIN}/initdb" ]; then
    echo "fatal: ${PG_BIN}/initdb is missing. Install postgresql-${PG_VERSION} (apt-get install postgresql)." >&2
    exit 70
  fi
}

run_as_postgres() {
  # initdb / pg_ctl refuse to run as root. We `su postgres` (the system
  # role created by the apt package) to invoke them, even when we're the
  # owner of the host's filesystem.
  #
  # `9>&-` closes the lockfile FD inherited from cmd_start's subshell so
  # the postgres daemon (forked by pg_ctl) doesn't inherit it — otherwise
  # the daemon would hold the lock for its entire lifetime and no other
  # process could ever acquire it.
  if [ "$(id -u)" -eq 0 ]; then
    su -s /bin/sh "${PG_USER_OS}" -c "$1" 9>&-
  else
    sh -c "$1" 9>&-
  fi
}

is_running() {
  run_as_postgres "${PG_BIN}/pg_ctl -D '${PG_HOME}' status" >/dev/null 2>&1
}

cmd_start() {
  ensure_pg_installed
  # Mutex around init+start so two concurrent callers (e.g. `pnpm dev`'s
  # dev:db and dev:api launched in parallel by concurrently) can't race
  # each other into a half-initialised data dir. The whole critical
  # section runs in a subshell whose FD 9 is the lockfile; subshell exit
  # releases the lock automatically. `9>&-` on the run_as_postgres calls
  # prevents the postgres daemon from inheriting (and pinning) the FD.
  (
    flock 9
    if [ ! -f "${PG_HOME}/PG_VERSION" ]; then
      rm -rf "${PG_HOME}"
      mkdir -p "${PG_HOME}"
      chown "${PG_USER_OS}:${PG_USER_OS}" "${PG_HOME}"
      run_as_postgres "${PG_BIN}/initdb -D '${PG_HOME}' -U '${PG_USER_DB}' --auth=trust --no-sync --encoding=UTF8" >/dev/null
    fi

    # A cluster started before PG_PORT moved keeps listening on its old port.
    if is_running && [ "$(sed -n 4p "${PG_HOME}/postmaster.pid")" != "${PG_PORT}" ]; then
      run_as_postgres "${PG_BIN}/pg_ctl -D '${PG_HOME}' -m fast stop" >/dev/null
    fi

    if ! is_running; then
      chown -R "${PG_USER_OS}:${PG_USER_OS}" "${PG_HOME}"
      run_as_postgres "${PG_BIN}/pg_ctl -D '${PG_HOME}' -l '${PG_LOG}' -o '-p ${PG_PORT} -h 127.0.0.1 -F' start" >/dev/null
    fi

    # Wait for readiness (cheap because we hit the local socket).
    for _ in $(seq 1 20); do
      if PGPASSWORD= "${PG_BIN}/psql" -h 127.0.0.1 -p "${PG_PORT}" -U "${PG_USER_DB}" -d postgres -c 'select 1' >/dev/null 2>&1; then
        break
      fi
      sleep 0.2
    done

    if ! PGPASSWORD= "${PG_BIN}/psql" -h 127.0.0.1 -p "${PG_PORT}" -U "${PG_USER_DB}" -d postgres -tAc "select 1 from pg_database where datname='${DB_NAME}'" | grep -q 1; then
      PGPASSWORD= "${PG_BIN}/psql" -h 127.0.0.1 -p "${PG_PORT}" -U "${PG_USER_DB}" -d postgres -c "create database \"${DB_NAME}\"" >/dev/null
    fi
  ) 9>"/tmp/borso-pg-${APP_SLUG}.lock"

  printf 'postgresql://%s@127.0.0.1:%d/%s\n' "${PG_USER_DB}" "${PG_PORT}" "${DB_NAME}"
}

cmd_stop() {
  if is_running; then
    run_as_postgres "${PG_BIN}/pg_ctl -D '${PG_HOME}' stop -m fast" >/dev/null
  fi
}

cmd_wipe() {
  cmd_stop
  rm -rf "${PG_HOME}" "${PG_LOG}"
}

cmd_url() {
  if ! is_running; then
    echo "fatal: Postgres for ${APP_SLUG} is not running. Run \`$0 start ${APP_SLUG}\` first." >&2
    exit 1
  fi
  printf 'postgresql://%s@127.0.0.1:%d/%s\n' "${PG_USER_DB}" "${PG_PORT}" "${DB_NAME}"
}

[ $# -ge 1 ] || usage
SUBCOMMAND="$1"
require_app_slug "${2:-}"
resolve_paths "$2" "${3:-test}"

case "${SUBCOMMAND}" in
  start) cmd_start ;;
  stop)  cmd_stop ;;
  wipe)  cmd_wipe ;;
  url)   cmd_url ;;
  *)     usage ;;
esac
