# Friction log of fix/full-suite-stryker

Appended by `scripts/kaizen.sh log`, read by `/after-task-kaizen` after the merge.

- [2026-11-30 12:14] `hook:agent-after-route` apps/pragma/site/src/routes/concerts/poster-pdf.core.ts changed before /route ran (where: Edit /home/user/borso.fr/apps/pragma/site/src/routes/concerts/poster-pdf.core.ts)
- [2026-11-30 12:14] `hook:agent-after-route` apps/pragma/site/src/routes/concerts/poster-pdf.core.ts changed before /route ran (where: Edit /home/user/borso.fr/apps/pragma/site/src/routes/concerts/poster-pdf.core.ts)
- [2026-11-30 12:20] `main` rewrote isBlankPixel for speed before timing the instrumented test; instrumented time stayed 1016-1190 ms and a ?? 0 mutant survived; reverted (where: apps/pragma/site/src/routes/concerts/poster-pdf.core.ts:22)
- [2026-11-30 12:20] `main` git stash refused with 'Entry docs/kaizen/fix/full-suite-stryker.md not uptodate', the staged kaizen log blocks a stash (where: git stash in apps/borso-fr)
- [2026-11-30 12:20] `main` PR #430 changed apps/borso-fr/vitest.config.ts, no gated file, so the PR mutation job never ran borso-fr's Stryker; full-suite on main found it (where: .github/workflows/ci.yml mutation job / scripts/mutate-changed.sh)
