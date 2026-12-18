# Friction log of claude/lessons-from-pr-525

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-18 09:33] `hook:no-broad-kill` reached for `pkill -f "http.server 5391"` on a machine other agents share (where: Bash cd /tmp/claude-0/s/835403342301/scratchpad/sweep && echo '<button>x</button>' > index.html && (pytho … d read 2>&1 | tail -1; agent-browser --session kz close >/dev/null 2>&1; pkill -f "http.server 5391")
- [2026-12-18 09:34] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-18 09:39] `gate-from-git` printed 'added 0, removed 0' in a worktree whose changes are uncommitted; it counts only base...HEAD, so a subagent told not to commit cannot read its own balance (where: scripts/kaizen.sh balance)
- [2026-12-18 09:39] `gate-from-git` ERR_MODULE_NOT_FOUND for a path one level above the worktree; pnpm exec resolved the relative script path from the package root, not the shell's directory (where: pnpm exec tsx ../.claude/skills/blueprint/blueprint-indexing.ts (run from scripts/))
- [2026-12-18 09:40] `copy-order-test` printed 'no gated file ... changed', so nothing ran on the changed hook (where: scripts/mutate-changed.sh claude/lessons-from-pr-525 apps/pragma/site/src/lib/copy-text.hook.ts)
- [2026-12-18 09:40] `copy-order-test` 0.00 score, 6 survived, including the mutant that empties useCopyText, while copy-text.hook.test.tsx passes 3 tests that read its output (where: pnpm --filter @borso-app/pragma exec stryker run --mutate site/src/lib/copy-text.hook.ts)
- [2026-12-18 09:40] `copy-order-test` the drag-and-drop live region on the order page is also role=status, so container.querySelector('[role=status]') matched it instead of the copy feedback (where: apps/pragma/site/src/routes/setlists/SetlistOrderPage.test.tsx (role=status query))
