# Friction log of claude/talos-commitment-delete

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-12-08 18:14] `hook:spec-brief-runs-a-skill` a brief names a spec but no skill that reads it (where: Agent)
- [2026-12-08 18:16] `main` first push of a docs-only commit failed with husky pre-push code 1; the identical retry passed every gate (where: git push -u origin claude/talos-commitment-delete (pre-push hook))
- [2026-12-08 18:23] `implement` A test that opens the action sheet with a long press saw its first click on a sheet button do nothing until the row got a pointerup and a click (where: apps/talos/site/src/lib/press-gesture.hook.ts:38)
- [2026-12-08 18:23] `implement` borso/no-refetch-of-optimistically-written-query flagged an invalidate of todayKeys.overview() written inline beside setQueryData of commitmentKeys.open(), and passed once the write moved to a helper (where: apps/talos/site/src/lib/queries/commitments.queries.ts:63)
- [2026-12-08 18:25] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash cd /home/user/borso.fr/apps/talos && pnpm run typecheck 2>&1 | tail -3 && pnpm run lint 2>&1 | tail -5; cd /home/user/borso.fr && npx --no-install prettier --check $(git diff --name-only; git ls-files)
- [2026-12-08 18:40] `hook:no-prettier` ran Prettier in a repository that formats with oxfmt (where: Bash cd /home/user/borso.fr/apps/talos && python3 - <<'EOF' p='test/database-utils.ts';s=open(p).read() s=s.replace("import { createLockHelpers } from '@borso/shared/persistence/database/lock-waiters';","")
- [2026-12-08 18:51] `tech-validation-2` ran without DATABASE_URL and printed no test lines; the e2e project only runs through pnpm run test:e2e (where: pnpm exec vitest run --project back-e2e (from apps/talos))
