# Friction log of claude/talos-apprentissages

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-20 17:18] `main` npx installed prettier and reformatted 180 files across apps/talos, the repo formats with oxfmt (where: npx prettier --write api/src domain)
- [2026-12-20 17:25] `main` the operator flagged npx as a friction; npx tsc and npx oxlint ran instead of pnpm exec, npx prettier downloaded a formatter the repo does not use (where: Bash npx tsc, npx oxlint, npx prettier (apps/talos))
- [2026-12-20 17:25] `main` the operator asked why pnpm exec when the package has typecheck, lint, test:core, test:e2e and the root has format (where: apps/talos/package.json scripts)
