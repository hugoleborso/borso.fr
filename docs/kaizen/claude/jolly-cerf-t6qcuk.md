# Friction log of claude/jolly-cerf-t6qcuk

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-16 01:44] `main` the hook rewrites the Agent call input and the harness refuses the call: 'A settings hook changed this tool call's input ... not supported here' (where: Agent tool, isolation worktree, PreToolUse hook worktree-agent-starts-on-branch)
- [2026-12-16 01:47] `hook:agent-after-route` apps/last-loop-lepin/api/src/ranking/ranking.types.ts changed before /route ran (where: Bash cd /home/user/borso.fr/apps/last-loop-lepin && cat > domain/standings.types.ts <<'EOF' export type S … ayTeam = RankedRelayTeamOf<Runner>; export type Standings = StandingsOf<Runner>; EOF git diff --stat)
- [2026-12-16 02:05] `main` technical-validator dispatch refused: settings hook changed the Agent call input, not supported in this cloud harness (where: Agent tool, PreToolUse hook worktree-agent-starts-on-branch)
- [2026-12-16 02:30] `hook:open-pr` refused a pull request body: the pull request is outside the budget: [pr-body] Validation item 2: 102 countable chars, limit 100 [pr-body] 1 violation(s) in the title and body (where: Bash cd /home/user/borso.fr && sed -i 's|Recheck PASS after a FAIL run. Shown|Recheck PASS after a FAIL.  … 2>&1 | tail -1; rm -rf docs/features/last-loop-lepin/archived-race-replay/validation/.pending-upload)
