# Technical validation — Migration runner: a drop waits for the index builds it meets

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (see A00)
- Branch: fix/migration-runner-index-race
- Base: 0ef753e6da093c25bdc7c438e3df2193d903cf69
- Run at: 2026-11-30T07:58:38Z
- Round: 1
- Reviewed: 2ada5af0996653e4f58b8a74508d1a3bc1362992
- Touched workspaces: @borso/infra (`infra/cdk`)

The spec is in the short form: *Assertions*, *Data shape* and *Not covered*. Category A and category D are built from the five assertions and the three data-shape bullets. The two *Not covered* bullets (`ALTER TABLE` over a pending build, which statement DSQL refused) are deferrals and get no row. HEAD did not move during the review, so tests ran in the working tree. No merge commit sits above the base. The diff changes no lockfile.

0 use cases routed to /visual-validation; out of scope for this report.

A probe ran the branch's `splitStatements` and `isDropOfPendingBuild` over every file of `apps/pragma/api/src/database/migrations/` in order, as a fresh replay sends them. It printed `BARRIER 0027_compositions.sql`, `NO-BARRIER 0029_drop_study.sql` and `builds 31`. The probe file was deleted.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | n/a | `docs/features/meta/migration-runner-index-race/` holds only `spec/` | UNVERIFIABLE (non-blocking) |
| A01 | Assertion 1 | "A pragma preview created from scratch deploys", replaying 0026 then 0027 | n/a | The spec says "The fixing pull request's own fresh pragma preview is the test." No preview has run on this SHA. | UNVERIFIABLE |
| A02 | Assertion 2 | Before a `DROP TABLE` of a table a submitted unsettled build is on, settle every pending build and record every migration already submitted | infra/cdk/src/internal/migration-runner/apply-migrations.ts:71-80 | `const submitted = [...unrecorded.flatMap((pending) => pending.statements), ...unsettled];` / `if (isBuildBarrier) {` / `await settleAndRecord(sql, schemaName, unrecorded, indexBuildDeadline);` / `await settleStatements(sql, schemaName, unsettled, indexBuildDeadline);` | PASS within one attempt (the retry case is E02) |
| A03 | Assertion 2 | The same holds for a `DROP INDEX` of an index whose build is pending | infra/cdk/src/internal/migration-runner/index-build-barrier.utils.ts:58 | `dropped.names.includes(dropped.kind === 'table' ? build.tableName : build.indexName)` | PASS |
| A04 | Assertion 3 | Any other statement keeps the batch; builds are settled at the end | apply-migrations.ts:82-86 | `unsettled.push({ statement, rows: await sql.unsafe(statement) });` / `unrecorded.push({ name: migration.name, statements: unsettled });` / `await settleAndRecord(sql, schemaName, unrecorded, indexBuildDeadline);` | PASS |
| A05 | Assertion 3 | A fresh pragma replay stays under the 240 s wait | apply-migrations.ts:76; index.ts:255 | Probe over the real pragma migrations: one barrier (`0027`) across 31 builds, so the builds settle in two batches, not one by one. `const indexBuildDeadline = computeIndexBuildDeadline(Date.now());` is still computed once. The wall time on DSQL is not measured here. | PASS (structure); time not measured |
| A06 | Assertion 4 | `0026` is recorded before `0027`'s drop runs | apply-migrations.ts:51-55, 77 | `await settleStatements(...)` / `` `INSERT INTO "${schemaName}"._migrations(name) VALUES ($1) ON CONFLICT (name) DO NOTHING` `` runs inside `settleAndRecord`, called at line 77 before line 82 sends the drop | PASS |
| A07 | Assertion 5 | `0029`'s `DROP TABLE "study"` waits for nothing | index-build-barrier.utils.ts:51-59 | Probe printed `NO-BARRIER 0029_drop_study.sql`. `if (dropped === null) return false;` / `.some((build) => build !== null && dropped.names.includes(...))` | PASS |
| A08 | Data shape | `IndexBuild { indexName, tableName }` read from a rewritten `CREATE [UNIQUE] INDEX ASYNC` | index-build-barrier.utils.ts:4-7, 16-19 | `export interface IndexBuild { readonly indexName: string; readonly tableName: string; }` / `\bCREATE\s+(?:UNIQUE\s+)?INDEX\s+ASYNC\s+(?:IF\s+NOT\s+EXISTS\s+)?(...)\s+ON\s+(?:ONLY\s+)?` | PASS |
| A09 | Data shape | `DroppedRelations { kind: 'table' \| 'index', names }`, comments masked | index-build-barrier.utils.ts:9-12, 37 | `readonly kind: 'table' \| 'index';` / `const match = DROP_STATEMENT.exec(maskLineComments(statement));` | PASS (line comments only, see Notes) |
| A10 | Data shape | `SubmittedMigration { name, statements: SubmittedStatement[] }`, `SubmittedStatement { statement, rows }` keeps the `job_id` rows | apply-migrations.ts:14-22 | `interface SubmittedStatement { readonly statement: string; readonly rows: readonly StatementRow[]; }` / `interface SubmittedMigration { readonly name: string; readonly statements: readonly SubmittedStatement[]; }` | PASS |
| A11 | Preamble | The change stays in `infra/cdk/src/internal/migration-runner/`; no app migration changes | diff `--name-status` | No path under `apps/` in the diff; source changes are under `infra/cdk/src/internal/migration-runner/` only | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the nine changed `.ts` files | exit 0, no diagnostics | PASS |
| B02 | knip | `pnpm exec knip --workspace infra/cdk` | exit 0, no output | PASS |
| B03 | No abbreviations / 1-letter locals; names carry intent | read in full | `isBuildBarrier`, `settleAndRecord`, `readDroppedRelations`, `unrecorded`, `unsettled`; none found | PASS |
| B04 | Magic numbers and strings are named | read in full | Regex fragments are named (`SCHEMA_PREFIX`, `RELATION_NAME`, `INDEX_BUILD`, `DROP_STATEMENT`, `LISTED_NAME`, `SQL_IDENTIFIER`); none found | PASS |
| B05 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\|unknown)\w'` | only hit is prose in a string at index-build-jobs.utils.ts:135 (`for all of its index builds`), untouched | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read in full | `readIdentifier(String(match[1]))` at index-build-barrier.utils.ts:31-32, 42; the groups are mandatory in their regex, and `String()` turns the `undefined` type into a string | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none found (no React in the diff) | PASS |
| B08 | Standards 01: a `find…` returns null, a `select…` returns what it chose | read in full | `readIndexBuild` / `readDroppedRelations` return `null` when nothing matches; `selectPendingMigrations` unchanged | PASS |
| B09 | Standards 01: a boolean name is not negated | read in full | `isBuildBarrier`, `isDropOfPendingBuild` | PASS |
| B10 | Standards 01: a comment says what the code cannot | read in full | no comment added to any changed source file | PASS |
| B11 | Standards 01: a file name says what it holds | `ls infra/cdk/src/internal/migration-runner/` | `apply-migrations.ts` holds `applyMigrations`; `index-build-barrier.utils.ts` holds the drop-over-build test; siblings with I/O carry no suffix either (`index-build-wait.ts`, `concurrency-retry.ts`) | PASS |
| B12 | Standards 02: `.core.ts` vs `.utils.ts` | read | runner mechanics, no band or race term, so `.utils.ts` | PASS |
| B13 | Standards 01: VOCABULARY / INVARIANTS still true | diff | no `VOCABULARY.md` or `INVARIANTS.md` in the diff or in `migration-runner/` | PASS |
| B14 | Standards 10: a test name states the behaviour and the condition | read the new tests | e.g. `'Create: keeps batching across a drop that touches no pending build'` at migration-runner.test.ts:547 | PASS |
| B15 | Blueprint | blueprint index, `utils-pure-module` | `// @FollowsBlueprint utils-pure-module` at index-build-barrier.utils.ts:26; exported layered steps, `null` on no match | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/infra | `pnpm --filter @borso/infra exec vitest run --changed $(git rev-parse 0ef753e6…) --coverage --reporter=verbose` | 0. 8 files, 193 tests, coverage 100/100/100/100. Feature files run: `src/internal/migration-runner/index-build-barrier.utils.test.ts`, `test/unit/migration-runner-clone.test.ts`, `test/unit/migration-runner.test.ts`, plus `index-build-jobs.utils.test.ts`, `statement-rewrites.utils.test.ts` | PASS |
| C02 | @borso/infra | `scripts/mutate-changed.sh 0ef753e6… infra/cdk` | 0. `index-build-barrier.utils.ts` 35 killed, `index-build-jobs.utils.ts` 98, `statement-rewrites.utils.ts` 51; 0 survived, 0 no coverage | PASS |
| C03 | @borso/infra | every `*.utils.ts` has a sibling `*.utils.test.ts` | `ls migration-runner/`: all seven `.utils.ts` have one, including the new `index-build-barrier.utils.test.ts`; `vitest.config` includes `src/**/*.test.ts` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Assertion 1: a fresh replay of 0026 then 0027 succeeds | `it('replays 0026 then 0027 into a fresh preview by settling the sketch_lane build before the drop')` at infra/cdk/test/unit/migration-runner-clone.test.ts:234. The mock refuses a drop over a building index with `column "song_id" does not exist` (migration-runner-mock.ts:80-90), so the old code rejects the handler. Assertion: `expect(recordings.map((recording) => recording.name)).toEqual([inspirationsAndSketches.name, compositions.name])` at :268 | PASS |
| D02 | Assertion 2: a `DROP TABLE` over a pending build settles every pending build first | same test, :252 `expect(state.unsafeCalls.find((call) => call.query.includes('FROM sys.jobs'))?.params).toEqual(['job-sketch_lane_song_idx'])` and :262 the four polls in order, the first three before the drop | PASS |
| D03 | Assertion 2: it records every migration already submitted before the drop | same test, :256 `expect(recordings[0]?.position).toBeLessThan(drop);` | PASS |
| D04 | Assertion 2: a `DROP INDEX` of a pending index waits | `it('Create: settles a build before a later statement drops that index, and polls it once')` at migration-runner.test.ts:525; :542 `expect(poll).toBeLessThan(drop);`. Unit: `it.each(...)('is true for a drop of %s')` at index-build-barrier.utils.test.ts:59, row `'a pending index'`, :63 `toBe(true)` | PASS |
| D05 | Assertion 3: any other statement keeps the batch | `it('Create: keeps batching across a drop that touches no pending build')` at migration-runner.test.ts:547; :562 `expect(poll).toBeGreaterThan(drop);`. Also clone test :257 `expect(positionOf(queries, '"sketch_lane_composition_idx"')).toBeGreaterThan(drop);` | PASS |
| D06 | Assertion 3: a fresh pragma replay stays under 240 s | **structural:** batching holds at apply-migrations.ts:82-86, and the real pragma replay meets one barrier (probe in preamble). Wall time depends on DSQL and no unit test can assert it without flakiness. | PASS |
| D07 | Assertion 4: a retry after 0027's drop resumes after 0026 because 0026 is recorded first | clone test :256 `expect(recordings[0]?.position).toBeLessThan(drop);`, and the resume half by `it('Create: skips migrations already in _migrations')` at migration-runner.test.ts:64. No test fires a retry after the drop. What that retry then does is E02. | PASS |
| D08 | Assertion 5: a drop that names no pending build waits for nothing (`DROP TABLE "study"`) | `it.each(...)('is false for %s')` at index-build-barrier.utils.test.ts:66, row `['another table', 'DROP TABLE IF EXISTS "study"']`, :72 `expect(isDropOfPendingBuild(statement, unsettled)).toBe(false);`; handler level at migration-runner.test.ts:547 with `DROP TABLE IF EXISTS "study";`, :562 | PASS |
| D09 | Data shape: `IndexBuild` read from a rewritten build, quoted or bare | `it('reads the quoted index and table of a rewritten build')` :9 and `it('folds bare names, and drops a schema prefix and ONLY')` :17 in index-build-barrier.utils.test.ts, `toStrictEqual({ indexName: 'take_idx', tableName: 'take' })` | PASS |
| D10 | Data shape: `DroppedRelations` with comments masked | `it('reads the table a statement drops after its comment')` :32 and the `'a drop in a comment'` row of :45, `toBeNull()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `settleAndRecord` → `INSERT INTO "<schema>"._migrations(name) … ON CONFLICT (name) DO NOTHING` (apply-migrations.ts:52-55) | Check-then-write | Recording is idempotent on the `name` key; a second writer of the same name loses quietly, which is the wanted outcome. Pre-existing statement, moved. | PASS |
| E02 | The barrier decision `isDropOfPendingBuild(statement, submitted.map(...))` (apply-migrations.ts:71-75) | Check-then-write across a concurrency retry | The list of pending builds lives in the memory of one `applyMigrations` call. `runRetryingConcurrencyConflicts` (index.ts:266) calls it again after 2 s, 4 s, 8 s (concurrency-retry.utils.ts: `FIRST_RETRY_DELAY_MILLISECONDS = 2_000`), with empty lists. Failing case on a fresh pragma preview: attempt 1 settles and records 0026, drops `sketch_lane`, recreates it and submits `CREATE INDEX ASYNC IF NOT EXISTS "sketch_lane_composition_idx"`. A later statement (`DELETE FROM "sketch_clip"`, or any statement of 0028 onward) then gets OC000/OC001. Attempt 2 starts 2 s later and resumes at 0027. Its `submitted` holds only `composition_song_idx` (on `composition`), so `DROP TABLE IF EXISTS "sketch_lane"` is no barrier. It is sent while attempt 1's `sketch_lane_composition_idx` build is still running (the knowledge doc this branch edits puts one build at 15 to 20 s). That is the drop over a submitted, unsettled build that assertion 2 forbids, and the mock reports it as `column "composition_id" does not exist`. Assertion 4 names exactly this retry. Introduced: the in-memory barrier is this branch's; the retry wrapper is pre-existing. Fix size: one file, for example reading pending jobs of the schema from `sys.jobs` before a drop, or at the start of each attempt. | FAIL (blocking) |
| E03 | Per-process state | Module-level variables | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed source files: none. `let unrecorded` / `let unsettled` are locals of `applyMigrations` (apply-migrations.ts:66, 69). | PASS |
| E04 | Concurrent proof | A key-held rule with a test that fires competing requests | The branch adds no rule held by a key. The one custom resource per schema is run by CloudFormation one event at a time, and `infra/cdk` has no back-e2e Postgres. | PASS |

## Blocking findings

- E02 — after a concurrency retry, the runner forgets builds the failed attempt submitted, so 0027's `DROP TABLE "sketch_lane"` can again be sent over a pending `sketch_lane_composition_idx` build.

## Non-blocking findings

- none

## Notes

- A00: no plan exists for this branch. Files were taken from the diff.
- A01: assertion 1 can only be shown by the pull request's own fresh pragma preview, as the spec says. It is unverifiable before that preview runs.
- A09: `maskLineComments` masks `--` comments only. Should a `DROP TABLE x` inside a `/* … */` block count as a drop? Today it would cause a needless wait, never a missed one. No pragma migration has a block comment (not checked for other apps).
- Does DSQL accept `DROP INDEX CONCURRENTLY name`? If it does, `DROP_STATEMENT` reads `concurrently` as the index name and the barrier misses the drop. No migration in the repo uses it (grep for `DROP (TABLE|INDEX)` finds only pragma 0027 and 0029).
- In the E02 retry, the retried `CREATE INDEX ASYNC IF NOT EXISTS` of a build still running returns no job, and `settleIndexBuild` then checks `pg_index` validity (index-build-wait.ts, test at migration-runner.test.ts:584). Would a still-building index read as INVALID and fail the retry even once the drop is fixed? Pre-existing, and not a finding without a measured `is_valid` for a building DSQL index.
- The knowledge doc edit says "AWS says `DROP INDEX` cancels an in-progress build" without a link. Not checked this session.

## Verdict: FAIL
