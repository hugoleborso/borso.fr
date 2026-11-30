# full-suite green again on main

## Goal

`full-suite` has been red on every push to `main` since fc7356589 (2026-11-28), and mostly red since cf9fb626a (2026-11-26), so the unscoped mutation backstop has measured nothing on pragma or borso-fr for days. Two jobs fail, each for its own reason: pragma since cf9fb626a (16 of 23 runs), borso-fr since 44b40bf3c (every run). No other job failed in those runs (measured from the runs list). This change fixes both causes and stops the borso-fr class from reaching `main` again. No test, timeout or gate is skipped, disabled or loosened.

## Data shape

- `renderPdfPosterAsPng(file: File, pixelBudget: number = POSTER_PIXEL_BUDGET): Promise<File>`. The only production caller, `concert-registrations.queries.ts`, keeps calling it with the file alone.
- `apps/borso-fr/vitest.mutation.config.ts`: one `pure` project over `site/src/**/*.{core,utils,adapter}.test.ts`, as in each other app.
- `scripts/mutate-changed.sh`: a workspace is a folder holding a `stryker.config.js` (`.`, `apps/*`, `infra/cdk`, `packages/*`). Its mutation setup is that file, the `vitest*.config.*` beside it, `stryker.shared.js` and `stryker-zero-test-guard.js`.

## Behaviour

1. `app (borso-fr)` passes. Its Stryker run reads `vitest.mutation.config.ts`, which imports nothing outside the app folder. Stryker's sandbox holds only the app folder, so `vitest.config.ts`'s `../../scripts/vitest-coverage-gate` import (added in 44b40bf3c, PR #430) failed to build there (measured, job 141753756324 and locally).
2. `app (pragma)` passes. Two of `renderPdfPosterAsPng`'s tests drew a 3,000,000-pixel canvas and scanned every pixel through Stryker-instrumented `poster-pdf.core.ts`. Under Stryker's dry run they took 4,827 ms and 4,878 ms against Vitest's 5,000 ms default (measured), so most full runs timed out. Those two tests now pass a sixteenth of the budget (a 500 x 375 canvas). The test that fails before any scan keeps the default budget and asserts the 2000 x 1500 canvas, so the default stays tested.
3. On a pull request, a change to a workspace's mutation setup runs `stryker run --dryRunOnly` in that workspace, unless a real mutation run already covers it. A change to `stryker.shared.js` or `stryker-zero-test-guard.js` dry-runs every workspace. PR #430 would have failed its `mutation` job on borso-fr.

## Out of scope

- The pragma mutation config's 5 s test timeout. The `core` project uses 60 s. Raising either is the operator's call, and the cause was the work the test did, not the budget.
- `isBlankPixel` allocates a `subarray` per pixel. An allocation-free read cut the plain test from 266 ms to 35 ms but did not move the instrumented one (measured), so it is not part of this fix.
