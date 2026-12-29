# Friction log of claude/quirky-darwin-wbesov

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-29 02:06] `hook:no-broad-kill` reached for `pkill -P $$ stryker` on a machine other agents share (where: Bash cd /tmp/claude-0/s/627489111054/scratchpad/w595/apps/pragma; pkill -P $$ stryker; ps aux | grep -c ' …  $M echo "cd $PWD; time pnpm exec stryker run stryker.wiring.config.js --mutate '$M'" > ../../run.sh)
- [2026-12-29 02:51] `hook:agent-after-route` apps/pragma/site/src/refused-forms.test.tsx changed before /route ran (where: Bash cd /home/user/borso.fr; S=/tmp/claude-0/s/627489111054/scratchpad; sed -n 74,96p $S/w833/apps/last-l … .txt; sed -n '/wiring-surv/,$p' $S/p4.txt | cut -c1-150 | head -120; tail -5 $S/p4.txt | cut -c1-200)
- [2026-12-29 02:53] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; git checkout -q HEAD -- apps/pragma/site/src/refused-forms.test.tsx apps/pra …  | tail -8; git status --short; grep tested /tmp/claude-0/s/627489111054/scratchpad/p5.txt | tail -1)
- [2026-12-29 03:19] `hook:agent-runs-in-worktree` a subagent call has no worktree isolation (where: Agent)
- [2026-12-29 03:19] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; python3 - <<'E' p='docs/standards/10-testing.md';s=open(p).read() s=s.replac … -format=%h; git status --short; grep tested /tmp/claude-0/s/627489111054/scratchpad/p6.txt | tail -1)
- [2026-12-29 03:21] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-29 04:05] `technical-defects-found-before-the-review-2026-12-29-0405` printed nothing and exited 1, on a branch whose HEAD the brief gives as the one under review (where: scripts/pre-push-passed.sh b49261a6d8f154b14328809d81d2d5dae7ebe063)
