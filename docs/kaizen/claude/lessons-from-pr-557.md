# Friction log of claude/lessons-from-pr-557

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-22 23:44] `technical-validator` with content/training/strategy.json changed, 22 test files were selected and training-content.test.ts was not one of them (where: apps/borsouvertures/vitest.config.ts:5, vitest list --project core --changed HEAD from .claude/worktrees/)
- [2026-12-23 00:03] `technical-validator` vite.config.ts and vitest.config.ts had changed, and the run printed No test files found and exited 0 (where: apps/borsouvertures, test:core --changed 771a9884fe460bd5f206252c00ae6245852be09f from .claude/worktrees/)
