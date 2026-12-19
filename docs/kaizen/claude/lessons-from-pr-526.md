# Friction log of claude/lessons-from-pr-526

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-19 11:05] `hook:no-broad-kill` reached for `pkill -0 -f nothing 2>/dev/null` on a machine other agents share (where: Bash pkill -0 -f nothing 2>/dev/null; true)
- [2026-12-19 11:14] `main` timed out at 400 s with exit 124 (where: pnpm exec tsx scripts/architecture/architecture-graph.ts (in a worktree of HEAD))
- [2026-12-19 11:14] `main` error: Entry 'docs/kaizen/claude/lessons-from-pr-526.md' not uptodate. Cannot merge. (where: git stash push -q scripts/kaizen.sh)
