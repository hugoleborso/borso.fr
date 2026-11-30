# Technical validation — Full suite green again on main

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (`plan/plan.md` absent, see A00)
- Branch: fix/full-suite-stryker
- Base: c08559a4257bd650c43e7a87ea2ce2bdde03c0e6
- Run at: 2026-11-30T12:45:25Z
- Round: 1
- Reviewed: 0310b4392fc15163d23077844be15bec7499e8bb
- Touched workspaces: @borso-app/borso-fr, @borso-app/pragma

HEAD stayed at the reviewed SHA for every run. The spec has no *Q.O.D.* or *Files to change* section. Category A takes its rows from *What ships*, and category D from *Behaviours and their evidence*, one row per table line. *Out of scope* holds three deferrals, skipped. No merge commit sits above the base (`git rev-list --merges` printed nothing).

1 use case routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | — | `docs/features/meta/full-suite-mutation-green/` holds `spec/` and `validation/` only | UNVERIFIABLE |
| A01 | What ships 1 | borso-fr gets a `vitest.mutation.config.ts` holding its test setup, importing nothing outside the app | apps/borso-fr/vitest.mutation.config.ts:1-12 | `import { defineConfig } from 'vitest/config';` … `environment: 'jsdom',` `setupFiles: ['./site/src/test-setup.ts'],` `include: ['site/src/**/*.test.{ts,tsx}'],` | PASS |
| A02 | What ships 1 | `vitest.config.ts` adds `coverageGate()` on top of it | apps/borso-fr/vitest.config.ts:5-11 | `export default mergeConfig(` `mutationConfig,` `defineConfig({ test: { coverage: coverageGate(), }, }),` | PASS |
| A03 | What ships 1 | Stryker loads the mutation config | apps/borso-fr/stryker.config.js:5 | `vitest: { configFile: 'vitest.mutation.config.ts' },` | PASS |
| A04 | What ships 1 | Both runs keep the same tests, environment and setup file | apps/borso-fr/vitest.config.ts (resolved) | Loading the merged config printed `"env": "jsdom"`, `"setup": ["./site/src/test-setup.ts"]`, `"include": ["site/src/**/*.test.{ts,tsx}"]`, `"thresholds": {"perFile": true, "statements": 100, …}`, identical to the base file's literal values | PASS |
| A05 | What ships 2 | `renderPdfPosterAsPng` takes an optional `pixelBudget` passed to `selectRenderScale` | apps/pragma/site/src/lib/pdf-poster.adapter.ts:35-43, :55 | `readonly pixelBudget?: number;` … `options: PosterRenderOptions = {},` … `scale: selectRenderScale(pageSize.width, pageSize.height, options.pixelBudget),` | PASS |
| A06 | What ships 2 | `selectRenderScale`'s default stays `POSTER_PIXEL_BUDGET` (3 000 000) | apps/pragma/site/src/routes/concerts/poster-pdf.core.ts:11, :122 | `export const POSTER_PIXEL_BUDGET = 3_000_000;` … `pixelBudget: number = POSTER_PIXEL_BUDGET,` (file not in the diff) | PASS |
| A07 | What ships 2 | The one caller, `preparePoster`, passes none | apps/pragma/site/src/lib/queries/concert-registrations.queries.ts:293 | `const image = isPdf ? await renderPdfPosterAsPng(file) : file;` (the only non-test caller, per grep) | PASS |
| A08 | What ships 2 | The adapter tests that reach the scan pass 30 000 pixels | apps/pragma/site/src/lib/pdf-poster.adapter.test.ts:27, :129, :153 | `const SMALL_PIXEL_BUDGET = 30_000;` … `renderPdfPosterAsPng(pdfFile(), { pixelBudget: SMALL_PIXEL_BUDGET })` in the happy-path and encode-failure tests. The no-2d-context test (:145) throws before the scan and keeps the default | PASS |
| A09 | Commit d70ab9b | The `workspace-test-config` marker moves with the `defineConfig` it names | docs/standards/blueprint-subjects.json:493 | `"apps/borso-fr/vitest.mutation.config.ts": { "defineConfig": "workspace-test-config" }`; `blueprint-indexing.ts --check` printed `Annotations are complete` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the five changed source files | exit 0, no diagnostics | PASS |
| B02 | knip clean | `pnpm knip` | exit 0, configuration hints only, none about `vitest.mutation.config.ts` or `PosterRenderOptions` | PASS |
| B03 | No abbreviations / 1-letter locals, names carry intent | read in full | `SMALL_PIXEL_BUDGET`, `PosterRenderOptions`, `mutationConfig`, `options.pixelBudget`; none found | PASS |
| B04 | Magic numbers and strings are named constants | read in full | `30_000` is `SMALL_PIXEL_BUDGET` (adapter.test.ts:27); config globs keep `CONFIG_FILES_THAT_RERUN_EVERY_TEST` | PASS |
| B05 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` | one hit, the string `'the canvas could not be encoded as a PNG'` at pdf-poster.adapter.ts:31, not a type assertion | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read in full | no array access added; `canvases[0]` at adapter.test.ts:138 is pre-existing and passed to a matcher | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none found | PASS |
| B08 | Standards checklist: "a comment documents something the code cannot say" (01-naming) | read in full | no comment added; the only moved comment is the `@FollowsBlueprint` marker | PASS |
| B09 | Standards checklist: "a test name states the behaviour and the condition" (10-testing) | read in full | test names unchanged; `'draws the first page within the pixel budget, trims its white margins and answers a PNG'` still matches the budgeted call | PASS |
| B10 | Standards checklist: "a file name says what the file holds" (01-naming) | read in full | `vitest.mutation.config.ts` matches the name used by the other six apps (`ls apps/*/vitest.mutation.config.ts`) | PASS |
| B11 | Test setup changes rerun every test | `forceRerunTriggers: CONFIG_FILES_THAT_RERUN_EVERY_TEST` = `['**/{vitest,vite}.config.*']` at apps/borso-fr/vitest.mutation.config.ts:3 | The setup, environment and include now live in `vitest.mutation.config.ts`, which that glob does not match. Probe: one line appended to that file only, then `vitest run --changed HEAD` in apps/borso-fr printed `No test files found, exiting with code 0`. On the base, the same settings sat in `vitest.config.ts`, which the glob matches. So the pre-push gate (`.husky/pre-push:298`, `test:core --changed "$push_base"`) runs no borso-fr test for a push that edits only the test setup. CI's `test:core --coverage` (ci.yml:320) runs the whole suite, which is why this is non-blocking. Introduced: this branch; Fix size: one line (add `'**/vitest.mutation.config.*'` to the trigger list) | FAIL (non-blocking) |

Other `reviewer` bullets (vocabulary, invariants, repositories, transactions, rate limits, routes, labels, 375 px, styling, i18n, disable comments, pre-commit checks) concern nothing this diff touches. No `VOCABULARY.md` or `INVARIANTS.md` changed.

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr exec vitest run --changed $(git rev-parse c08559a…) --reporter=verbose` | 0, 20 files, 353 tests | PASS |
| C02 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr run test:core --coverage` | 0, 20 files, 353 tests, 100% statements, branches, functions and lines | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse c08559a…) --coverage --reporter=verbose` | 0, 496 files, 4735 tests, the three `pdf-poster.adapter.test.ts` tests named (41 ms, 4 ms, 15 ms) | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse c08559a…) --reporter=verbose` | 0, 60 files, 567 tests | PASS |
| C05 | @borso-app/pragma | `scripts/mutate-changed.sh $(git rev-parse c08559a…) apps/pragma apps/borso-fr` | 0, `pdf-poster.adapter.ts` 24 killed, 0 survived; borso-fr has no gated file in the diff | PASS |
| C06 | @borso-app/pragma | `stryker run --mutate site/src/routes/concerts/poster-pdf.core.ts,site/src/lib/pdf-poster.adapter.ts` (the core the shrunken adapter test also exercises) | 0, 148 killed, 2 timeout, 0 survived | PASS |
| C07 | both | every `*.utils.ts` has a sibling test | no `*.utils.ts` added or changed; borso-fr's and pragma's existing ones run under C01 and C03 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The job's Stryker command passes for borso-fr | `pnpm --filter @borso-app/borso-fr exec stryker run --incremental --incrementalFile <scratch>/borso-inc.json`: `Initial test run succeeded. Ran 351 tests`, `All files … 651 killed, 1 timeout, 0 survived`, `Final mutation score of 100.00`, exit 0. On the base this step fails at `vitest.config.ts:2:29 Could not resolve "../../scripts/vitest-coverage-gate"` (spec), the import now absent from the file Stryker loads | PASS |
| D02 | borso-fr's unit run is unchanged (same test count) | C02: `Tests 353 passed (353)`; the include glob is byte-identical to the base's (`site/src/**/*.test.{ts,tsx}`), so the count cannot move | PASS |
| D03 | borso-fr's coverage gate is unchanged | resolved config holds `coverageGate()`'s `thresholds: { perFile: true, statements: 100, … }` (A04); C02 prints 100% on all four metrics | PASS |
| D04 | The job's Stryker command passes for pragma, its dry run included | `pnpm --filter @borso-app/pragma exec stryker run --dryRunOnly` with all 335 gated files instrumented (15 006 mutants): `Initial test run succeeded. Ran 3593 tests in 4 minutes and 13 seconds`, exit 0. The full 15 006-mutant run was not executed here; the mutants of the two files the diff affects all die (C05, C06) | PASS |
| D05 | The poster test runs well inside 5 s under Stryker | C06 instruments `poster-pdf.core.ts`, the scan the spec names as the cost, and the dry run of the 43 related tests took `net 542.43 ms` together, against 985 to 1 146 ms for the poster test alone before (spec) | PASS |
| D06 | A poster upload still trims the same margins: `poster-pdf.core.test.ts` passes unchanged | file absent from the diff; it runs in C03 and kills 124 core mutants in C06 | PASS |
| D07 | `pdf-poster.adapter.test.ts` asserts the same trimmed box at the smaller budget | `it('draws the first page within the pixel budget, trims its white margins and answers a PNG', …)` at apps/pragma/site/src/lib/pdf-poster.adapter.test.ts:125; `expect(context.drawImage).toHaveBeenCalledWith(canvases[0], 2, 1, 29, 40, 0, 0, 29, 40);` at :138, the same line as base :136 | PASS |
| D08 | The production render keeps its budget: `preparePoster` passes no option | `it('draws a PDF poster to a PNG, then uploads that PNG and saves its key', …)` at apps/pragma/site/src/components/organisms/ConcertPublicPagePanel.test.tsx:189; `expect(renderPdfPosterAsPng).toHaveBeenCalledWith(pdf);` at :204 fails if `preparePoster` ever passes an options object | PASS |
| D09 | `selectRenderScale`'s default is pinned | `it('scales a page so its drawing fits the pixel budget', …)` at apps/pragma/site/src/routes/concerts/poster-pdf.core.test.ts:90; `expect(selectRenderScale(1_000, 750)).toBeCloseTo(2, 5);` and `expect(POSTER_PIXEL_BUDGET).toBe(3_000_000);` at :91, :93 | PASS |
| D10 | Organisers see the same poster | routed to /visual-validation | — |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff c08559a…HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints 0 lines; the module-level grep on the changed files finds no `let` or `new Map`/`new Set`. The adapter keeps no state across calls | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B11 — borso-fr's test setup moved to `vitest.mutation.config.ts`, which `forceRerunTriggers` does not match, so a pre-push that edits only that file runs zero borso-fr tests.

## Notes

- A00: no plan was written. The files were taken from the diff, which matches the spec's two *What ships* items exactly.
- D04: should the full 15 006-mutant pragma run be required evidence, or is the dry run (the step that failed six runs of seven) plus the mutants of the touched files enough? CI's `full-suite` will run it at merge.
- B11 concerns every app whose mutation config feeds its main config. Only borso-fr does so today (`grep -l vitest.mutation.config apps/*/vitest.config.ts`). Would `'**/vitest*.config.*'` in the shared trigger constant fit all apps better than a borso-fr-only line?
- The spec's *Out of scope* defers to a kaizen the gap where `mutate-changed.sh` skips a workspace whose Stryker or vitest config changed without a gated file. This branch is an example of it: C05 ran no Stryker for borso-fr, and D01 had to be run by hand.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
