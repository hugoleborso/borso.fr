# Full suite green again on main

## Problem

The `full-suite` workflow on `main` has failed on every push since
fc73565 (2026-11-28), except b5dfbbe where `app (pragma)` passed and
`app (borso-fr)` failed. It is the only place every mutation run happens,
so while it is red a surviving mutant in any app reaches production
unseen. Two jobs fail, for two unrelated causes.

### `app (borso-fr)`: Stryker cannot build its vitest config

Measured in job 141753756324 and in every borso-fr failure since 44b40bf:

```
vitest.config.ts:2:29: ERROR: Could not resolve "../../scripts/vitest-coverage-gate"
```

PR #430 (44b40bf) made every `vitest.config.ts` import `coverageGate()`
from `scripts/vitest-coverage-gate.ts`. Stryker copies the workspace it
runs in to a sandbox outside the repository (`sandboxOutsideTheWorkspace`
in `stryker.shared.js`), so `../../scripts` does not exist there. Every
other workspace points Stryker at a `vitest.mutation.config.ts` that
imports nothing outside itself. borso-fr has none, so Stryker loads its
`vitest.config.ts`. The pull request's `mutation` job did not catch it,
because `scripts/mutate-changed.sh` runs Stryker only on workspaces whose
gated files changed, and #430 changed none in borso-fr.

### `app (pragma)`: one adapter test outlives the 5 s timeout under Stryker

Measured in all six pragma failures (jobs 140991830529 to 141753756247):

```
renderPdfPosterAsPng draws the first page within the pixel budget, trims its white margins and answers a PNG
    Test timed out in 5000ms.
```

`vitest.mutation.config.ts` keeps vitest's default 5 s test timeout. The
adapter takes no pixel budget, so the test renders a page at the full
`POSTER_PIXEL_BUDGET` of 3 000 000 pixels, and `findContentBounds` visits
each one. Stryker instruments that loop with a counter per statement.
Measured on this session's 4-core container, in a Stryker sandbox with
nothing else running, the test takes 985 to 1 146 ms. On CI it shares
the runner with three other Stryker workers, and it crossed 5 s in six
runs of seven (measured from the run history).

Two measurements in the same sandbox locate the cost. A scan that reads
channels by index instead of allocating a `subarray` per pixel cut the
uninstrumented file from 431 ms to 47 ms but left the instrumented test at
1 016 to 1 190 ms. A 30 000-pixel budget brought the instrumented test to
26 to 39 ms. The cost is the number of pixels the test asks for.
`docs/standards/10-testing.md` says an adapter that a test cannot drive
cheaply is missing a seam, and that pure code is never mocked.

## What ships

1. borso-fr gets a `vitest.mutation.config.ts` holding its test setup, and
   its `vitest.config.ts` adds `coverageGate()` on top of it. Stryker loads
   the mutation config, which imports nothing outside the app. Both runs
   keep the same tests, environment and setup file.
2. `renderPdfPosterAsPng` takes an optional `pixelBudget`, passed to
   `selectRenderScale`, whose default stays `POSTER_PIXEL_BUDGET`. The one
   caller, `preparePoster`, passes none, so organisers get the same
   3 000 000-pixel render. The adapter tests that reach the scan pass
   30 000 pixels.

## Behaviours and their evidence

| Behaviour | Evidence |
| --- | --- |
| The job's Stryker command passes for borso-fr | `pnpm --filter @borso-app/borso-fr exec stryker run --incremental --incrementalFile reports/mutation/incremental.json` exits 0 here |
| borso-fr's unit run and its coverage gate are unchanged | `pnpm --filter @borso-app/borso-fr run test:core --coverage` passes with the same test count as on `main` |
| The job's Stryker command passes for pragma | the same command for `@borso-app/pragma` exits 0 here, its dry run included |
| The poster test runs well inside 5 s under Stryker | its duration in a Stryker sandbox, measured before and after |
| A poster upload still trims the same margins | `poster-pdf.core.test.ts` passes unchanged, and `pdf-poster.adapter.test.ts` asserts the same trimmed box at the smaller budget |
| The production render keeps its budget | `preparePoster` passes no option, and `selectRenderScale`'s default is pinned by `poster-pdf.core.test.ts` |
| Organisers see the same poster | `/visual-validation` uploads a PDF poster on the concert page of the preview |

## Out of scope

- Raising any test timeout or lowering any threshold.
- Changing the scan in `poster-pdf.core.ts`. It is not the cost under
  Stryker (measured above).
- Making `mutate-changed.sh` run Stryker when a workspace's Stryker or
  vitest config changes without a gated file. That detection gap is the
  after-merge kaizen's to weigh.
