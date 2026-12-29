#!/usr/bin/env bash
# Names the wires of a changed screen that no test would miss.
#
# `mutate-changed.sh` grades the pure files. The components and pages that wire
# them had no gate, so the reviewer removed a prop or a call by hand, found the
# suite still green, and sent the branch back. See
# docs/dantotsus/the-reviewer-was-the-first-to-walk-the-spec.md.
#
# On the lines of `site/src/**/*.tsx` the branch changed, each prop and each bare
# call becomes `undefined` in turn, each component inside another disappears, and
# each condition turns true then false, while the site tests run
# (stryker.wiring.config.js). It exits 1 and prints each one that left the suite
# green.
#
# Usage: scripts/wiring-survivors.sh <base-ref> apps/<app>

set -euo pipefail

base="${1:?usage: scripts/wiring-survivors.sh <base-ref> apps/<app>}"
app="${2:?usage: scripts/wiring-survivors.sh <base-ref> apps/<app>}"
app="${app%/}"
cd "$(dirname "$0")/.."
[ -d "$app/site/src" ] || { echo "[wiring-survivors] no site in $app" >&2; exit 2; }

merge_base=$(git merge-base "$base" HEAD)
is_screen='\.tsx$'
is_graded_elsewhere='\.(test|hook)\.tsx$'
# One `<file>:<first>-<last>` a hunk, so a line nobody touched is not graded.
changed=$(
  git diff --unified=0 --no-renames --diff-filter=d "$merge_base" -- "$app/site/src" |
    sed -nE "s|^\+\+\+ b/$app/||p; s/^@@ -[^ ]+ \+([0-9]+)(,([0-9]+))? @@.*/@ \1 \3/p" |
    awk '/^@ / { count = $3 == "" ? 1 : $3; if (count > 0) print file ":" $2 "-" $2 + count - 1; next } { file = $0 }'
  git ls-files --others --exclude-standard -- "$app/site/src" | sed "s|^$app/||"
)
patterns=$(
  while read -r pattern; do
    file="${pattern%:*}"
    if [[ $file =~ $is_screen && ! $file =~ $is_graded_elsewhere ]]; then echo "$pattern"; fi
  done <<< "$changed" | paste -sd, -
)
if [ -z "$patterns" ]; then
  echo "[wiring-survivors] $app: no line of a component or page changed since $base"
  exit 0
fi
cd "$app"
exec pnpm exec stryker run ../../stryker.wiring.config.js --mutate "$patterns"
