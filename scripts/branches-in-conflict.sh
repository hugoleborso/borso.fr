#!/usr/bin/env bash
# Name each other branch of the last two days that conflicts with what this one
# changed, so a session learns that another one builds the same thing before
# both are done. It never refuses. See
# docs/dantotsus/two-sessions-built-the-same-merge.md.
set -euo pipefail

git fetch --quiet origin '+refs/heads/claude/*:refs/remotes/origin/claude/*' 2>/dev/null || true
own_branch="origin/$(git branch --show-current)"
own_code=$(git diff --name-only origin/main...HEAD -- apps infra packages scripts)
[ -n "$own_code" ] || exit 0
oldest=$(($(date +%s) - 2 * 24 * 60 * 60))
# A squash merge leaves no trace in the history, so GitHub names the tips it merged.
merged=$(gh api 'repos/{owner}/{repo}/pulls?state=closed&sort=updated&direction=desc&per_page=100' \
  --jq '.[] | select(.merged_at) | .head.sha' 2>/dev/null || true)

git for-each-ref --no-merged HEAD refs/remotes/origin/claude \
  --format='%(committerdate:unix) %(objectname) %(refname:short)' |
  while read -r committed tip branch; do
    [ "$branch" != "$own_branch" ] && [ "$committed" -ge "$oldest" ] && ! grep -qxF "$tip" <<<"$merged" || continue
    files=$(git merge-tree --write-tree --name-only --no-messages HEAD "$tip" |
      sed 1d | grep -xF "$own_code" | paste -sd ' ' || true)
    [ -z "$files" ] || echo "[same-files] $branch, not merged, conflicts with this branch in: $files"
  done
