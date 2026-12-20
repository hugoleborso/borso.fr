#!/usr/bin/env bash
# Adds the `ci` source to a quality-dashboard snapshot.
#
#   scripts/quality/collect-ci-runs.sh <snapshot.json>
#
# Why it exists. The unit suite and CI time rows of the 3S board come from the
# jobs and steps of every recent ci.yml run on a pull request. One job list is
# tens of kilobytes and there are hundreds of runs, so reading them through a
# tool reply would fill a session's context. This writes them straight to
# files and merges them into the snapshot, in the shape the builder's schema
# asks for.
#
# What it gives the caller. A snapshot whose `ci` key is filled, or a message
# saying which runs are still missing. GitHub answers some job lists with a
# 502, and a failed run leaves no file, so a second call fetches only what is
# missing. When the list of runs itself cannot be read, record the error under
# `ci` as an unavailable source.
set -euo pipefail

header() {
  sed -n '2,/^set -euo pipefail$/{/^set /d;s/^# \{0,1\}//;p;}' "$0"
}

if [ "${1:-}" = --help ]; then
  header | sed '/^  scripts\//d' | cat -s
  exit 0
fi

[ "$#" -eq 1 ] && [ -f "$1" ] || {
  header | sed -n '/^  scripts\//p' >&2
  exit 2
}

REPOSITORY='hugoleborso/borso.fr'
WEEKS_OF_HISTORY=8
PARALLEL_FETCHES=8
snapshot="$1"
runs_directory="$(dirname "$snapshot")/ci-runs"
mkdir -p "$runs_directory"

since=$(date -u -d "$WEEKS_OF_HISTORY weeks ago" +%F)
run_list=$(gh api --paginate \
  "repos/$REPOSITORY/actions/workflows/ci.yml/runs?event=pull_request&status=completed&per_page=100&created=>=$since" \
  --jq '.workflow_runs[] | "\(.id) \(.created_at) \(.event)"')

# One file per run, written only when its job list was read whole.
fetch_status=0
printf '%s\n' "$run_list" |
  DIR="$runs_directory" REPOSITORY="$REPOSITORY" xargs -r -P "$PARALLEL_FETCHES" -L 1 sh -c '
    test -s "$DIR/$0.json" ||
      gh api "repos/$REPOSITORY/actions/runs/$0/jobs?per_page=100" \
        --jq "{id: $0, createdAt: \"$1\", event: \"$2\", jobs: [.jobs[] | {name, conclusion, startedAt: .started_at, completedAt: .completed_at, steps: [(.steps // [])[] | {name, conclusion, startedAt: .started_at, completedAt: .completed_at}]}]}" \
        > "$DIR/$0.json" ||
      { rm -f "$DIR/$0.json"; exit 1; }' || fetch_status=$?

expected=$(printf '%s\n' "$run_list" | grep -c . || true)
fetched=$(find "$runs_directory" -name '*.json' | wc -l)
if [ "$fetch_status" -ne 0 ]; then
  echo "[collect-ci-runs] $fetched of $expected runs read. Run the same command again: it fetches only the missing ones." >&2
  exit 1
fi

merged=$(mktemp)
trap 'rm -f "$merged"' EXIT
find "$runs_directory" -name '*.json' -exec cat {} + |
  jq -s '{runs: .}' |
  jq --slurpfile ci /dev/stdin '.ci = $ci[0]' "$snapshot" > "$merged"
mv "$merged" "$snapshot"
trap - EXIT
echo "[collect-ci-runs] $fetched runs written under ci in $snapshot"
