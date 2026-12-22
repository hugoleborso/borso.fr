# Friction log of claude/talos-remove-mcp-a8b8a8

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-22 00:49] `main` after talos dropped its connector, 4 modules of packages/shared/account-handling are imported by pragma alone and the gate is red, while the task forbids touching apps/pragma (where: scripts/quality/check-shared-package-admission.ts)
