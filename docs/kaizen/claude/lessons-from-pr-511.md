# Friction log of claude/lessons-from-pr-511

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-16 16:47] `technical-validator` printed 'No test files found' and exited 0 for a branch whose only app change is api/src/__test/test-seed.service.ts (where: pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed ddc41e74d5411b66109a056cb39217e07d917af3 --coverage)
- [2026-12-16 16:49] `hook:no-test-double-dash` passed -- to a pnpm test script, which makes Vitest run every file (where: Bash cd /home/user/borso.fr && timeout 600 pnpm --filter @borso-app/last-loop-lepin run test:e2e -- src/__test/test-seed.controller.test.ts 2>&1 | tail -15)
