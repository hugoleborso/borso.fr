#!/usr/bin/env bash
# The gates pre-push passed on HEAD, so the technical validator does not run
# again, minutes later, the tests of the same commit over the same range.
#
#   scripts/pre-push-passed.sh <base>
#   scripts/pre-push-passed.sh --record <base> <head> <gate>...
#
# The first form prints the gates and exits 0 when a push gated HEAD from
# <base>, or from a commit that differs from <base> only under docs/, which
# `vitest --changed` selects no test for. Otherwise it prints nothing and
# exits 1. .husky/pre-push calls the second form. A tree that differs from the
# pushed commit outside docs/ records nothing, because its gates read files the
# commit lacks.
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
head=$(git rev-parse HEAD)
[ -f "$record" ] || exit 1
while read -r gated_base gated_head gates; do
  [ "$gated_head" = "$head" ] || continue
  between=$(git diff --name-only --no-renames "$base" "$gated_base" -- ':!docs/' 2>/dev/null) || continue
  if [ -z "$between" ]; then
    echo "$gates"
    exit 0
  fi
done <"$record"
exit 1
