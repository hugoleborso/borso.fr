# Technical validation — Migration runner: a drop waits for the index builds it meets

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (round 1 row A00, not repeated)
- Branch: fix/migration-runner-index-race
- Base: 0ef753e6da093c25bdc7c438e3df2193d903cf69
- Run at: 2026-11-30T08:09:35Z
- Round: 2
- Reviewed: c8c87271b98da479ffa55b30bcd5c29ff6bd4667
- Touched workspaces: @borso/infra (`infra/cdk`)

Round 2 reads `git diff 2ada5af0996653e4f58b8a74508d1a3bc1362992..HEAD`, two commits. `d03639e77` adds the round-1 report. `c8c87271b` fixes E02 and the round-1 notes (block comments masked, `DROP INDEX CONCURRENTLY` parsed, the AWS page linked). It dismisses no finding. The fix amends the spec. Assertion 4 gains a sentence, *Data shape* gains `InFlightIndexBuild`, and *Not covered* gains the `object_name` format. Those claims get A and D rows. No other new scope. No merge commit sits above the reviewed SHA. HEAD did not move during the review, so tests ran in the working tree.

0 use cases routed to /visual-validation; out of scope for this report.

A probe deleted the `settleInFlightIndexBuilds` call from `apply-migrations.ts` and ran the new retry test. It failed with `Error: column "composition_id" does not exist`. The file was then restored with `git checkout`, and `git status --short` printed nothing.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Assertion 4 (amended) | "Before it sends anything, each attempt waits for the builds of its schema that `sys.jobs` lists as `submitted` or `processing`" | infra/cdk/src/internal/migration-runner/apply-migrations.ts:65; index.ts:131, 223; concurrency-retry.ts | `await settleInFlightIndexBuilds(sql, schemaName, indexBuildDeadline);` is the first statement of `applyMigrations`. `applyMigrations` runs inside `provisionSchema`, which `runRetryingConcurrencyConflicts(async () => applyByRequestType[event.RequestType](sql))` calls again on every attempt | PASS |
| A02 | Assertion 4 (amended) | Waiting means polling each in-flight job until it settles | infra/cdk/src/internal/migration-runner/index-build-wait.ts:75-87 | `for (const { jobId, indexName } of inFlightBuilds) {` / `await waitForIndexBuild(sql, schemaName, indexName, jobId, deadlineMilliseconds);` reuses the poll loop that settles a submitted build | PASS |
| A03 | Data shape (new) | `InFlightIndexBuild { jobId, indexName }` from `sys.jobs` rows (`job_id`, `status`, `job_type`, `object_name`) | infra/cdk/src/internal/migration-runner/index-build-barrier.utils.ts:14-27 | `export interface ScheduledJobRow { readonly job_id: string; readonly status: string; readonly job_type: string; readonly object_name: string \| null; }` / `export interface InFlightIndexBuild { readonly jobId: string; readonly indexName: string; }` / `SCHEDULED_JOBS_QUERY = 'SELECT job_id, status, job_type, object_name FROM sys.jobs'` | PASS |
| A04 | Data shape (new) | Type `INDEX_BUILD`, status `submitted` or `processing`, `object_name` starting with `<schema>.` | index-build-barrier.utils.ts:63-79 | `row.job_type === INDEX_BUILD_JOB_TYPE &&` / `IN_FLIGHT_STATUSES.has(row.status) &&` / `row.object_name?.startsWith(schemaPrefix) === true` with `const schemaPrefix = \`${schemaName}.\`;` | PASS |
| A05 | Not covered (new) | `object_name` is `<schema>.<index>`, taken from the AWS page | AWS page read this session | `https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-create-index-async.html` shows `INDEX_BUILD … public.nt2_c1_idx` and `INDEX_BUILD … public.idx_users_email`, and a `DROP` job with an empty `object_name`. The commit's stated source holds. The cluster's format is not measured, as the spec says | PASS |
| A06 | Data shape (amended in effect) | `DroppedRelations` read "with comments masked", now block comments too | infra/cdk/src/internal/migration-runner/statement-rewrites.utils.ts:2-6 | `const COMMENT_PATTERN = /--[^\n]*\|\/\*[\s\S]*?\*\//g;` / `return statement.replace(COMMENT_PATTERN, (comment) => MASKED_CHARACTER.repeat(comment.length));` | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | E02: after a concurrency retry, the runner forgets builds the failed attempt submitted, so 0027's `DROP TABLE "sketch_lane"` can be sent over the pending `sketch_lane_composition_idx` build | `c8c87271b` at infra/cdk/src/internal/migration-runner/apply-migrations.ts:65 and index-build-wait.ts:75-87. Covered by `it('settles the builds a failed attempt left in flight before its retry drops sketch_lane again')` at infra/cdk/test/unit/migration-runner-clone.test.ts:274, which raises OC001 on `DELETE FROM "sketch_clip"` (the round-1 failing case) and asserts `expect(leftoverPoll).toBeLessThan(retriedDrop);` at :308. The probe in the preamble shows the test fails without the fix | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the seven `.ts` files changed since the reviewed SHA | exit 0, no diagnostics | PASS |
| B02 | knip | `pnpm exec knip --workspace infra/cdk` | exit 0, no output. The renamed `maskComments` and the new exports are all imported | PASS |
| B03 | No abbreviations / 1-letter locals; names carry intent | read the changed hunks in full | `settleInFlightIndexBuilds`, `selectInFlightIndexBuilds`, `schemaPrefix`, `inFlightBuilds`, `maskComments`; none found | PASS |
| B04 | Magic numbers and strings are named | read | `SCHEDULED_JOBS_QUERY`, `INDEX_BUILD_JOB_TYPE`, `IN_FLIGHT_STATUSES`, `COMMENT_PATTERN`; none found | PASS |
| B05 | No `any`; assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the changed files | none found | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read | no new indexed access in source. `String(row.object_name)` at index-build-barrier.utils.ts:77 is reached only after the filter proved `object_name` a string | PASS |
| B07 | `useEffect` is a smell | grep | none found (no React) | PASS |
| B08 | Standards 01: a `select…` returns what it chose | read | `selectInFlightIndexBuilds` returns the chosen rows, `[]` when none | PASS |
| B09 | Standards 01: a file name says what it holds | read | `settleInFlightIndexBuilds` (I/O) sits in `index-build-wait.ts` beside `settleIndexBuild`; the pure selection sits in `index-build-barrier.utils.ts` | PASS |
| B10 | Standards 02: pure logic in `.utils.ts`, I/O outside | read | `sql.unsafe` is called only in `index-build-wait.ts:80`; the `.utils.ts` additions are pure | PASS |
| B11 | Standards 10: a test name states the behaviour and the condition | read the new tests | e.g. `'leaves out %s'` rows `'a build of a schema the name only starts with'` at index-build-barrier.utils.test.ts:87 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/infra | `pnpm --filter @borso/infra exec vitest run --changed $(git rev-parse 2ada5af0…) --coverage --reporter=verbose` | 0. 4 files, 116 tests, coverage 100/100/100/100. Files run: `src/internal/migration-runner/index-build-barrier.utils.test.ts`, `src/internal/migration-runner/statement-rewrites.utils.test.ts`, `test/unit/migration-runner-clone.test.ts`, `test/unit/migration-runner.test.ts` | PASS |
| C02 | @borso/infra | `scripts/mutate-changed.sh $(git rev-parse 2ada5af0…) infra/cdk` | 0. `index-build-barrier.utils.ts` 54 killed, `statement-rewrites.utils.ts` 51 killed; 0 survived, 0 no coverage | PASS |
| C03 | @borso/infra | every `*.utils.ts` has a sibling `*.utils.test.ts` | no `.utils.ts` added since round 1; both changed ones have their test, run in C01 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Assertion 4 (amended): a retry waits for a build an earlier attempt left in flight before it drops the table again | `it('settles the builds a failed attempt left in flight before its retry drops sketch_lane again')` at infra/cdk/test/unit/migration-runner-clone.test.ts:274; `expect(leftoverPoll).toBeLessThan(retriedDrop);` at :308 and `expect(state.appliedMigrations.has(compositions.name)).toBe(true);` at :309. Probe: fails without the fix | PASS |
| D02 | Data shape: a `submitted` or `processing` `INDEX_BUILD` of the schema is kept, its index named | `it('keeps a submitted or processing build of the schema and names its index')` at index-build-barrier.utils.test.ts:72; `toStrictEqual([{ jobId: 'job-a', indexName: 'sketch_lane_composition_idx' }, { jobId: 'job-b', … }])` | PASS |
| D03 | Data shape: a settled job, a non-build job, a null `object_name`, another schema and a prefix-sharing schema are left out | `it.each(…)('leaves out %s')` at index-build-barrier.utils.test.ts:81-90, rows `'a finished build'`, `'a failed build'`, `'a drop job of the schema'`, `'a build that names no object'`, `'a build of another schema'`, `'a build of a schema the name only starts with'`; :89 `expect(selectInFlightIndexBuilds([row], 'pr_436')).toStrictEqual([]);` | PASS |
| D04 | Data shape: a drop inside a block comment is not a drop | `'a drop in a block comment'` row of `it.each(…)('returns null for %s')` at index-build-barrier.utils.test.ts:49; `expect(readDroppedRelations(statement)).toBeNull();` | PASS |
| D05 | Assertion 2 for `DROP INDEX CONCURRENTLY`: the index name is read past the keyword | `it('reads the index after CONCURRENTLY and IF EXISTS')` at index-build-barrier.utils.test.ts:56; `toStrictEqual({ kind: 'index', names: ['song_idx'] })` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `settleInFlightIndexBuilds` reads `sys.jobs` (index-build-wait.ts:75-87) | Check-then-write | Adds no write. It reads once at the start of an attempt and waits. The attempt it guards against is the earlier one of the same Lambda call, which `runRetryingConcurrencyConflicts` has already awaited before the retry starts, so no build of this runner can join the list after the read. CloudFormation sends one event at a time per custom resource | PASS |
| E02 | Per-process state | Module-level variables | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed source files: none. `IN_FLIGHT_STATUSES` is a constant `Set` of two strings | PASS |
| E03 | Concurrent proof | A key-held rule with a test that fires competing requests | The diff adds no rule held by a key | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

- A01: assertion 1 is still shown only by the pull request's own fresh pragma preview, as the spec says.
- `sys.jobs` is read whole, with no `WHERE`. Does it list every finished job of the cluster for good? The AWS page does not say how long rows stay. With many previews on one cluster this read could grow. Nothing fails today.
- Should `maskComments` handle a nested block comment (`/* a /* b */ c */`), which Postgres accepts? The non-greedy pattern stops at the first `*/`. No migration in the repo has one (not checked beyond pragma).

## Verdict: PASS
