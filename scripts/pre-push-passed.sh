#!/usr/bin/env bash
# The gates pre-push passed between <base> and HEAD, so the technical validator
# does not run the tests of code a push has just gated again.
#
#   scripts/pre-push-passed.sh <base>
#   scripts/pre-push-passed.sh --record <from> <head> <gate>...
#   scripts/pre-push-passed.sh --nearest [<main merged>]
# .husky/pre-push records one line per push, from the commit the branch stood at
# to the one it moved to. The first form follows them back from HEAD to <base>,
# or to an older main, which full-suite.yml gates, and prints every gate they
# passed. It skips documents, because `vitest --changed` selects no test for one.
# When a push is missing it prints nothing and exits 1, as for a pushed tree that
# differed outside docs/ from its commit, whose gates read files the commit lacks.
# The last form prints the newest recorded commit HEAD descends from, main's own
# left out, and nothing when there is none. pre-push-range.sh starts there.
set -euo pipefail

record="$(git rev-parse --git-common-dir)/borso-pre-push-passed"

if [ "${1:-}" = --record ]; then
  shift
  if [ "$(git rev-parse HEAD)" = "$2" ] && [ -z "$(git status --porcelain -- ':!docs/')" ]; then
    echo "$*" >>"$record"
  fi
  exit 0
fi

if [ "${1:-}" = --nearest ]; then
  [ -f "$record" ] || exit 0
  git rev-list --topo-order HEAD ${2:+"^$2"} |
    awk 'NR == FNR { gated[$2]; next } $1 in gated && !found { print; found = 1 }' "$record" -
  exit 0
fi

base="${1:?usage: scripts/pre-push-passed.sh <base>}"
is_same_code() { git diff --quiet --no-renames "$1" "$2" -- ':!docs/' 2>/dev/null; }
is_older_main() {
  git merge-base --is-ancestor "$1" "$base" 2>/dev/null && git merge-base --is-ancestor "$base" origin/main 2>/dev/null
}

reached=HEAD passed=''
while read -r from head gates; do
  is_same_code "$head" "$reached" || continue
  passed="$passed $gates"
  reached="$from"
  if is_same_code "$base" "$reached" || is_older_main "$reached"; then
    tr ' ' '\n' <<<"${passed# }" | awk '!seen[$0]++' | paste -sd ' ' -
    exit 0
  fi
done < <(tac "$record" 2>/dev/null)
exit 1
