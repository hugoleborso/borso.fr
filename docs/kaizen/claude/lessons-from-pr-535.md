# Friction log of claude/lessons-from-pr-535

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-20 18:58] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-20 18:58] `main` agent-runs-in-worktree refused a read-only general-purpose brief in the PR #535 sweep, same wall as the PR #532 sweep's log line (where: Agent subagent_type general-purpose, read-only transcript brief)
- [2026-12-20 19:00] `parent-535` A spilled list_events page is not raw JSON: it opens with an <other-session> wrapper line, so json.load fails at char 0 and the parser must seek the first {"ccr" and raw_decode from there. (where: mcp__claude-code-remote__list_events spill file)
- [2026-12-20 19:02] `transcript-535` every page but the last spilled at 143k to 344k chars, and the spill message fired unrelated knowledge triggers (get_files, DSQL, agent-browser, mutation survivors) (where: mcp__claude-code-remote__list_events limit=100 on session_01K69KnEyubWhmrj1UPXjSMe)
- [2026-12-20 19:06] `hook:commitlint` commitlint refused a commit message: docs: lessons from PR #535 (where: .husky/commit-msg)
