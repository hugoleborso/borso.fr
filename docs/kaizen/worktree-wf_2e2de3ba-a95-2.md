# Friction log of worktree-wf_2e2de3ba-a95-2

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-31 13:17] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd /home/user/borso.fr/.claude/worktrees/wf_2e2de3ba-a95-2; cat > /tmp/claude-0/s/639806817872/scrat … .json | grep '"typecheck\|"test\|"lint'; time PATH=/opt/node24/bin:$PATH npx tsc --noEmit | head -30)
- [2026-12-31 13:33] `database-after-deploy` the client of getDatabase() also handed out file, reserve and savepoint of an ended transaction: ten reads of ten refused, and the savepoint gave no answer after 2 s (where: packages/shared/persistence/database/conflict-abort.core.ts, retryingConflictAbortsOf)
- [2026-12-31 13:33] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr/.claude/worktrees/wf_2e2de3ba-a95-2; export PATH=/opt/node24/bin:$PATH; cat > … de-0/s/639806817872/scratchpad/dad-msg.txt 2>&1 | tail -40; git log --oneline -2; git status --short)
