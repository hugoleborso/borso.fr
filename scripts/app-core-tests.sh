#!/usr/bin/env bash
# The `test:core` of an application whose component tests are heavy and split
# off as `core-ungated`, run from its folder. No coverage threshold reads that
# project, and V8 counts in every test of a run, so `--coverage` goes to `core`
# alone. Every other argument goes to both. The second run starts even when the
# first fails, to name every failure. See
# docs/dantotsus/the-coverage-counted-where-no-threshold-reads.md.
#
# Usage: pnpm --filter @borso-app/<app> run test:core [--coverage] [--changed <base>]
set -euo pipefail

coverage=()
words=()
for word in "$@"; do
  if [ "$word" = --coverage ]; then coverage=(--coverage); else words+=("$word"); fi
done
status=0
pnpm exec vitest run --project core "${words[@]}" "${coverage[@]}" || status=1
pnpm exec vitest run --project core-ungated "${words[@]}" || status=1
exit "$status"
