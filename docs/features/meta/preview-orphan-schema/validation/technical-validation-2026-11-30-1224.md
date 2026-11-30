# Technical validation — A preview deploys on the try after a failed first deploy

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent
- Branch: fix/preview-orphan-schema
- Base: c08559a4257bd650c43e7a87ea2ce2bdde03c0e6
- Run at: 2026-11-30T12:30:16Z
- Round: 1
- Reviewed: 6b85da4483554f0cae269d5f0f5545fcc0a1ad56
- Touched workspaces: @borso/infra (infra/cdk), root scripts (scripts/database)

The spec is in the short form (Goal, Evidence, Assertions, Out of scope). Categories A and D are built from its four *Assertions*, and the files come from the diff. Its three *Out of scope* bullets are deferrals and get no row. The branch has no merge commit above the base. HEAD stayed at the reviewed SHA for the whole review, so tests and probes ran in the working tree. One probe (making the drop a no-op in `index.ts`) was reverted with `git checkout`, and `git status` showed only the kaizen log line this review added.

0 use cases routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | n/a | `docs/features/meta/preview-orphan-schema/` holds only `spec/` | UNVERIFIABLE (non-blocking) |
| A01 | Assertion 1 | A Create of any schema but `prod` settles the index builds still running in it, drops it, then builds from empty | infra/cdk/src/internal/migration-runner/index.ts:242-258, 279 | `if (!shouldDropLeftoverBeforeCreate(props.schemaName)) return;` / `await settleInFlightIndexBuilds(sql, props.schemaName, indexBuildDeadline);` / `await dropSchema(sql, props.schemaName);` then `await provisionSchema(sql, props, undefined, indexBuildDeadline);` and `Create: async (sql: postgres.Sql) => createSchema(sql, props, indexBuildDeadline),` | PASS |
| A02 | Assertion 1 | Applies to a preview that clones production and to one that clones nothing | index.ts:252-258 | `createSchema` drops before `provisionSchema`, which only then branches on `props.cloneFromSchema !== undefined` (index.ts:221) | PASS |
| A03 | Assertion 2 | A Create of a schema that does not exist yet still deploys; the drop is `IF EXISTS` | index.ts:142-143 | `await sql.unsafe(\`DROP SCHEMA IF EXISTS "${schemaName}" CASCADE\`);` | PASS |
| A04 | Assertion 3 | An Update never drops the schema | index.ts:280-281 | `Update: async (sql: postgres.Sql) =>` / `provisionSchema(sql, props, event.OldResourceProperties, indexBuildDeadline),` (no call to `dropLeftoverOfFailedCreate`) | PASS |
| A05 | Assertion 4 | A Create of `prod` never drops it, with or without a clone source | leftover-schema.utils.ts:4-6 | `export function shouldDropLeftoverBeforeCreate(schemaName: string): boolean {` / `return schemaName !== PRODUCTION_SCHEMA_NAME;` | PASS |
| A06 | Assertion 4 | `PRODUCTION_SCHEMA_NAME` is one constant the naming function and the runner both read | naming.utils.ts:11, 122; leftover-schema.utils.ts:1 | `export const PRODUCTION_SCHEMA_NAME = 'prod';` / `case 'prod':` `return PRODUCTION_SCHEMA_NAME;` / `import { PRODUCTION_SCHEMA_NAME } from '../naming.utils.js';` | PASS |
| A07 | Out of scope 1 | Leftover schemas of today are logged for the operator | docs/operator-backlog/pragma-leftover-preview-schemas.md | file added by this branch | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 8 changed `.ts` files | exit 0, no diagnostics | PASS |
| B02 | No abbreviations / 1-letter locals; names carry intent | read in full | `shouldDropLeftoverBeforeCreate`, `dropLeftoverOfFailedCreate`, `createSchema`, `payloadPath`, `PAYLOAD_FILE_NAME`; none found | PASS |
| B03 | Magic numbers and strings are named constants | read in full | `'prod'` moved to `PRODUCTION_SCHEMA_NAME` (naming.utils.ts:11); `'reader-payload.json'` is `PAYLOAD_FILE_NAME` (scripts/database/db-read.ts:22) | PASS |
| B04 | Type assertions limited to `as const` / `as unknown`; no `any` | `grep -nP '\bany\b\|\bas [A-Z]'` on changed files and on added diff lines | none found | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read in full | only indexed access added is in the test helper: `dropped[1] ?? ''`, `indexed?.[1] ?? ''` (test/unit/helpers/migration-runner-mock.ts:108, 118) | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found (no React in the diff) | PASS |
| B07 | Standards checklist: "a file name says what the file holds" (01-naming) | read in full | `leftover-schema.utils.ts` holds one pure predicate about the leftover schema | PASS |
| B08 | Standards checklist: the choice between `.core.ts` and `.utils.ts` (02-purity) | read in full | infra has no band or race vocabulary; `.utils.ts` is right, and `// @FollowsBlueprint utils-pure-module` at leftover-schema.utils.ts:3 | PASS |
| B09 | Standards checklist: "a comment documents something the code cannot say" (01-naming) | read in full | the only changed comment is the `@BlueprintDescription` at index.ts:271, which gives the cause (provider skips the Delete of a failed Create), not a restatement | PASS |
| B10 | Standards checklist: verb table (`find…`/`get…`/`build…`/`select…`) and no negated booleans (01-naming) | read in full | no new `find/get/build/select`; `shouldDrop…` returns a boolean and is not negated | PASS |
| B11 | Standards checklist: untrusted input parsed with Zod (03-typing) | read db-read.ts in full | the changed lines only write `JSON.stringify({ query })` to a file; parsing of the response is unchanged | PASS |
| B12 | Standards checklist: VOCABULARY.md / INVARIANTS.md still true | `find infra/cdk scripts/database -name INVARIANTS.md -o -name VOCABULARY.md` | none exist in the touched folders; none changed | PASS |
| B13 | Standards checklist: remaining `reviewer` bullets (04, 05, 06, 07, 08, 09, 11, 12, 14) | read | no repository, service, route, form, styling, i18n key, disable comment or pre-commit check in the diff | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/infra | `pnpm --filter @borso/infra exec vitest run --changed $(git rev-parse c08559a4…) --reporter=verbose` | 0; 17 files, 275 tests; names `leftover-schema.utils.test.ts`, `migration-runner-clone.test.ts`, `migration-runner.test.ts` | PASS |
| C02 | @borso/infra | same with `--coverage` | 0; `index.ts`, `naming.utils.ts`, all files 100/100/100/100 | PASS |
| C03 | @borso/infra | `scripts/mutate-changed.sh $(git rev-parse c08559a4…) infra/cdk` | 0; `leftover-schema.utils.ts` 4 killed, `naming.utils.ts` 176 killed, 0 survived | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run cdk/test/stack.test.ts --reporter=verbose` (the stack bundles the changed runner) | 0; 34 tests | PASS |
| C05 | `*.utils.ts` sibling tests | `leftover-schema.utils.ts` has `leftover-schema.utils.test.ts`, run in C01 | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Assertion 1: a leftover whose table lacks a column a replayed migration indexes now deploys, preview cloning production | `it('drops the leftover before building the preview from empty, so the replayed 0026 finds song_id')` at infra/cdk/test/unit/migration-runner-clone.test.ts:327; fails on `expect(positionOf(queries, 'DROP SCHEMA IF EXISTS "pr_436"')).toBeLessThan(` (:335). Probe with the drop removed: the handler rejects with `column "song_id" does not exist` | PASS |
| D02 | Assertion 1: same, for a preview that clones nothing | `it('drops the leftover of a preview that clones nothing, as banana-rush and skull-king previews do')` at migration-runner-clone.test.ts:377; fails on `expect(queries.filter((query) => query.includes('DROP SCHEMA'))).toStrictEqual([` (:391). Same probe failed it with `column "song_id" does not exist` | PASS |
| D03 | Assertion 1: in-flight index builds are settled before the drop | `it('settles the builds the failed Create left running before it drops their schema')` at migration-runner-clone.test.ts:343; fails on `expect(leftoverPoll).toBeGreaterThan(-1);` and `expect(leftoverPoll).toBeLessThan(positionOf(runQueries(), 'DROP SCHEMA IF EXISTS "pr_436"'));` (:360-361) | PASS |
| D04 | Assertion 1: the schema is rebuilt from empty (all migrations recorded again) | migration-runner-clone.test.ts:338 `expect(state.appliedMigrations).toStrictEqual(` `new Set([inspirationsAndSketches.name, compositions.name]),` | PASS |
| D05 | Assertion 2: a Create of a schema that does not exist yet still deploys | `it('Create: ensures schema, applies all migrations, returns physicalId')` at infra/cdk/test/unit/migration-runner.test.ts:45, no existing schema; fails on `expect(queries).toMatch(/CREATE SCHEMA IF NOT EXISTS "test_app"/);`. **structural:** `IF EXISTS` at index.ts:143, which the fake does not model | PASS |
| D06 | Assertion 3: an Update never drops the schema | `it('never drops on Update, which keeps the rows a standing preview holds')` at migration-runner-clone.test.ts:364; `expect(runQueries().some((query) => query.includes('DROP SCHEMA'))).toBe(false);` (:374) | PASS |
| D07 | Assertion 4: a Create of `prod` without a clone source never drops it and keeps its recorded migrations | `it('Create: keeps the production schema and skips the migrations it already recorded')` at migration-runner.test.ts:64; `expect(state.unsafeCalls.some((call) => call.query.includes('DROP SCHEMA'))).toBe(false);` (:70) and `expect(sqlsRun.some((sql) => sql.includes('CREATE TABLE IF NOT EXISTS a'))).toBe(false);` | PASS |
| D08 | Assertion 4: a Create of `prod` with a clone source never drops it | `it('never drops the production schema, even if a clone source were set on it')` at migration-runner-clone.test.ts:402; `expect(runQueries().some((query) => query.includes('DROP SCHEMA'))).toBe(false);` (:412) | PASS |
| D09 | Assertion 4: one constant read by the naming function and the runner | **structural:** `import { PRODUCTION_SCHEMA_NAME } from '../naming.utils.js';` (leftover-schema.utils.ts:1) and `return PRODUCTION_SCHEMA_NAME;` (naming.utils.ts:122); `it('never drops the production schema')` at leftover-schema.utils.test.ts:10 `expect(shouldDropLeftoverBeforeCreate('prod')).toBe(false);` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `dropLeftoverOfFailedCreate` → `DROP SCHEMA IF EXISTS … CASCADE` (index.ts:249) | Check-then-write | The drop decision reads no row: `shouldDropLeftoverBeforeCreate(props.schemaName)` depends only on the resource property. Only CloudFormation calls the handler, and it runs one operation per stack at a time, so two Creates of one `pr_<n>` schema do not overlap. A retry through `runRetryingConcurrencyConflicts` (index.ts:286) re-runs the whole Create, drop included, which is idempotent | PASS |
| E02 | Per-process state | Module-level variables | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on index.ts, leftover-schema.utils.ts, naming.utils.ts: no match. The only added module-level binding is the constant `PRODUCTION_SCHEMA_NAME` | PASS |
| E03 | Concurrent proof | Rule held by a key | No rule in the diff is held by a key, so no concurrent test is owed | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

- A00: no plan exists for this branch. The files were taken from the diff.
- `scripts/database/db-read.ts` (commit f889b4c43, payload passed as `fileb://` so AWS CLI v1 works) is not named by the spec. It was read and linted (B01, B03, B11) but has no spec claim to check, and no test covers `db-read.ts` itself. Should the spec mention it, or should it ship in its own pull request?
- If an index build left by the failed Create is `processing` when selected and then ends `failed`, `settleInFlightIndexBuilds` throws through `finishIndexBuild` (index-build-wait.ts, `if (step.kind === 'failed') throw new Error(step.message);`) before the drop is reached. That push fails once. The next Create no longer sees the job as in flight and drops the schema. Is one extra failed push acceptable here, or should the pre-drop wait ignore a failed build in a schema about to be dropped?
- The test double's `forgetDroppedSchema` resets every applied migration on any `DROP SCHEMA`, whatever schema it names (test/unit/helpers/migration-runner-mock.ts:111). No current test depends on another schema's applied migrations surviving a drop. Would a future test that does need it be misled?
- If a preview's `Db` resource were ever replaced under a new logical id, CloudFormation would Create the new one (which now drops and rebuilds `pr_<n>`) and then Delete the old one (which drops `pr_<n>` again). The second half predates this branch. Is a logical-id change on `DsqlSchema` ruled out elsewhere?

## Verdict: PASS_EXCEPT_UNVERIFIABLE
