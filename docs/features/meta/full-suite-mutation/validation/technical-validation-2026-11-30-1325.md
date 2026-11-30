# Technical validation — full-suite green again on main

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent
- Branch: fix/full-suite-mutation
- Base: c5ac4d18cd709888018fd9938e2383c46f32f231
- Run at: 2026-11-30T13:34:58Z
- Round: 1
- Reviewed: abc14c1c10aa46ddcc1fe5e6f096ac21312a737e
- Touched workspaces: @borso-app/pragma, @borso-app/borso-fr, root (scripts/)

The spec is in the short form (Goal, Data shape, Behaviour, Out of scope). Categories A and D are built from its *Data shape* and *Behaviour* bullets. The two *Out of scope* bullets are deferrals and get no row. 0 use cases routed to /visual-validation; out of scope for this report.

`git rev-list --merges` prints abc14c1c1, a merge of `origin/main`. Its second parent is the base itself, so it brought nothing: the first-parent file list and `git diff <base>...HEAD` are the same 11 files. HEAD stayed at the reviewed SHA for every run. The working tree was clean apart from this report and the two friction lines logged to `docs/kaizen/fix/full-suite-mutation.md`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | n/a | `docs/features/meta/full-suite-mutation/` holds only `spec/` | UNVERIFIABLE (non-blocking) |
| A01 | Data shape 1 | `renderPdfPosterAsPng(file, pixelBudget = POSTER_PIXEL_BUDGET)` | apps/pragma/site/src/lib/pdf-poster.adapter.ts:37-40, 52 | `export async function renderPdfPosterAsPng(` / `pixelBudget: number = POSTER_PIXEL_BUDGET,` / `scale: selectRenderScale(pageSize.width, pageSize.height, pixelBudget),` | PASS |
| A02 | Data shape 1 | The only production caller still passes the file alone | apps/pragma/site/src/lib/queries/concert-registrations.queries.ts:293 | `const image = isPdf ? await renderPdfPosterAsPng(file) : file;` (grep finds no other non-test caller) | PASS |
| A03 | Data shape 2 | borso-fr `vitest.mutation.config.ts` holds one `pure` project over `site/src/**/*.{core,utils,adapter}.test.ts` | apps/borso-fr/vitest.mutation.config.ts:9-16 | `name: 'pure',` / `'site/src/**/*.core.test.ts',` / `'site/src/**/*.utils.test.ts',` / `'site/src/**/*.adapter.test.ts',` | PASS |
| A04 | Behaviour 1 | borso-fr's Stryker run reads `vitest.mutation.config.ts` | apps/borso-fr/stryker.config.js:5 | `vitest: { configFile: 'vitest.mutation.config.ts' },` | PASS |
| A05 | Behaviour 1 | The mutation config imports nothing outside the app folder | apps/borso-fr/vitest.mutation.config.ts:1 | `import { defineConfig } from 'vitest/config';` is its only import | PASS |
| A06 | Behaviour 1 | `app (borso-fr)` passes | apps/borso-fr (full `pnpm exec stryker run`, run here) | HEAD: `Ran 344 tests in 11 seconds`, `Final mutation score of 100.00 is greater than or equal to break threshold 100`, exit 0. Base `stryker.config.js` as a probe: `vitest.config.ts:2:29: ERROR: Could not resolve "../../scripts/vitest-coverage-gate"`, exit 1 | PASS |
| A07 | Behaviour 2 | The two scanning tests pass a sixteenth of the budget, a 500 x 375 canvas | apps/pragma/site/src/lib/pdf-poster.adapter.test.ts:7, 130, 136, 155 | `const A_SIXTEENTH_OF_THE_BUDGET = POSTER_PIXEL_BUDGET / 16;` / `renderPdfPosterAsPng(pdfFile(), A_SIXTEENTH_OF_THE_BUDGET)` / `[500, 375],` | PASS |
| A08 | Behaviour 2 | The test that fails before any scan keeps the default and asserts 2000 x 1500 | apps/pragma/site/src/lib/pdf-poster.adapter.test.ts:146-147 | `await expect(renderPdfPosterAsPng(pdfFile())).rejects.toThrow('no 2d canvas context');` / `toEqual([[2000, 1500]])` | PASS |
| A09 | Behaviour 2 | `app (pragma)` passes | apps/pragma (Stryker) | Not run: a full pragma mutation run takes about an hour. The failure was a dry-run timeout, and a full-instrumentation dry run passes here: `Instrumented 335 source file(s) with 15006 mutant(s)`, `Initial test run succeeded. Ran 3593 tests in 3 minutes and 33 seconds`, exit 0. Whether every mutant is then killed is not shown | UNVERIFIABLE |
| A10 | Data shape 3 | A workspace is a folder holding `stryker.config.js` (`.`, `apps/*`, `infra/cdk`, `packages/*`) | scripts/mutate-changed.sh:168-169, 175 | `find . -maxdepth 3 -name stryker.config.js -not -path '*/node_modules/*'` / `if [ -f "$workspace/stryker.config.js" ]; then echo "$workspace"; fi`. The find prints exactly `.`, the 7 `apps/*`, `infra/cdk` and `packages/shared` here | PASS |
| A11 | Behaviour 3 / Data shape 3 | A change to a workspace's `stryker.config.js` or a `vitest*.config.*` beside it dry-runs that workspace | scripts/mutate-changed.sh:172-181 | `grep -E '(^\|/)(stryker\.config\.js\|vitest[^/]*\.config\.[cm]?[jt]s)$'` / `pnpm --dir "$workspace" exec stryker run --dryRunOnly` | PASS |
| A12 | Behaviour 3 | ...unless a real mutation run already covers it | scripts/mutate-changed.sh:108, 122, 136, 152, 179 | `mutated_workspaces+=("apps/$app")` / `if printf '%s\n' "${mutated_workspaces[@]}" \| grep -qxF "$workspace"; then continue; fi` | PASS |
| A13 | Behaviour 3 | A change to `stryker.shared.js` or `stryker-zero-test-guard.js` dry-runs every workspace | scripts/mutate-changed.sh:167 | `if echo "$changed" \| grep -qxE 'stryker\.shared\.js\|stryker-zero-test-guard\.js'; then` | PASS |
| A14 | Behaviour 3 | It runs on a pull request | .github/workflows/ci.yml:403-404, 433 | `mutation:` / `if: github.event_name == 'pull_request'` / `- run: scripts/mutate-changed.sh "origin/${{ github.base_ref }}"` (unchanged, no path filter) | PASS |
| A15 | Behaviour 3 | PR #430 would have failed its `mutation` job on borso-fr | 44b40bf3c touched `apps/borso-fr/vitest.config.ts` and no borso-fr gated file | A11 selects `apps/borso-fr` for that change. Its dry run with the base `stryker.config.js` exits 1 (A06 probe), and A16 shows a failed dry run fails the script | PASS |
| A16 | Behaviour 3 | A failed dry run fails the job | scripts/mutate-changed.sh:94, 185-187 | `"$@" \|\| failed+=("$label")` / `exit 1` | PASS |

## B. Code cleanliness

Files read in full: `apps/borso-fr/stryker.config.js`, `apps/borso-fr/vitest.mutation.config.ts`, `apps/pragma/site/src/lib/pdf-poster.adapter.ts`, and the changed hunk of `scripts/mutate-changed.sh` with its header. The diff changes no `VOCABULARY.md` or `INVARIANTS.md`. Blueprint index regenerated with `scripts/reports.sh blueprints`.

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 5 changed TS/JS files | exit 0, no diagnostics | PASS |
| B02 | knip clean | `pnpm exec knip` | exit 0. Only the 8 configuration hints `main` already prints. `apps/borso-fr/vitest.mutation.config.ts` is not reported, as `docs/knowledge/knip-does-not-follow-a-stryker-vitest-config.md` predicts for app workspaces | PASS |
| B03 | No abbreviations / 1-letter locals | read in full | none found. Names such as `A_SIXTEENTH_OF_THE_BUDGET`, `exitOfEachStrykerCall`, `setup_workspaces`, `mutated_workspaces` | PASS |
| B04 | Magic numbers and strings are named | read in full | The budget fraction is `A_SIXTEENTH_OF_THE_BUDGET` (adapter.test.ts:7). The default budget is `POSTER_PIXEL_BUDGET` (adapter.ts:39). `500, 375` and `2000, 1500` are expected values in assertions | PASS |
| B05 | Type assertions only `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)'` | One hit, prose: `'the canvas could not be encoded as a PNG'` at adapter.ts:32 (pre-existing string) | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read in full | `calls[0]` / `calls[1]` at mutate-changed.test.ts:121, 124 go into `expect()`, which accepts `undefined`, after `toHaveLength(2)` | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none found | PASS |
| B08 | Standards checklist, 01-naming: "a comment documents something the code cannot say" | read in full | The new block at mutate-changed.sh:160-166 gives the reason (configs are read by every run and listed by no gated file) and the incident. It does not restate the code | PASS |
| B09 | Standards checklist, 10-testing: "a test name states the behaviour and the condition" | read in full | `'sizes the page to the poster budget by default, and still lets the document go when the browser has no 2d canvas'` (adapter.test.ts:143). `'skips the dry run of a workspace a real mutation run already covers'` (mutate-changed.test.ts:110) | PASS |
| B10 | Standards checklist, 01-naming: "a file name says what the file holds" | read in full | `scripts/mutate-changed.test.ts` sits beside `mutate-changed.sh`, like `scripts/kaizen.test.ts` and `scripts/check-app-registration.test.ts`. `vitest.mutation.config.ts` matches the 7 other workspaces' name | PASS |
| B11 | Blueprint marker | `// @FollowsBlueprint workspace-test-config` | apps/borso-fr/vitest.mutation.config.ts:3. The file has the same shape as `apps/pragma/vitest.mutation.config.ts`. It needs no aliases because borso-fr has no `@site` / `@domain` import | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | root (scripts/) | `pnpm exec vitest run --changed $(git rev-parse c5ac4d18c…) --reporter=verbose` | 0. Ran `scripts/mutate-changed.test.ts`, 5 passed | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse c5ac4d18c…) --coverage --reporter=verbose` | 0. 17 files and 142 tests, including the three `site/src/lib/pdf-poster.adapter.test.ts` tests. Coverage gate held | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse c5ac4d18c…) --reporter=verbose` | 0. `No test files found`, as expected: the diff touches no `api/` file | PASS |
| C04 | @borso-app/pragma | `scripts/mutate-changed.sh $(git rev-parse c5ac4d18c…) apps/pragma/site/src/lib/pdf-poster.adapter.ts apps/pragma/site/src/lib/pdf-poster.adapter.test.ts` | 0. `pdf-poster.adapter.ts \| 100.00 \| 100.00 \| 24 killed \| 0 survived` | PASS |
| C05 | @borso-app/borso-fr | `pnpm --filter @borso-app/borso-fr exec vitest run --changed …` printed `No test files found` because no test imports a Stryker or mutation config. The configs were exercised instead by `scripts/mutate-changed.sh $(git rev-parse c5ac4d18c…) apps/borso-fr`, which took the new dry-run path (`apps/borso-fr: dry run, its mutation setup changed`, 344 tests, exit 0), and by a full `stryker run` in apps/borso-fr | 0 / 0. 953 mutants found, 652 tested, 100.00 score | PASS |
| C06 | `*.utils.ts` siblings | `find apps/borso-fr/site/src apps/pragma/site/src/lib -name '*.utils.ts'` vs `*.utils.test.ts` | Every borso-fr `.utils.ts` has its sibling test (keyboard, painting, palettes, titles, url-state, i18n). The diff adds no `.utils.ts` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: borso-fr's Stryker run reads a config that builds in its sandbox | **structural:** `vitest: { configFile: 'vitest.mutation.config.ts' }` at apps/borso-fr/stryker.config.js:5, with its only import `vitest/config` (vitest.mutation.config.ts:1). Exercised end to end by the full borso-fr Stryker run in C05, where the base config fails (A06) | PASS |
| D02 | B2: the scanning tests draw a 500 x 375 canvas | `it('draws the first page within the pixel budget, trims its white margins and answers a PNG', …)` at apps/pragma/site/src/lib/pdf-poster.adapter.test.ts:126. Fails if the budget were ignored: `[500, 375],` at :136 | PASS |
| D03 | B2: the default budget stays tested at 2000 x 1500 | `it('sizes the page to the poster budget by default, …')` at pdf-poster.adapter.test.ts:143, `expect(canvases.map((canvas) => [canvas.width, canvas.height])).toEqual([[2000, 1500]]);` at :147. C04 shows no mutant of the default survives | PASS |
| D04 | Data shape 1: the production caller passes the file alone | **structural:** `renderPdfPosterAsPng(file)` at concert-registrations.queries.ts:293. The default is pinned by D03 | PASS |
| D05 | B3: a workspace's Vitest config change dry-runs that workspace | `it('dry-runs the one workspace whose Vitest config changed', …)` at scripts/mutate-changed.test.ts:87, `expect(calls).toEqual(['--dir apps/web exec stryker run --dryRunOnly']);` at :94 | PASS |
| D06 | B3: a workspace's `stryker.config.js` change dry-runs it, and a failed dry run fails the script, naming the workspace | `it('fails, naming the workspace, when its dry run fails', …)` at mutate-changed.test.ts:137 changes `apps/game/stryker.config.js`. `expect(status).toBe(1);` at :143 and `expect(stderr).toContain('apps/game: dry run, its mutation setup changed');` at :144 | PASS |
| D07 | B3: a `vitest.mutation.config.ts` change dry-runs its workspace | `it('skips the dry run of a workspace a real mutation run already covers', …)` at mutate-changed.test.ts:110 changes `apps/game/vitest.mutation.config.ts`. `expect(calls[1]).toBe('--dir apps/game exec stryker run --dryRunOnly');` at :124 | PASS |
| D08 | B3: no dry run where a real mutation run already covers the workspace | Same test at :110. `expect(calls).toHaveLength(2);` at :120 and `expect(calls[0]).toMatch(/^--filter @borso-app\/web exec stryker run .*--mutate site\/src\/menu\.core\.ts$/)` at :121 | PASS |
| D09 | Data shape 3: a Vitest config in a folder without `stryker.config.js` starts nothing | `it('runs nothing for a Vitest config in a folder Stryker never starts in', …)` at mutate-changed.test.ts:127, `expect(calls).toEqual([]);` at :134 | PASS |
| D10 | B3: a change to `stryker.shared.js` dry-runs every workspace | `it('dry-runs every workspace when the shared Stryker config changes', …)` at mutate-changed.test.ts:97. `expect(calls).toEqual([ '--dir . exec …', '--dir apps/game exec …', '--dir apps/web exec …' ])` at :103 | PASS |
| D11 | B3: a change to `stryker-zero-test-guard.js` dry-runs every workspace | (none found). No test changes `stryker-zero-test-guard.js`. Failing case: delete `\|stryker-zero-test-guard\.js` from the regex at scripts/mutate-changed.sh:167. A commit that changes only `stryker-zero-test-guard.js` then dry-runs nothing, and all five tests stay green. The code is correct today | FAIL (non-blocking) |
| D12 | B3: PR #430's change would have failed the job on borso-fr | D05 (a `vitest.config.ts` change selects its workspace) plus D06 (a failed dry run exits 1). The real borso-fr failure was reproduced by hand in A06 | PASS |
| D13 | B1, B2: `app (borso-fr)` and `app (pragma)` pass in `full-suite` | No test can assert this. It is the `full-suite` job itself. borso-fr was run in full (C05). pragma was dry-run only (A09) | UNVERIFIABLE |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Database writes and per-process state | `git diff c5ac4d18c...HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The diff touches no `api/` file. The only new module-level state is `const directories: string[] = [];` in the test file scripts/mutate-changed.test.ts:28, which `afterEach` empties. It is not API code | PASS |

## Blocking findings

- none

## Non-blocking findings

- A00: no plan. Files were taken from the diff.
- D11: no test pins that a `stryker-zero-test-guard.js` change dry-runs every workspace. A single extra `it` that changes that file and expects the same three calls as D10 would close it.

## Notes

- A09 / D13 (UNVERIFIABLE): pragma's full Stryker run was not run (about an hour). The full-instrumentation dry run, where both timeouts were measured, passes in 3 min 33 s. A green `full-suite` on `main` after merge is the only proof of "`app (pragma)` passes".
- Question: under `set -u`, `"${mutated_workspaces[@]}"` on an empty array (scripts/mutate-changed.sh:179) aborts with "unbound variable" on bash older than 4.4. CI's Ubuntu bash and the bash here pass (D05 runs that path). Does any machine that runs this script locally resolve `#!/usr/bin/env bash` to macOS's bash 3.2?
- Question: a `stryker.shared.js` change now dry-runs all 10 workspaces one after another in the 60-minute `mutation` job. pragma's dry run took 3 min 41 s here, and the other 9 were not timed. Is the sum known to stay well under the job timeout alongside the real runs?
- shellcheck is not installed in this sandbox and no CI step runs it, so the `# shellcheck disable` lines kept around the new code were not checked. Logged to the kaizen file.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
