#!/usr/bin/env bash
# Prints one line for each workflow whose last finished run on main failed.
set -euo pipefail

red='.workflow_runs as $all | [$all[] | select(.status == "completed")] as $done | $done[0] | select(.conclusion == "failure") | .html_url + ", red since \"" + ($done[(($done | map(.conclusion == "failure") | index(false)) // ($done | length)) - 1].head_commit.message | split("\n")[0]) + "\"" + (if $all[0].status == "completed" then "" else ", and the run of a later commit has not finished" end)'
for workflow in full-suite deploy; do
  runs="repos/{owner}/{repo}/actions/workflows/$workflow.yml/runs?branch=main&per_page=10"
  red_run=$(gh api "$runs" --jq "$red" 2>/dev/null || true)
  [ -n "$red_run" ] || continue
  open_pulls=$(gh api 'repos/{owner}/{repo}/pulls?state=open&per_page=30' --jq 'map("#\(.number) \(.title)") | join("; ")' 2>/dev/null || true)
  echo "[install-repo-deps] WARN: main is red, $workflow failed at $red_run. Fix it in its own pull request first, unless an open one already does: ${open_pulls:-none could be listed}."
done
