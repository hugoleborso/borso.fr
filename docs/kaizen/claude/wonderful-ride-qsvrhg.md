# Friction log of claude/wonderful-ride-qsvrhg

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 11:37] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; python3 - <<'E' p='docs/features/archipel/lagoon-look/spec/spec.md' s=open(p … oneline -2; git push -u origin claude/wonderful-ride-qsvrhg 2>&1 | tail -3; git status -sb | head -4)
- [2026-12-26 12:17] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; git push -u origin claude/wonderful-ride-qsvrhg 2>&1 | tail -5; exit ${PIPESTATUS[0]})
- [2026-12-26 21:33] `hook:pre-push-conflict` pre-push refused a branch that conflicts with origin/main (where: .husky/pre-push)
- [2026-12-26 21:34] `hook:worktree-agent-starts-on-branch` a worktree brief lacks its base branch or the guard rule (where: Agent)
- [2026-12-26 21:34] `hook:spec-brief-runs-a-skill` a brief names a spec but not what to walk in it (where: Agent)
- [2026-12-26 21:38] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cat > /tmp/claude-0/s/596737756571/scratchpad/merge-main/tests2.py <<'E' D='apps/archipel/site/src/l … (npx tsc --noEmit 2>&1 | head -40); npx vitest run --project core site/src/lib/board 2>&1 | tail -90)
- [2026-12-26 21:58] `merge-main` pnpm 10 started a pnpm install inside the copy and waited at a prompt for 10 minutes (where: pnpm exec in a git archive copy whose node_modules are links)
