# Friction log of worktree-wf_adb0dc7e-657-1

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2027-01-01 02:30] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cat > scripts/gates/key-is-taken-first.gate.ts <<'E' import { type KeyWrittenLast, listKeysWrittenLa … .config.ts package.json | head; npx vitest run scripts/gates/planted-defects.test.ts 2>&1 | tail -30)
- [2027-01-01 02:33] `hook:no-swallowed-push` skipped the git hooks with --no-verify or HUSKY=0 (where: Bash export PATH=/opt/node24/bin:$PATH; S=/tmp/claude-0/s/639806817872/scratchpad/talos-race-fix git add  … alos run typecheck'; (cd apps/talos && pnpm run typecheck 2>&1 | grep error); } | tee $S/planted.log)
- [2027-01-01 02:36] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash python3 -I - <<'E' p='docs/dantotsus/two-sends-of-one-talos-batch-end-in-a-500.md'; s=open(p).read() … 639806817872/scratchpad/talos-race-fix/msg 2>&1 | tail -50; git log --oneline -2; git status --short)
