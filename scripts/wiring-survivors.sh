#!/usr/bin/env bash
# Names the changed lines that could be removed with every test green.
#
# `mutate-changed.sh` picks its files by suffix, so a component, a service or a
# query with no test at all reached the reviewer. See
# docs/dantotsus/a-line-could-go-with-every-test-green.md.
#
# In every TypeScript file changed since the base, whatever its name, each
# statement, property, JSX attribute, nested element and call chained on another
# that holds a changed line disappears in turn, each value and list item becomes
# `undefined`, each list a loop reads becomes empty, and each condition turns true
# then false, while the tests that reach it run. A file under `apps/<app>/api/` runs against the app's local
# Postgres too, one cut at a time.
#
# It prints each cut that left the tests green, then what it did not grade: a
# cut that timed out, a file that is not TypeScript, a file no test imports, and
# each changed line no cut removes, such as the head of a `switch`. It
# exits 1 when a cut went unnoticed or could not be graded. A line no cut removes
# leaves the exit code alone.
#
# Usage: scripts/wiring-survivors.sh <base-ref> [<path>...]

set -euo pipefail

: "${1:?usage: scripts/wiring-survivors.sh <base-ref> [<path>...]}"
base="$1"
shift
for scope in "$@"; do
  [ -e "$scope" ] || { echo "[wiring-survivors] no path $scope from the root" >&2; exit 2; }
done
exec node "$(dirname "${BASH_SOURCE[0]}")/wiring-survivors.ts" "$base" "$@"
