# Friction log of claude/lessons-from-pr-534

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-20 18:42] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-20 18:43] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-20 18:46] `transcript-reader` every page but the last overflowed the tool output limit (151k to 421k chars) and was saved to a file; reading it took a local JSON parser per page (where: mcp list_events kinds=[user,assistant,result,other,system] limit=100 on session_01K69KnCMhByKmWUs8dMLjGC)
- [2026-12-20 18:54] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash git add .claude/skills/after-task-kaizen/SKILL.md docs/dantotsus/a-question-about-removing-a-questio … wxndHh3z EOF echo rc=$?; git status -s; git push -u origin claude/lessons-from-pr-534 2>&1 | tail -2)
- [2026-12-20 19:02] `main` auto mode refused the kaizen merge script as Destructive or Unwanted Actions, with Bash(scripts/pr/merge-kaizen.sh *) in .claude/settings.json at session start (where: scripts/pr/merge-kaizen.sh 537)
