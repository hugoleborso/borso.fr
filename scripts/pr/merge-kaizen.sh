#!/usr/bin/env bash
# Merge a kaizen pull request without asking the operator, as CLAUDE.md's Hard
# rules allow: it is titled `docs: lessons from PR #<N>`, its inventory judges the
# Sentry issues, it is open and clean, and a check has run on its head. A strategic
# kaizen is a draft, which never reads clean.
#
# Usage: scripts/pr/merge-kaizen.sh [<pull-request-number>]
# Without a number it merges the open pull request of the current branch.
set -euo pipefail

REPOSITORY=hugoleborso/borso.fr
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
pull_request="${1:-$(gh api "repos/$REPOSITORY/pulls?state=open&head=${REPOSITORY%%/*}:$(git branch --show-current)" --jq '.[0].number // empty')}"
[[ "$pull_request" =~ ^[0-9]+$ ]] ||
  { printf 'usage: scripts/pr/merge-kaizen.sh [<pull-request-number>], from a branch with an open pull request\n' >&2; exit 2; }

IFS=$'\t' read -r state merge_state head title < <(gh api "repos/$REPOSITORY/pulls/$pull_request" \
  --jq '[.state, .mergeable_state, .head.sha, .title] | @tsv')

refusals=()
[[ "$title" == 'docs: lessons from PR'* ]] || refusals+=('its title does not start with « docs: lessons from PR »')
# The kaizen-judges-open-issues hook compares these rows with Sentry when a session
# opens the pull request. One opened by another way has not met that hook.
sweep="$(grep -oE '#[0-9]+' <<<"$title" | tr -d '#' | paste -sd- - || true)"
gh api "repos/$REPOSITORY/contents/docs/features/meta/lessons-from-pr-$sweep/inventory.md?ref=$head" \
  -H 'Accept: application/vnd.github.raw' 2>/dev/null | grep '^| BORSOFR-' >/dev/null ||
  refusals+=("lessons-from-pr-$sweep/inventory.md judges no Sentry issue")
[ "$state" = open ] || refusals+=("it is $state")
[ "$merge_state" = clean ] || refusals+=("GitHub reports its merge state as $merge_state, not clean")

# Main is unprotected, so any pending or red check reads unstable, never clean.
[ "$(gh api "repos/$REPOSITORY/commits/$head/check-runs" --jq .total_count)" -gt 0 ] ||
  refusals+=('no check has run on its head')

if [ "${#refusals[@]}" -gt 0 ]; then
  printf '[merge-kaizen] refused: pull request %s needs the operator to merge it:\n' "$pull_request" >&2
  printf '  %s\n' "${refusals[@]}" >&2
  exit 1
fi

gh api -X PUT "repos/$REPOSITORY/pulls/$pull_request/merge" -f merge_method=squash -f sha="$head" \
  --jq "\"[merge-kaizen] merged pull request $pull_request as \\(.sha[0:9])\""
