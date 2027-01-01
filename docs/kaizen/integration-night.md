# Friction log of integration-night

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-31 23:24] `main` the type check of a worktree under .claude/worktrees passed on an import its own typescript does not export, because the module resolved to node_modules of the main checkout (where: .claude/worktrees/integration/packages/shared, pnpm exec tsc --noEmit on TypeScript 7.1.2)
