#!/usr/bin/env bash
# Merge a kaizen pull request without asking the operator, as CLAUDE.md's Hard
# rules allow: it carries the kaizen label, it is open and clean, it is no draft,
# and a check has run on its head. A strategic kaizen is a draft. GitHub can
# report a draft as clean, as it did pull request 636, so the draft is read.
#
# Usage: scripts/pr/merge-kaizen.sh [<pull-request-number>]
# Without a number it merges the open pull request of the current branch.
set -euo pipefail

REPOSITORY=hugoleborso/borso.fr
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
pull_request="${1:-$(gh api "repos/$REPOSITORY/pulls?state=open&head=${REPOSITORY%%/*}:$(git branch --show-current)" --jq '.[0].number // empty')}"
[[ "$pull_request" =~ ^[0-9]+$ ]] ||
  { printf 'usage: scripts/pr/merge-kaizen.sh [<pull-request-number>], from a branch with an open pull request\n' >&2; exit 2; }

IFS=$'\t' read -r state merge_state head is_kaizen is_draft < <(gh api "repos/$REPOSITORY/pulls/$pull_request" \
  --jq '[.state, .mergeable_state, .head.sha, any(.labels[]; .name == "kaizen"), .draft] | @tsv')

refusals=()
[ "$is_kaizen" = true ] || refusals+=('it carries no kaizen label')
[ "$state" = open ] || refusals+=("it is $state")
[ "$is_draft" = false ] || refusals+=('it is a draft')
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
