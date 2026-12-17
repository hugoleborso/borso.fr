# Friction log of claude/lessons-from-pr-523

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-17 14:14] `hook:no-test-double-dash` passed -- to a pnpm test script, which makes Vitest run every file (where: Bash pnpm --filter @borso-app/pragma run test:e2e -- api/src/__test 2>&1 | grep -E "Tests |Test Files|FAIL" | head)
