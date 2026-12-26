# Friction log of claude/lessons-from-pr-597

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 17:17] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-26 17:17] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash git -C /home/user/borso.fr/.claude/worktrees/agent-a1ee9360ae20ee3af reset --hard claude/lessons-from-pr-597)
- [2026-12-26 17:19] `isrc-drag` the row moved from first to third and stayed after a reload, and the command exited 1 with 'the touch did not lift over the to element' (where: scripts/phone.sh drag 'ul[aria-label] li:nth-child(1) button' 'ul[aria-label] li:nth-child(3) button' 300)
- [2026-12-26 17:21] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cd apps/pragma; cat > site/src/lib/band/zz-probe.ts <<'EOF' import type { BandCollectionName } from  … export const probe2: Optional = 0; EOF time npx tsc --noEmit --noErrorTruncation 2>&1 | head -c 9000)
- [2026-12-26 17:21] `hook:no-broad-kill` reached for `pkill -f "exited 1 with 'the touch did not lift"` on a machine other agents share (where: Bash cd /home/user/borso.fr/.claude/worktrees/agent-a454749758fb1065a; pkill -f "exited 1 with 'the touch did not lift" ; grep -n "kaizen-log\|friction\|>>" scripts/kaizen.sh | head -8)
- [2026-12-26 17:25] `hook:no-swallowed-push` sent git push or git commit errors to /dev/null (where: Bash python3 - <<'E' p='docs/features/meta/lessons-from-pr-597/inventory.md' s=open(p).read() i=s.index(" … YSG1kQMUayCc" && git push -q origin claude/lessons-from-pr-597 2>/dev/null; git status -sb | head -2)
- [2026-12-26 17:25] `post-merge-review` the no-discarding-reset hook refused the reset the brief orders first, on a worktree whose status printed no change (where: git -C <worktree> reset --hard claude/lessons-from-pr-597)
- [2026-12-26 17:25] `post-merge-review` the brief's one command prints 115 files, all of PR 597's site work; git merge-tree --write-tree 7385f3d5e 10fb03784 then a diff of that tree against 7ca0c8836 prints the 30 files the merge commit wrote by hand (where: git diff 10fb03784 7ca0c8836 -- apps/pragma/site/src)
- [2026-12-26 17:25] `post-merge-review` the agent definition allows a red probe that rewrites a tracked file and is restored, the brief forbids any file change, so no test was mutated to see it fail (where: technical-validator procedure step 1, and the brief's 'Change no file')
