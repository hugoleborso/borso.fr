# Technical validation — A pull request hears back in five minutes, and is checked as much

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/ci-under-five-minutes
- Base: c3221a7423949fc34bae6fcb21047dfeae81b468
- Run at: 2026-12-27T06:36:08Z
- Round: 1
- Reviewed: 24584262adb9df06af4fb43eaa49e36c60664077
- Touched workspaces: @borso-app/archipel, @borso-app/pragma, @borso-app/borsouvertures, @borso/shared, repository tooling (`scripts/`, `.github/`)

The spec is in the short form. Category A has a row per claim of *Behaviours*, and files come from the diff. 0 use cases routed to /visual-validation. The *Success* figure can only be read after a week of runs, so it has no row.

The brief named `@borso-app/archipel` alone. I ran every touched workspace. "CI run" below is `ci.yml` run 52067430981, on the reviewed SHA.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | "Every test that ran before still runs", "A file that is split keeps each of its cases" | the split files of archipel and pragma | `vitest list` on the base and on HEAD: archipel 3673 and 3673 cases, borsouvertures 3022 and 3022, pragma 8496 and 8500. The only titles that differ are 24 bot games whose `describe` was renamed, all present under the new name. Browser files, read by hand: same cases on the same window sizes | PASS |
| A02 | 1 | "with the same assertions or stricter ones" | apps/pragma/site/src/one-missing-read-walk.test-utils.tsx:95-97, 161-165 | `const route = Object.keys(READ_GROUPS).find((path) => matchPath(path, read) !== null);` now makes the walk leave out a read the base walked. I recorded the walked reads on both sides: 254 on the base, 211 on HEAD. 43 of the 44 addresses lose `/api/concert-registrations/concerts/<id>/registrations`. **Failing case:** `/improvements` reads `collections.registrations` with a bare `useLiveQuery`, the pattern of `setlists.queries.ts:23`, and shows "Nobody has signed up" when it is empty. That read is refused with a 400, and the page states something false. With this change in the page, the base test fails on `/improvements` and `one-missing-read.other-pages.test.tsx` passes. Standard 06 records the narrowing, and the spec denies it | FAIL (blocking) |
| A03 | 1 | "No test is skipped, no coverage or mutation threshold is lower", "no file is newly excluded" | scripts/vitest-coverage-gate.ts:17; apps/pragma/vitest.config.ts:86; apps/archipel/vitest.config.ts:50 | Thresholds stay at `statements: 100, branches: 100, functions: 100, lines: 100`. The one new `exclude: [TESTS_OF_GATED_FILES]` is the `include` of the sibling project. No `.skip` or `.only` is added | PASS |
| A04 | 1 | "no time limit is longer" | apps/pragma/site/src/fake-clock.test-utils.ts:4 | Test and hook timeouts are unchanged. `LONGEST_WAIT_MS = 5_000` replaces waits that had Testing Library's default of 1 s in `band-without-network.test.tsx`:215, 222, 224, 365, 381, 402. **Failing case:** a sign-in button that stays disabled for 3 s failed at 1 s, and now passes on the fake clock (read from the code, not run) | FAIL (non-blocking) |
| A05 | 2 | Pure files held to 100 %, over the tests of the gated files alone, in Pragma and Archipel | .github/workflows/ci.yml:338 | `'exec vitest run --project core'` with `--coverage`. `app-tests (archipel)` and `app-tests (pragma)` are green in the CI run | PASS |
| A06 | 2 | "A gated file no test covers still fails" | scripts/vitest-coverage-gate.ts | Probe: an untested `apps/archipel/domain/zz-probe.core.ts` under `--project core --coverage` gave exit 1 and `Coverage for lines (0%) does not meet global threshold (100%) for domain/zz-probe.core.ts` | PASS |
| A07 | 2 | "each test file belongs to exactly one project" | apps/pragma/vitest.config.ts:69, 86; apps/archipel/vitest.config.ts:37, 50 | `vitest list`: 351 files in archipel and 768 in pragma, none in two projects, and no base file missing | PASS |
| A08 | 3 | Several workers, one database per worker | packages/shared/persistence/database/local-schema.setup.ts:68; apps/pragma/vitest.config.ts:39; apps/archipel/vitest.config.ts:70 | `CREATE DATABASE "${name}" TEMPLATE "${template}"`, `maxWorkers: 4`, and each worker reads `VITEST_POOL_ID`. A project outside the first group throws | PASS |
| A09 | 4 | Changed statements, or the whole file when it is new or its test is new or lost a line | scripts/changed-statements.ts:20-32 | `if (!isInMergeBase(path) \|\| isTestWeaker(path)) return [file];` | PASS |
| A10 | 4 | "The whole tree is graded on `main`" | .github/workflows/full-suite.yml | The step `Mutation testing, every pure file` takes no `--mutate` and is unchanged | PASS |
| A11 | 5 | Tests of the applications that import a changed shared module, directly or not, and all of them for an untraced file | .github/workflows/ci.yml:278; scripts/deploy/shared-module-importers.core.ts | `if (exported.length === 0) return everyApp;`. Run on each non-test file of `packages/shared`: `signing-secret.repository.ts`, exported by nobody, gives its 6 indirect importers, and `tsconfig.json` gives all 9 | PASS |
| A12 | 6 | A file past 20 % and 30 s fails its job and is named, in the pure suites and archipel's browser suite | scripts/test-file-share.setup.ts:10-12; ci.yml:341, 347, 419, 545 | Probe with a 31 s file: every test passes, exit 1, and `[test-file-share] long.test.ts takes 31 s, 100 % of the suite` | PASS |
| A13 | 6 | "Local runs carry no such check" | apps/*/package.json, vitest configs | The reporter is named in `ci.yml` alone | PASS |
| A14 | 7 | `main` warns past 280 s and fails past 336 s | scripts/quality/ci-job-times.core.ts:78-82; full-suite.yml:171-187 | `if (medianSeconds > JOB_LIMIT_SECONDS) return 'over the limit';`. The script runs against GitHub, and reads 0 runs until `ci.yml` stops changing | PASS |
| A15 | 7 | "A pull request is never refused for its time" | .github/workflows/full-suite.yml | The job sits in a workflow triggered by `push: branches: [main]` and `workflow_dispatch` | PASS |
| A16 | 8 | The decks are the same as before | apps/borsouvertures/scripts/decks/deck-build.core.ts:245-256 | `decks.json` built on the base and on HEAD has one SHA-256, `4d4fb35c…7aae6` | PASS |
| A17 | 8 | "built by replaying each line once" | deck-build.core.ts:251-256 | `knownPathUci === undefined ? replayPath(section.movesSan) : { pathUci: knownPathUci, problem: null }` | PASS |
| A18 | 9 | The bubble is measured at its final size on every tile | apps/archipel/browser/blocker-move.test-utils.ts:36-39 | `animation.finish();` on the element that carries `animate-pop` (`BoardChoice.tsx`), then the measure. `expect(choices).toHaveLength(count)` covers every tile | PASS |
| A19 | 10 | "A person sees no change in any application" | whole diff | Outside tests, configurations and documents, the diff under `apps/`, `infra/` and `packages/` holds a test server setup, a test database setup and `deck-build.core.ts`, whose output is identical (A16) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "checks that each test named under a rule asserts that rule" (01) | read in full | The rule says "at any level and in any mode", and its line is now `Held by: \`bot-policy.casual-games.core.test.ts\` › finishes $label with no refused record` at apps/archipel/api/src/bots/INVARIANTS.md:11. That file plays casual bots alone. The base named a `describe.each` over the four levels. Deleting `bot-policy.seasoned-games.core.test.ts` would leave the glossary check green with the rule unheld for solid and expert bots. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B02 | Standards checklist, the other `reviewer` bullets | changed source files under `apps/`, and `INVARIANTS.md`, read in full | No other finding. The two Stryker comments in `deck-build.core.ts` state a checkable equivalence | PASS |
| B03 | No `any`, no type assertion but `as const` and `as unknown` | `grep -nw any` and `grep -nE "\bas [A-Z{(]"` on the changed files | Only `expect.any`, texts and test titles | PASS |
| B04 | `scripts/check-no-null-bytes.sh` keeps its behaviour | probe | Two files with a NUL byte, one with a space in its name, are named with exit 1. A `.png` is left out. The whole tree exits 0 | PASS |

## C. Tests pass

`<base>` is c3221a7423949fc34bae6fcb21047dfeae81b468. `scripts/pre-push-passed.sh` printed no gate, so each one was run here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | tooling | `pnpm exec vitest run --changed <base> --coverage --reporter=verbose`: 185 files, 3436 tests, `mutate-changed.test.ts` and the new `scripts/` tests among them | 0 | PASS |
| C02 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --coverage --reporter=verbose`: 28 files, 240 tests | 0 | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed <base> --coverage --reporter=verbose`: 334 files, 3512 tests | 0 | PASS |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed <base> --reporter=verbose`: 17 files, 161 tests | 0 | PASS |
| C05 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser blocker-move.phone --reporter=verbose`: 4 tests. The whole browser suite is green in the CI run, `archipel-table`, 230 s | 0 | PASS |
| C06 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed <base> --coverage --reporter=verbose`: 52 files, 651 tests. e2e not run: no api/ or domain/ file changed | 0 | PASS |
| C07 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`: 690 files, 7482 tests | 0 | PASS |
| C08 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed <base> --reporter=verbose`: 78 files, 1018 tests, both database projects in one run | 0 | PASS |
| C09 | all | `pnpm run typecheck` | 0 | PASS |
| C10 | all | Every `*.utils.ts` under `apps/`, `infra/`, `packages/` and `scripts/` has its sibling test | 0 | PASS |

In the CI run every job is green but `commitlint`, which stopped at `check-feature-records.ts` for lack of this report. The slowest job took 230 s.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. No case, assertion, threshold or time limit lost | **structural:** a comparison of two commits, measured in A01 to A04 | PASS |
| D02 | 2. 100 % per gated file, over the gated files' tests | **structural:** `thresholds: { perFile: true, statements: 100, …}` in scripts/vitest-coverage-gate.ts, applied by ci.yml:338 | PASS |
| D03 | 2. One project per test file | **structural:** the `include` of `core` is the `exclude` of `core-ungated`, apps/pragma/vitest.config.ts:69, 86 and apps/archipel/vitest.config.ts:37, 50 | PASS |
| D04 | 3. A worker never sees another one's rows | `hides from a worker what another one writes, and starts again clean`, apps/pragma/test/database-per-worker.test.ts:78: `expect(await run(second, 'SELECT title FROM songs')).toHaveLength(1)` | PASS |
| D05 | 4. The changed statements alone | `mutates %s`, scripts/mutate-changed.test.ts:245, "the whole function around a changed line": `expect(changePrice(files)).toBe(mutated)`, `price.core.ts:5-7` | PASS |
| D06 | 4. The whole of a new file | `starts each workspace at the shard after the last one served`, scripts/mutate-changed.test.ts:323: the new `domain/score.core.ts` is given with no range | PASS |
| D07 | 4. The whole file when its test is new | `mutates %s changed`, scripts/mutate-changed.test.ts:208, "the whole hook when its test alone": `.toBe(mutated)`, `copy.hook.ts` | PASS |
| D08 | 4. The whole file when its test lost a line | scripts/mutate-changed.test.ts:245, "every line when its test loses one", `price.core.ts` | PASS |
| D09 | 5. Direct and indirect importers | `names the apps that import %s`, scripts/deploy/shared-module-importers.core.test.ts:31: `['a file only the package imports', ['random/inner/seed.ts'], ['game', 'table']]`, asserted at line 43 | PASS |
| D10 | 5. Every application for an untraced file | same test, "the manifest", "a module that is gone" and "a file only a test imports" give `EVERY_APP` | PASS |
| D11 | 6. Past 20 % and past 30 s, and named | `judges a file that is %s`, scripts/test-file-share.core.test.ts:10, `toEqual(paths)`, and `says the file, its time and its share`, line 29. The exit code was seen in A12 | PASS |
| D12 | 7. Median, warning past 280 s, failure past 336 s | `answers for a median of %i s`, scripts/quality/ci-job-times.core.test.ts:81, and `expect([JOB_BUDGET_SECONDS, JOB_LIMIT_SECONDS]).toEqual([280, 336])`, line 90 | PASS |
| D13 | 7. A pull request is never refused for its time | **structural:** the job exists in `full-suite.yml:171` alone, which no pull request triggers | PASS |
| D14 | 8. Same decks, each line replayed once | **structural:** deck-build.core.ts:251-256 reads the replayed path from the map. Same output, measured in A16 | PASS |
| D15 | 9. The bubble at its final size on every tile | `asks for the move of the robber or the pirate beside its tile, in a $name game`, apps/archipel/browser/blocker-move.test-utils.ts:88-94: `expect(isApart).toBe(true)` after `animation.finish()` | PASS |
| D16 | 10. No visible change | **structural:** no file a site or an API ships is changed (A19) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state in an application? | `git diff --name-only <base>...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The `CREATE DATABASE` statements belong to the test harness | PASS |

## Blocking findings

- A02 — The walk of pages with one read missing dropped 43 of its 254 page and read pairs, while the spec promises the same assertions or stricter ones. Restore them, or have the spec name what is dropped and why.

## Non-blocking findings

- A04 — Six waits of `band-without-network.test.tsx` went from 1 s to 5 s of fake time, while the spec says no time limit is longer.
- B01 — The bot invariant "at any level" is now held by a test of casual bots alone.

## Notes

- The whole bot games left `bot-policy.core.test.ts` for files such as `bot-policy.beginner-games.core.test.ts`, which `mutate-changed.sh` maps to no source. Should a line lost in one of them grade `bot-policy.core.ts` whole, as it did before the split?
- `keeps the bubble of every spot whole inside the board`, in `board-size.test-utils.ts`, still measures the same bubble without ending its animation. The spec promises only the robber and pirate case. Should it get the same treatment?

## Verdict: FAIL
