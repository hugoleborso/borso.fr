#!/usr/bin/env bash
# Opens every screen of one application on the six sizes, with each data and
# condition of its walk, and prints what does not fit, one entry per defect.
#
#   pnpm screens <app> [--only <pattern>] [--shots <folder>] [--shard <n>/<count>] [--skip-build]
#
# See docs/standards/10-testing.md, *Every screen fits*.

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

browsers="$(scripts/browser/playwright-browsers.sh)"
if [[ -n "$browsers" ]]; then export PLAYWRIGHT_BROWSERS_PATH="$browsers"; fi

config="$PWD/apps/${1:-}/tsconfig.json"
if [[ ! -f "$config" ]]; then config="$PWD/tsconfig.json"; fi

# One walk fills every core, so two at once make each other's screens time out.
lock="${TMPDIR:-/tmp}/borso-screens.lock"
if command -v flock > /dev/null; then
  exec 9> "$lock"
  flock --nonblock 9 || { echo '[screens] another walk runs on this machine, waiting for it' >&2; flock 9; }
fi

exec pnpm exec tsx --tsconfig "$config" scripts/screens/check-screens.ts "$@"
