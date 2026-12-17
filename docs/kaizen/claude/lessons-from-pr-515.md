# Friction log of claude/lessons-from-pr-515

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-17 09:31] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-17 09:31] `main` agent-runs-in-worktree refused a web-fetch agent call without isolation; web-fetch holds only WebFetch, and worktree-agent-starts-on-branch then asks its brief to run git reset (where: Agent(subagent_type=web-fetch), sweep of PR #515)
