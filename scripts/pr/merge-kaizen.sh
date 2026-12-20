#!/usr/bin/env bash
# Merge a kaizen pull request without asking the operator, as CLAUDE.md's Hard
# rules allow: it carries the kaizen label, it is open and clean, every check
# on its head is green, and scripts/pr/deploy-fanout.ts names no application.
# The project's allow rule names this exact command, with no wildcard.
#
# Usage: scripts/pr/merge-kaizen.sh [<pull-request-number>]
# Without a number it merges the open pull request of the current branch, so
# the allow rule can name the exact command. The rule with a trailing wildcard
# did not stop auto mode on PR #537, which its docs list as a dropped shape.
set -euo pipefail

REPOSITORY=hugoleborso/borso.fr
cd "$(dirname "${BASH_SOURCE[0]}")/../.."
pull_request="${1:-$(gh api "repos/$REPOSITORY/pulls?state=open&head=${REPOSITORY%%/*}:$(git branch --show-current)" --jq '.[0].number // empty')}"
[[ "$pull_request" =~ ^[0-9]+$ ]] ||
  { printf 'usage: scripts/pr/merge-kaizen.sh [<pull-request-number>], from a branch with an open pull request\n' >&2; exit 2; }

IFS=$'\t' read -r state merge_state head is_kaizen < <(gh api "repos/$REPOSITORY/pulls/$pull_request" \
  --jq '[.state, .mergeable_state, .head.sha, any(.labels[]; .name == "kaizen")] | @tsv')

refusals=()
[ "$is_kaizen" = true ] || refusals+=('it carries no kaizen label')
[ "$state" = open ] || refusals+=("it is $state")
[ "$merge_state" = clean ] || refusals+=("GitHub reports its merge state as $merge_state, not clean")

not_green="$(gh api "repos/$REPOSITORY/commits/$head/check-runs?per_page=100" --jq '
  if (.check_runs | length) == 0 then "no check has run on its head"
  else .check_runs[]
    | select(.status != "completed" or (.conclusion | IN("success", "skipped", "neutral") | not))
    | "\(.name): \(.conclusion // .status)"
  end')"
[ -z "$not_green" ] || refusals+=("checks not green: $(paste -sd ';' <<< "$not_green")")

git fetch -q origin main "pull/$pull_request/head"
fanout="$(pnpm exec tsx scripts/pr/deploy-fanout.ts origin/main "$head")"
[[ "$fanout" == 'none '* ]] || refusals+=("the merge deploys: $fanout")

if [ "${#refusals[@]}" -gt 0 ]; then
  printf '[merge-kaizen] refused: pull request %s needs the operator to merge it:\n' "$pull_request" >&2
  printf '  %s\n' "${refusals[@]}" >&2
  exit 1
fi

gh api -X PUT "repos/$REPOSITORY/pulls/$pull_request/merge" -f merge_method=squash -f sha="$head" \
  --jq "\"[merge-kaizen] merged pull request $pull_request as \\(.sha[0:9])\""
