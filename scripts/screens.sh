#!/usr/bin/env bash
# Opens every screen of one application on the six sizes, with each data and
# condition of its walk, and prints what does not fit, one entry per defect.
#
#   pnpm screens <app> [--only <pattern>] [--shots <folder>] [--shard <n>/<count>] [--skip-build]
#
# --shots keeps a picture of each defect, and of every screen with --only.
# See docs/standards/10-testing.md, *Every screen fits*.

set -euo pipefail
cd "$(dirname "${BASH_SOURCE[0]}")/.."

browsers="$(scripts/browser/playwright-browsers.sh)"
if [[ -n "$browsers" ]]; then export PLAYWRIGHT_BROWSERS_PATH="$browsers"; fi

config="$PWD/apps/${1:-}/tsconfig.json"
if [[ ! -f "$config" ]]; then config="$PWD/tsconfig.json"; fi

# One walk fills every core, so two at once make each other's screens time out.
# A caller that waited for the very walk it asks for, on the same committed
# files, takes its clean result instead of walking again. Nothing else reuses
# one, so a walk repeated on purpose always runs.
walk=(pnpm exec tsx --tsconfig "$config" scripts/screens/check-screens.ts "$@")
command -v flock > /dev/null || exec "${walk[@]}"
lock="${TMPDIR:-/tmp}/borso-screens.lock"
asked="$(git rev-parse 'HEAD^{tree}') $*"
changed="$(git status --porcelain -- . ':!docs')"
if [[ -n "$changed" || "$*" == *--skip-build* ]]; then asked=''; fi
exec 9>> "$lock"
if ! flock --nonblock 9; then
  echo '[screens] another walk runs on this machine, waiting for it' >&2
  flock 9
  if [[ -n "$asked" && "$(sed -n 1p "$lock")" == "$asked" ]]; then
    sed 1d "$lock"
    exit 0
  fi
fi
: > "$lock"
result="$("${walk[@]}")" && status=0 || status=$?
printf '%s\n' "$result"
if [[ "$status" -eq 0 && -n "$asked" ]]; then printf '%s\n%s\n' "$asked" "$result" > "$lock"; fi
exit "$status"
