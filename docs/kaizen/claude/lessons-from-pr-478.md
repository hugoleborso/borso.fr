# Friction log of claude/lessons-from-pr-478

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-10 16:21] `hook:no-discarding-reset` ran `git checkout -- CLAUDE.md `, which would discard uncommitted work (where: Bash git checkout -- CLAUDE.md && git status --short)
- [2026-12-10 16:26] `kaizen-478` one page of 100 user events covered 64 s of the shipping session and spilled 64 kB; operator-messages.ts found no typed message in it, and the session ran about six hours (where: mcp list_events session_01K69KnDMBiQ6Nqc26zRRRSc kinds [user])
- [2026-12-10 16:26] `kaizen-478` 13 friction lines of the six restore agents sit in worktree files that no merge carried (where: /home/user/borso.fr/.claude/worktrees/*/docs/kaizen/*.md)
