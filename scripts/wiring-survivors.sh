#!/usr/bin/env bash
# Names the wires of a changed screen that no test would miss.
#
# `mutate-changed.sh` grades the pure files. The components and pages that wire
# them had no gate, so the reviewer removed a prop or a call by hand, found the
# suite still green, and sent the branch back. See
# docs/dantotsus/the-reviewer-was-the-first-to-walk-the-spec.md.
#
# In the wires of `site/src/**/*.tsx` that hold a changed line, each handler,
# flag and call becomes `undefined` in turn, each component inside another
# disappears, and each condition turns true then false, while the site tests run.
# `stryker.wiring.config.js` lists the props it cuts. A wire written over several
# lines is graded whole (`changed-wires.ts`), because Stryker drops a mutant that
# leaves the range. It exits 1 and prints each one that left the suite green.
#
# Usage: scripts/wiring-survivors.sh <base-ref> apps/<app>

set -euo pipefail

base="${1:?usage: scripts/wiring-survivors.sh <base-ref> apps/<app>}"
app="${2:?usage: scripts/wiring-survivors.sh <base-ref> apps/<app>}"
app="${app%/}"
scripts=$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)
[ -d "$app/site/src" ] || { echo "[wiring-survivors] no site in $app" >&2; exit 2; }

merge_base=$(git merge-base "$base" HEAD)
is_screen='\.tsx$'
is_graded_elsewhere='\.(test|hook)\.tsx$'
files=$(
  {
    git diff --name-only --relative="$app" --no-renames --diff-filter=d "$merge_base" -- "$app/site/src"
    git ls-files --others --exclude-standard -- "$app/site/src" | sed "s|^$app/||"
  } | { grep -E "$is_screen" || true; } | { grep -vE "$is_graded_elsewhere" || true; }
)
if [ -z "$files" ]; then
  echo "[wiring-survivors] $app: no component or page changed since $base"
  exit 0
fi
# shellcheck disable=SC2086 # one argument a file, and no file name holds a space
patterns=$(node "$scripts/changed-wires.ts" "$merge_base" "$app" $files)
cd "$app"
exec pnpm exec stryker run ../../stryker.wiring.config.js --mutate "$patterns"
