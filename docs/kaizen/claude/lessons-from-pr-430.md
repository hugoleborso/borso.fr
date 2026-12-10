# Friction log of claude/lessons-from-pr-430

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-29 13:07] `main` an untracked KAIZEN.md dated 2026-11-24 with only the old header sat in the checkout, no longer gitignored since #430 (where: git status in /home/user/borso.fr at session start)
- [2026-11-29 13:07] `transcript-reader` pages came back inline at 45k to 55k characters because subagent turns share the stream; paging stopped at 21:01 to keep context (where: mcp list_events on session_01K69KnEoUXgbQDBRacUmd18, kinds user)
- [2026-11-29 13:07] `worktree-probe` the install context was printed twice and carried a pnpm ENOENT warning for make-dir's semver bin (where: first Bash call in .claude/worktrees/agent-a62a3b05b18edea18)
- [2026-11-29 13:09] `hook:no-discarding-reset` ran `git restore docs/standards/blueprint-subjects.json `, which would discard uncommitted work (where: Bash git diff --stat docs/standards/blueprint-subjects.json >/dev/null && git restore docs/standards/blueprint-subjects.json && timeout 120 pnpm exec tsx .claude/skills/blueprint/blueprint-indexing.ts --ch)
