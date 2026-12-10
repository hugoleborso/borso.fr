# Friction log of feat/talos-mcp-lazy-context

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-30 12:35] `technical-validator` pnpm prints 'Unsupported engine: wanted node >=24, current v22.23.5' on every command in the validator sandbox (where: pnpm exec oxlint --type-aware (apps/talos changed files))
- [2026-11-30 12:35] `technical-validator` 3 mutants survived in activation.core.ts and memory-context.core.ts while vitest --coverage on the same files reported 100% on every metric (where: scripts/mutate-changed.sh c08559a apps/talos)
