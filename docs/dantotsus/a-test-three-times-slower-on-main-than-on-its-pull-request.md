---
date: 2026-12-29
introduced-at: implementation
detected-at: ci
severity: medium
related-pr: '#410'
fix-commits: [self]
eradication-kind: patch
eradication-paths: [patches/@stryker-mutator/instrumenter-counts-hits-in-a-map.patch, patches/@stryker-mutator/vitest-runner-reports-hits-as-objects.patch, scripts/stryker-hit-counter.test.ts]
time-to-detect: one push to main, then four days of mostly red runs
tags: [stryker, mutation, vitest, testing, pragma, ci, gates, vendor-quirk]
zone: stryker.shared.js
recurs: none (the earlier timeout entries are gates that slow each other; here the mutant numbers alone change the cost)
---

# full-suite: one pragma test exceeds its 5,000 ms limit on main, instead of the 2.5 to 4.9 s all 670 tests took on its pull request

## User impact

`full-suite` on `main` was red for 82.7 hours in nine episodes, from 26 November
to 29 December. This defect is five of them and 61.4 hours (measured from the
runs and their logs). No user of an app saw it. Every session of those days
started on a red `main`, and Pragma's mutants went ungraded.

| | Seen | Expected |
| --- | --- | --- |
| `app (pragma)` on `main`, 18 failed jobs | `renderPdfPosterAsPng … Test timed out in 5000ms`, before one mutant is tried | a mutation score |
| The same two tests on #410, among all 670 or 680 | 2.5 to 4.9 s for the whole set | the same on `main` |

## Causal chain

- `app (pragma)` is red. ACTUAL `Test timed out in 5000ms`, EXPECTED a score
  - The scan of 3,000,000 pixels takes about three times as long. ACTUAL 40.0, 33.8 and 22.9 s, EXPECTED 13.0, 14.7 and 6.5 s, as with the numbers of a pull request (net time of the 40 tests on a loaded machine, Node 24.24.0, the limit raised so that each run ends)
    - The mutants of `poster-pdf.core.ts` carry high numbers. #410 instrumented 25 files and about 1,500 mutants. `main` instruments over 330 files and about 15,100
      - ❌ Stryker counts each hit in a plain object keyed by that number, in `@stryker-mutator/instrumenter` 9.6.1

        ```js
        c = cov.perTest[ns.currentTestId] = cov.perTest[ns.currentTestId] || {};
        c[a[i]] = (c[a[i]] || 0) + 1;
        ```

        - V8 keeps integer keys in an array while they are dense, and in a dictionary once the first one is far from zero ([V8, fast properties](https://v8.dev/blog/fast-properties)). The scan alone costs 1.9 s of CPU from number 0 or 1,000, and 6.7 s from 1,100 (lowest of six, Node 24.24.0)
- Trigger: `scripts/stryker-hit-counter.test.ts`, with the patch taken out.

## Root cause of occurrence

*Thought a test costs the same on `main` as on the pull request that graded its
file, because the code, the test and the instrumentation are the same. Actually
Stryker's counter gets about three times slower once mutant numbers pass about a
thousand, so a test's cost depends on how many other files are instrumented with
it.* (Machine)

The old test and one mutated file, with only the first mutant number changed
from 0 to 14,000, timed out twice out of twice. The belief is inferred from
`scripts/mutate-changed.sh`, which says « A local run exists to predict that CI
run ».

An entry of 30 November held this defect first. It blamed the size of the
canvas and called the pass on #410 a near miss. The logs of #410 refute it.

## Detection failure causes

- **Pull request:** `--mutate` instruments the changed files alone, so the numbers stay low.
- **Local run:** it calls the same script and gets the same low numbers.
- **`main`:** the test sat at 97 % of its limit, so runs alternated green and red and read as flaky.
- **Stryker:** it prints one net total for the initial run, and no time per test.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it, with the canvas shrunk on 30 November | ours | the next hot loop in a mutated file repeats it. Every application but borso.fr numbers past 1,024 on `main` |
| Give Pragma the 60 s limit of Archipel | ours | not run. It hides the cost and keeps it |
| Run each application's whole initial run on every pull request | ours | 1 min 31 s for Pragma, 4 min 46 s for Borsouvertures, 4 min 43 s for Archipel on `main`, against five minutes for a pull request |
| Count the hits in a `Map` | [Stryker's `master`](https://github.com/stryker-mutator/stryker-js/blob/master/packages/instrumenter/src/util/syntax-helpers.ts) still counts in an object | chosen. The cost at number 14,000 returns to the cost at 0 |

The patch had to cost Archipel nothing, because one earlier run read 145 s
patched against 116 s as shipped. Each side ran four times, alternating, on
`blocker.core.ts` and its 1,498 tests, Node 24.24.0, one worker.

| First mutant number | Counter | CPU, s | Net time, s | Wall, s |
| --- | --- | --- | --- | --- |
| 0 | as shipped | 157, failed, 134, 152 | 228, failed, 160, 167 | 439, 464, 277, 296 |
| 0 | patched | 140, 123, 132, 142 | 208, 146, 150, 161 | 385, 279, 293, 313 |
| 14,000 | as shipped | 154, 125, 123, 138 | 255, 145, 125, 115 | 456, 254, 240, 236 |
| 14,000 | patched | 124, 124, 137, 139 | 185, 125, 159, 157 | 361, 264, 287, 278 |

Other sessions shared the machine, at a load of 24 to 49 on four cores, so the
CPU time is the figure to read. The patch is not slower. The failed run is
Stryker's « One or more tests resulted in an error », with the counter as
shipped. Its cause was not read.

## Countermeasure

The counter is a `Map`. Stryker's Vitest runner turns the maps back into objects
before it reports them, because the report is an object. On
`poster-pdf.core.ts` the verdicts are the same before and after, with 124
killed, 2 timed out and none survived (as shipped on Node 22, patched on 22 and 24).

## Eradication

A vendor patch, held by a test that instruments one scan alone and then after
five thousand other statements, and compares the two costs. The body of the
upstream pull request is beside the patch. It is not sent.

**Reference:** the commit adding this file.

```diff
-{ static: {}, perTest: {} }
+{ static: new Map(), perTest: {} }
-c[a[i]] = (c[a[i]] || 0) + 1;
+c.set(a[i], (c.get(a[i]) || 0) + 1);
```

The test with the patch taken out, three times out of three:

```text
AssertionError: expected 3.371098453716623 to be less than 2
```

With the patch the same ratio read 1.08, 0.99 and 0.98.

| Way | Run | Result |
| --- | --- | --- |
| a scan whose mutants carry the high numbers of main | `pnpm exec vitest run scripts/stryker-hit-counter.test.ts` | refused |
| a workspace whose setup changed, as #430 did | `scripts/mutate-changed.sh`, by its test « dry-runs a workspace whose setup changed » | refused |
| the files a widened mutate glob adds, as #527 did | `scripts/mutate-changed.sh`, by its test « mutates only the files a widened mutate glob adds » | refused |
| The 3,000,000 pixels of #410 with this patch, on a machine at a load of 26 | `pnpm exec stryker run --dryRunOnly --mutate`, from `apps/pragma`, on `apps/pragma/site/src/routes/concerts/poster-pdf.core.ts`, timed out once out of twice | passes |
| A page test that loses its kills in a file of another name, as #552 did | `echo apps/borsouvertures/site/src/routes/OpeningTrainerPage.test.tsx \| node scripts/paths-to-grade.ts` names no gated file | passes |
| A test helper that changes alone | `echo apps/borsouvertures/site/src/routes/trainer-page.test-utils.tsx \| node scripts/paths-to-grade.ts` names no gated file | passes |

The page test of #552 was tried and left out. Grading only the mutants a changed
test had killed on `main` finds the four survivors of #552. It costs too much on
an ordinary pull request.

| Pull request | Graded on top | Cost |
| --- | --- | --- |
| #552 | about 1,050 mutants (extrapolated from 10 files of 84) | not run whole. Its four survivors come back in 1 min 57 s |
| #596, whose mutation job took 2 min 44 s | 23 mutants in the 16 files sampled of 198 | 4 min 6 s more, beside 2 min 10 s for what it grades today |
| #612 | none, out of 845 killed mutants in 16 files sampled of 238 | none |
