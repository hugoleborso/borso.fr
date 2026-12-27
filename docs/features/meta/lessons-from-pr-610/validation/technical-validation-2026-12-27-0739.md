# Technical validation — Friction inventory of PR #610

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, a kaizen sweep has none by design
- Branch: claude/lessons-from-pr-610
- Base: 7607bedc34161ae113557a77d22cff1ac8e5d59e
- Run at: 2026-12-27T07:47:14Z
- Round: 1
- Reviewed: 431e66de0bd837fef637be4390e050445cb6d904
- Touched workspaces: `@borso-app/pragma`, `@borso-app/archipel`, `@borso/shared`, root tooling (`scripts/`, `.husky/`)

Rows 03 and 05 of the inventory are merged into rows 02 and 04. Rows 14, 15 and 16 are no-ops. Rows 07, 08, 09, 10, 12 and 13 cite commits of #610, already in the base and reviewed there, so this diff holds nothing to check for them. 0 use cases routed to /visual-validation.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01, *What the walk covers* | The reads the walk fails are listed in a tracked file, and losing one fails | apps/pragma/site/src/one-missing-read-walk.test-utils.tsx:187-190 | `await expect(`${walked.join('\n')}\n`).toMatchFileSnapshot(WALKED_READS);`. The file holds 254 reads under 44 addresses (counted). With the line of defect put back, both walk files fail with "mismatched" and list the lost registrations reads | PASS |
| A02 | Row 02, *Which source a test belongs to* | "one function, `listSourcesOf`, answers for every caller" | scripts/mutate-changed.sh:80; scripts/paths-to-grade.ts:2; scripts/changed-statements.core.ts:1; .github/workflows/ci.yml:425-440 | `changed=$(echo "$changed" \| node ".../paths-to-grade.ts" "$@" \| sort -u)` now runs before the `--shards` answer, and imports a module whose first line is `import { parseSync } from 'oxc-parser';`. The CI job `mutation-shards` runs `scripts/mutate-changed.sh --shards` after a checkout alone, with no `pnpm install`. **Failing case:** in a clone without `node_modules`, `scripts/mutate-changed.sh --shards 7607bedc34161ae113557a77d22cff1ac8e5d59e` on 431e66de0 prints `ERR_MODULE_NOT_FOUND: Cannot find package 'oxc-parser'` and exits 1. The base commit, and the base script on this branch's diff, print `["1/1"]` and exit 0. So `mutation-shards` fails on every pull request, and `mutation`, which `needs` it, never grades | FAIL (blocking) |
| A03 | Row 02, *Proof* | `price.sales.core.test.ts` loses a line, run given `price.core.ts`: grades `price.sales.core.ts` before, nothing after | scripts/changed-statements.core.ts:35-46 | Replayed in a scratch repository with both scripts, dependencies present. Before: `--mutate src/price.sales.core.ts`. After: "so nothing ran". With no path, the new script still grades `price.sales.core.ts` | PASS |
| A04 | Row 03, *Proof* | `tax.hook.test.tsx` loses a line: grades nothing before, `tax.hook.tsx` after | scripts/changed-statements.core.ts:41 | `[`${name}.ts`, `${name}.tsx`].filter((path) => files.has(path))`. Replayed: "nothing ran" before, `--mutate src/tax.hook.tsx` after | PASS |
| A05 | Row 04, *What a pull request owes* | The push prints what the CI check answers, and stays a notice | .husky/pre-push:359-360 | `pnpm exec tsx scripts/pr/check-feature-records.ts origin/main >&2 \|\|` then a `printf`, so nothing is refused. CI runs the same script (ci.yml:655). Run on `a35c90734`, it names the missing spec and the missing report | PASS |
| A06 | Row 06, *A database per worker* | `@borso/shared` holds the guard on the group | packages/shared/persistence/database/local-schema.setup.ts:79-82 | `if (sequence.groupOrder !== FIRST_GROUP) throw new Error(`. Both applications pass `config` | PASS |
| A07 | Row 06 | `@borso/shared` holds the choice of the database, and an application writes two calls | packages/shared/persistence/database/local-schema.setup.ts:67-73 | `if (WORKER_DATABASE.test(new URL(databaseUrl).pathname)) return;`. `apps/*/test/worker-database.setup.ts` is one call each | PASS |
| A08 | Row 11 | The 40 green runs before #610 that reached 11 test jobs or more are measured in the spec | docs/features/meta/ci-under-five-minutes/spec/spec.md:28 | "median wall time was 512 s, from 395 to 999 s". Measured again through `gh api`, from creation to last update: 40 pull request runs, median 524.5 s, from 402 to 1006 s. Same runs, and a clock that differs by 7 to 12 s | PASS |
| A09 | Row 17 | The list of reads sits outside `site/` | apps/pragma/test/__snapshots__/one-missing-read.txt | `const WALKED_READS = '../../test/__snapshots__/one-missing-read.txt';` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | Changed sources read in full | No finding. The shared setup, `paths-to-grade.ts` and `changed-statements*.ts` name what they do, and their comments add no restatement | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | grep over the changed files | Only `] as const` at one-missing-read-walk.test-utils.tsx:60. The other hits are SQL aliases and prose | PASS |
| B03 | Lint, types and unused code | `oxlint` on the changed folders, `pnpm run typecheck`, `knip` | Each exits 0 | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed no gate for this commit and exited 1, so every run below was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `run test:core --changed <base> --coverage --reporter=verbose`: 6 files, 219 tests, both `one-missing-read.*` files among them | 0 | PASS |
| C02 | @borso-app/pragma | `run test:e2e --changed <base> --reporter=verbose`: `database-per-worker.test.ts` and `stable-seed.test.ts`, 3 tests | 0 | PASS |
| C03 | @borso-app/archipel | `test:core` and `test:e2e` with `--changed <base>` select no file, because only setup files changed. Run in their place: `run test:e2e migrations.applied client.test --reporter=verbose`, which goes through both setup files, 2 files, 3 tests | 0 | PASS |
| C04 | @borso/shared | `exec vitest run --changed <base> --coverage --reporter=verbose`: `local-schema.setup.test.ts` | 0 | PASS |
| C05 | tooling | `pnpm exec vitest run --changed <base> --coverage --reporter=verbose`: `changed-statements.core.test.ts`, 100 % of the gated file | 0 | PASS |
| C06 | tooling | `pnpm exec vitest run scripts/mutate-changed.test.ts --reporter=verbose`: 26 tests. It runs the script beside the repository's `node_modules`, so it cannot see A02 | 0 | PASS |
| C07 | all touched | Every `*.utils.ts` has its test | The diff touches no `*.utils.ts`, and each touched workspace has a runner | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 01: a read the walk loses fails | `it('has an answer for every read of every page')` at one-missing-read-walk.test-utils.tsx:174, `toMatchFileSnapshot(WALKED_READS)` at :190. Seen failing with the defect put back | PASS |
| D02 | Row 02: a test belongs to one source | `describe('listSourcesOf')` in scripts/changed-statements.core.test.ts, `expect(listSourcesOf(file, FILES)).toEqual(sources)`, over ten cases | PASS |
| D03 | Row 02: the test of a neighbour grades nothing for the source given | `it('leaves out the test of a source beside the one given')`, `expect(listPathsToGrade([SALES_TEST], ['a/price.core.ts'], FILES)).toEqual([])` | PASS |
| D04 | Row 03: the test of a `.hook.tsx` finds its source | `'a test that draws a page'`, `'a/tax.hook.test.tsx'` gives `['a/tax.hook.tsx']`, same file | PASS |
| D05 | Row 04: the check names a missing spec and report | scripts/pr/feature-records.core.test.ts:201, which expects the "a technical-validation report" line | PASS |
| D06 | Row 04: the push prints that answer and refuses nothing | None. `scripts/pre-push-range.test.ts` never reads the notice. **Failing case:** delete `.husky/pre-push:359-360`, and a push on a `claude/` branch that lacks its spec prints nothing while every test stays green | FAIL (non-blocking) |
| D07 | Row 06: a later group is refused | `it('refuses a suite of a later group, where two workers would share a database')` in local-schema.setup.test.ts, `rejects.toThrow('back-e2e must run in group 0')` | PASS |
| D08 | Row 06: a worker moves to its database once | `it('moves a worker to its own database once, however many files it runs')`, `toBe('postgres://localhost/app_worker_3')` after two calls | PASS |
| D09 | Row 06: each worker owns a migrated copy | `it('gives each worker every migration')` in apps/pragma/test/database-per-worker.test.ts, `toEqual([{ title: 'Naima', artist: null }])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the diff write to an application database or keep state? | `git diff --name-status <base> HEAD` lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and nothing under `apps/*/api/`. The one database code is test setup, and it adds no module-level variable that changes | PASS |

## Blocking findings

- A02 — `mutate-changed.sh --shards` needs `oxc-parser`, and the CI job `mutation-shards` installs nothing, so it fails on every pull request and `mutation` never runs. The rule on sources needs no parser: `listSourcesOf` and `listPathsToGrade` in a module without that import would leave the job as it is.

## Non-blocking findings

- D06 — no test holds the notice of the push.

## Notes

- `mutation-shards` also runs no `actions/setup-node`. Does the Node of `ubuntu-latest` run a `.ts` file without a flag? Not checked here. The probe of A02 ran on Node 24.24.0.
- The inventory is incomplete on one point. `not_mutated_by_shards` in `scripts/mutate-changed.sh` was rewritten from a loop to one `grep -vxF`, and no row names it. `mutates a new workspace once over every shard` still covers it and passes.
- `docs/dantotsus/the-review-gate-that-only-watched-the-door.md` says the notice "is at `.husky/pre-push:378-380` today". The file has 362 lines, and the notice is at 356-360. Should that sentence go?

## Verdict: FAIL
