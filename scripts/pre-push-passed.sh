#!/usr/bin/env bash
# The gates pre-push passed between <base> and HEAD, so the technical validator
# does not run again, minutes later, the tests of code a push has just gated.
#
#   scripts/pre-push-passed.sh <base>
#   scripts/pre-push-passed.sh --record <from> <head> <gate>...
#
# .husky/pre-push records one line per push, from the commit the branch stood at
# to the one it moved to. The first form follows those lines back from HEAD and
# prints every gate they passed once it reaches <base>, or a commit <base>
# descends from on main, which full-suite.yml gates. A document changes nothing,
# because `vitest --changed` selects no test for one. When a push is missing it
# prints nothing and exits 1. A tree that differs from the pushed commit outside
# docs/ records nothing, because its gates read files the commit lacks.
set -euo pipefail

record="$(git rev-parse --git-common-dir)/borso-pre-push-passed"

if [ "${1:-}" = --record ]; then
  shift
  if [ "$(git rev-parse HEAD)" = "$2" ] && [ -z "$(git status --porcelain -- ':!docs/')" ]; then
    echo "$*" >>"$record"
  fi
  exit 0
fi

base="${1:?usage: scripts/pre-push-passed.sh <base>}"
[ -f "$record" ] || exit 1
is_same_code() { git diff --quiet --no-renames "$1" "$2" -- ':!docs/' 2>/dev/null; }
is_older_main() {
  git merge-base --is-ancestor "$1" "$base" 2>/dev/null && git merge-base --is-ancestor "$base" origin/main 2>/dev/null
}

reached=HEAD
passed=''
while read -r from head gates; do
  is_same_code "$head" "$reached" || continue
  passed="$passed $gates"
  reached="$from"
  if is_same_code "$base" "$reached" || is_older_main "$reached"; then
    tr ' ' '\n' <<<"${passed# }" | awk '!seen[$0]++' | paste -sd ' ' -
    exit 0
  fi
done < <(tac "$record")
exit 1
