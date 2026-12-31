#!/usr/bin/env bash
# An application's tests that need no database, with the per-file coverage gate.
# Every argument after the application goes to Vitest.
#
# An application whose component tests are heavy splits them off as
# `core-ungated`, which no threshold reads. That project runs without coverage,
# because V8 counts in every test of the run. Any other `test:core` runs whole
# under coverage, so a project added there is never left out. The second run
# starts even when the first fails, to name every failure. See
# docs/dantotsus/the-coverage-counted-where-no-threshold-reads.md.
#
# Usage: scripts/app-core-tests.sh <app> [--changed <base>] [--reporter=verbose]
set -euo pipefail

root="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
app="${1#@borso-app/}"
shift
cd "$root/apps/$app"

if ! grep -qF '"test:core": "vitest run --project core --project core-ungated"' package.json; then
  exec pnpm run test:core "$@" --coverage
fi
status=0
pnpm exec vitest run --project core "$@" --coverage || status=1
pnpm exec vitest run --project core-ungated "$@" || status=1
exit "$status"
