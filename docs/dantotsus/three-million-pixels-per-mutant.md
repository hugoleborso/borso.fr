---
date: 2026-11-30
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: '#410'
fix-commits: [self]
eradication-level: 5
eradication-paths: [docs/knowledge/a-timeout-under-parallel-gates-is-not-a-regression.md]
time-to-detect: one push to main, then four days of mostly red runs
tags: [stryker, mutation, vitest, testing, pragma, ci, gates]
zone: apps/pragma/site/src/lib/pdf-poster.adapter.test.ts
recurs: none (the earlier timeout entries are contention between gates; here the test alone does too much work under instrumentation)
---

# Three million pixels per mutant

## User impact

The operator relies on `full-suite` to say whether pragma still kills every mutant. From cf9fb626a (PR #410, 2026-11-26) to c08559a (2026-11-30), pragma's job failed 16 of 23 completed runs on `main`. Each failure stopped Stryker before it tested a single mutant (measured from the runs list and each job's log).

| | Seen | Expected |
| --- | --- | --- |
| `app (pragma)` on main, job 141753756247 | `renderPdfPosterAsPng draws the first page … Test timed out in 5000ms`, then `There were failed tests in the initial test run` | a mutation score of 100 |
| The same two tests, run plainly | 266 ms and 407 ms | well under the 5,000 ms budget, as they were |

## Causal chain

- Stryker's dry run failed because one of two `renderPdfPosterAsPng` tests passed 5,000 ms. The test that failed changed from run to run (measured over 22 job logs).
  - Under Stryker's dry run, the two tests took 4,827 ms and 4,878 ms (measured locally on 2026-11-30, Node 22, with a timing probe since removed). That is 97% of the budget, so runner load decided the verdict.
    - Each test scanned a 2,000 x 1,500 canvas, 3,000,000 pixels, through `findContentBounds` in `poster-pdf.core.ts`. Stryker instruments that file, so every pixel ran mutant switches and per-test coverage counters. That made the scan about 18 times slower than the plain run.
      - The canvas was that big because the adapter always scales the page to `POSTER_PIXEL_BUDGET`, and the test had no way to ask for less:

        ```ts
        export async function renderPdfPosterAsPng(file: File): Promise<File> {
          …
          const viewport = page.getViewport({
            scale: selectRenderScale(pageSize.width, pageSize.height), // ❌ always 3,000,000 pixels
          });
        ```

## Root cause of occurrence

*Thought a test that takes a few hundred milliseconds has room to spare under its 5 s budget, actually Stryker's instrumentation multiplies the cost of every statement a test runs in a mutated file, so a hot loop over a production-sized input costs about 18 times more there.*

Stryker's `perTest` coverage records, for each test, every mutant it reaches. So every instrumented statement in the loop does extra work on every pixel. Vitest's default budget, which `apps/pragma/vitest.mutation.config.ts` keeps, is 5 s. Vitest 4.1.12 sets it in `dist/chunks/coverage.DM_a_rWm.js`, read this session:

```js
resolved.testTimeout ??= resolved.browser.enabled ? 15e3 : 5e3;
```

## Detection failure causes

- **Local validation:** pre-push runs no mutation since 2026-10-29.
- **CI on the pull request:** PR #410's `mutation` job instrumented `poster-pdf.core.ts` too, among 25 files. Its four logs read 2.5 to 4.9 s for all 670 or 680 tests, so the pass was no near miss (measured on 2026-12-29). `main` numbers about 15,100 mutants, and Stryker's hit counter costs about three times more once those numbers pass a thousand (measured: 1.9 s of CPU for the scan from number 0, 5.8 s from 14,000).
- **Plain suites:** the `core` project gives pragma tests 60 s, and the test took 266 ms there. Nothing reported how slow it would be under instrumentation.
- **Monitoring:** `full-suite` failed on cf9fb626a itself and commented on the commit. Seven green runs among the next 22 made it read as flaky, and nobody fixed it for four days.

## Countermeasure

`renderPdfPosterAsPng` takes the pixel budget as a parameter, defaulting to `POSTER_PIXEL_BUDGET`, so the production caller is unchanged. The two tests that scan pass a sixteenth of it, a 500 x 375 canvas with the same ink and the same trimmed 29 x 40 result. The test that fails before any scan keeps the default and asserts the 2,000 x 1,500 canvas, so the real budget stays tested. Verified with the workflow's command, `pnpm --filter "@borso-app/pragma" exec stryker run --incremental --incrementalFile reports/mutation/incremental.json`: the dry run ran 3,593 tests in 3 min 47 s, with 7.6 s of net test time against 17 to 19 s before the fix. The run ended `Final mutation score of 100.00`, exit 0, after 55 min 48 s (measured 2026-11-30 on Node 22, four cores).

The pragma mutation config's 5 s budget is unchanged. Raising it would hide the next hot loop.

## Eradication

**Type:** knowledge (level 5)

**Reference:** the commit adding this file.

On 2026-12-29 a branch patched that counter in `node_modules`, and dropped the patch before it merged. Stryker counts hits to stop a mutant that loops forever, and its documentation says nothing of loops over millions of items (read that day). The abnormal use was ours: one test sent a production-sized canvas through a mutated loop. Since it was shrunk, none of the 8 red runs of December came from it, with the counter as shipped (measured). With every one of Pragma's 440 mutated files instrumented, its 18 tests take 0.95 s net together (measured on 2026-12-29).

No check can tell, before it runs, that a test will push a big input through a mutated file. A gate on dry-run duration would trip on runner load, which `a-timeout-under-parallel-gates-is-not-a-regression.md` already shows is unreliable. So the lesson goes where the symptom shows. That entry's `triggers` include `Test timed out in \d+ms`, the exact line Stryker printed, and it now has a section on a test that is slow only under instrumentation. It says how to recognise it and how to shrink the input without weakening the assertion.

**Proof it can fail:** the entry's output trigger matched this session's first reproduction: the hook printed it after `stryker run --dryRunOnly` printed `Test timed out in 5000ms`.

**Similar instances:** `grep -rn "POSTER_PIXEL_BUDGET\|getImageData" apps/*/site/src --include=*.test.ts --include=*.test.tsx` finds only this adapter test and the core test, which uses images of a few dozen pixels.
