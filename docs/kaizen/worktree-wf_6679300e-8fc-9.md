# Friction log of worktree-wf_6679300e-8fc-9

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-23 08:52] `implementation-07` successes.schema.ts and tasks.schema.ts fail the 100% per-file gate, their primaryKey callbacks are never called by the core project (where: pnpm --filter @borso-app/mois-du-daron run test:core --coverage)
