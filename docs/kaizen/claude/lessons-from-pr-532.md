# Friction log of claude/lessons-from-pr-532

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-20 17:44] `main` agent-runs-in-worktree refused a read-only brief sent as general-purpose (where: Agent subagent_type general-purpose, read-only transcript paging)
- [2026-12-20 17:44] `operator-messages-532` pages covered 2 to 8 minutes each; 7 of 42 came back inline at about 20k tokens (where: mcp__claude-code-remote__list_events kinds=[user] limit=100 on session_01K69KnBipuPys1JLC6UhFuc)
- [2026-12-20 18:41] `hook:merge-on-moved-base` tried to merge a pull request beside base commits no CI run tested with it (where: Bash gh api repos/hugoleborso/borso.fr/pulls/535/merge -X PUT -f merge_method=squash -f sha=8724d8f3406ae00138746388d6fa2fd7f494d1b3 --jq '{merged, sha, message}')
