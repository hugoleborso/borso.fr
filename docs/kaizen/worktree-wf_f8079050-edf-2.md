# Friction log of worktree-wf_f8079050-edf-2

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-25 18:04] `hook:npx-runs-pnpm-exec` ran npx, which downloads a tool the workspace does not install (where: Bash cat apps/pragma/test/kept-routes-utils.ts | head -80; cat > apps/pragma/scratch-routes.ts <<'E' impo … '\n')); E cd apps/pragma && npx tsx --tsconfig tsconfig.json scratch-routes.ts; rm scratch-routes.ts)
- [2026-12-25 18:17] `technical-conception-01` a change restored after a restart sent one request, then the queue stayed at five waiting when the mutation function awaited collection.utils.refetch() and the online event fired (where: node_modules/@tanstack/query-db-collection/src/query.ts refetch)
- [2026-12-25 18:17] `technical-conception-01` the prototype table reports the replay after a restart as working, with a script that never fires the online event (where: docs/adr/2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md, What the prototype showed)
