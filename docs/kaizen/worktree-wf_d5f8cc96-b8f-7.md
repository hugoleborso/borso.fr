# Friction log of worktree-wf_d5f8cc96-b8f-7

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-24 04:04] `hook:no-broad-kill` reached for `pkill -P $P` on a machine other agents share (where: Bash cd /home/user/borso.fr/.claude/worktrees/wf_d5f8cc96-b8f-7; S=/tmp/claude-0/s/617114870434/scratchpa …  -o /dev/null -w "%{http_code}\n" localhost:3492; grep -n "stop" scripts/local-postgres.sh | head -4)
- [2026-12-24 04:04] `implementation-05` a console.log in a test printed nothing in the run output, the timings had to be appended to a file (where: pnpm exec vitest run --project core site/src/components/atoms/perf.test.ts)
