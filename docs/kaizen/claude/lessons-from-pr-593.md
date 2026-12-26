# Friction log of claude/lessons-from-pr-593

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-26 16:25] `main` git fetch of actions/checkout printed nothing for ten minutes, and the job was cancelled at its limit before any test ran (where: https://github.com/hugoleborso/borso.fr/actions/runs/51953237337/job/160629740013)
- [2026-12-26 16:33] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; cat > scripts/check-docs-state-no-moment.test.ts <<'E' import { execFileSync … ne.md cat docs/dantotsus/_template.md; sed -n '/ladder/,/^## /p' docs/dantotsus/README.md | head -30)
- [2026-12-26 16:43] `hook:no-swallowed-push` piped git push or git commit without pipefail (where: Bash cd /home/user/borso.fr; bash /tmp/claude-0/s/055169859783/scratchpad/sweep/e2e.sh mois-des-darons ap … s/055169859783/scratchpad/sweep/msg 2>&1 | tail -40; git log -1 --oneline; git status --short | head)
- [2026-12-26 17:01] `technical-lessons-from-pr-593-2026-12-26-1646` printed No test files found and exited 0 while packages/shared/persistence/database/local-schema.setup.ts is in the diff (where: pnpm --filter @borso/shared exec vitest run --changed 10fb037841d401fb5e1eea81bb793f235a7fcb4d)
- [2026-12-26 17:02] `hook:no-discarding-reset` discarded uncommitted work without saving it first (where: Bash cd /home/user/borso.fr; git checkout -q HEAD~1 -- apps/pragma/api/src/__test 2>&1; git status --shor …  tail -12; bash /tmp/claude-0/s/055169859783/scratchpad/sweep/ids.sh mois-des-darons 2>&1 | tail -14)
