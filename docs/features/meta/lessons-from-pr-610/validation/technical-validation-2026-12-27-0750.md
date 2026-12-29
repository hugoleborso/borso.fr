# Technical validation — Friction inventory of PR #610

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none, a kaizen sweep has none by design
- Branch: claude/lessons-from-pr-610
- Base: 7607bedc34161ae113557a77d22cff1ac8e5d59e
- Run at: 2026-12-27T07:51:30Z
- Round: 2
- Reviewed: a49cebf6a420decd89a6c1e0d6ee8a453de561ef
- Touched workspaces: root tooling (`scripts/`), `.github/workflows/`

This round reads only `431e66de0bd837fef637be4390e050445cb6d904..a49cebf6a420decd89a6c1e0d6ee8a453de561ef`. The other rows stand in [`technical-validation-2026-12-27-0739.md`](technical-validation-2026-12-27-0739.md) and are left out here. 0 use cases routed to /visual-validation.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 18, *Structure* | "the rule has a module of its own with no import" | scripts/tested-sources.core.ts:1-29; scripts/paths-to-grade.ts:2 | `import { listPathsToGrade } from './tested-sources.core.ts';`. The module holds no `import` line, and both functions moved with no edit | PASS |
| A02 | Row 18 | "the job reads the Node version of the repository" | .github/workflows/ci.yml:435-437 | `- uses: actions/setup-node@v7` with `node-version-file: .nvmrc`, before the step `shards`. `.nvmrc` says 24.22.3 | PASS |
| A03 | *Structure* | "This sweep also shortened `not_mutated_by_shards` in the same script, with the same answer" | scripts/mutate-changed.sh, `not_mutated_by_shards` | `{ grep -vxF "$mutated_by_shards" \|\| true; }` between a `sed` that adds the prefix and one that removes it. Compared by reading with the loop of the base: same whole-line, fixed-string match, and empty names dropped in both | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, blocking: `--shards` needs `oxc-parser` where the CI job installs nothing | `a49cebf6a` scripts/tested-sources.core.ts:1, scripts/paths-to-grade.ts:2. Replayed in a fresh clone with no `node_modules`, on Node 24.24.0: `scripts/mutate-changed.sh --shards 7607bedc34161ae113557a77d22cff1ac8e5d59e` prints `["1/1"]` and exits 0. The same clone on `431e66de0` prints `Cannot find package 'oxc-parser'` and exits 1 | PASS |
| R02 | D06, non-blocking, dismissed by `a49cebf6a`: "the notice of the push refuses nothing, and its answer is tested in scripts/pr/feature-records.core.test.ts, which reads the function CI runs" and "was seen on this branch's first push" | The claim holds. `.husky/pre-push` runs the check with `\|\| printf`, so its failure does not end the hook. `check-feature-records.ts` calls `checkFeatureRecords`, the push and `ci.yml:658` both run that script, and `it('names the app, every missing record and what writes it')` asserts its lines. The push itself cannot be replayed. The same command on `a3a3a2b17`, the commit before the list moved, names `apps/pragma/site/src/__snapshots__/one-missing-read.txt` and exits 1, which agrees with row 17 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | The files the fix touched, read in full | No finding. `tested-sources.core.ts` says what it holds, and the new test title states its behaviour and its condition | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` over the changed scripts | One hit, the word "as" in a test title at scripts/mutate-changed.test.ts:289 | PASS |
| B03 | Lint, types and unused code | `oxlint` on the seven changed scripts, `pnpm run typecheck:tooling`, `knip` | Each exits 0 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | tooling | `scripts/pre-push-passed.sh 431e66de0bd837fef637be4390e050445cb6d904` prints `knip oxlint commitlint tooling` | 0 | PASS |
| C02 | tooling | Run again to name the files: `pnpm exec vitest run --changed 431e66de0bd837fef637be4390e050445cb6d904 --coverage --reporter=verbose`. `tested-sources.core.test.ts`, `changed-statements.core.test.ts` and `mutate-changed.test.ts`, 58 tests, 100 % of both gated files | 0 | PASS |
| C03 | applications and packages | Not run: the fix touches no file under `apps/`, `packages/` or `infra/` | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 18: "a test runs the script where nothing is installed" | `it('counts them where no package is installed, as its CI job runs')` at scripts/mutate-changed.test.ts:289, `expect(repository.readShards(join(scripts, 'mutate-changed.sh'))).toEqual(['1/1'])`. Seen failing: with `import { parseSync } from 'oxc-parser'` put in `tested-sources.core.ts`, this test alone fails, with `Cannot find package 'oxc-parser'`, and the 26 others pass | PASS |
| D02 | Rows 02 and 03, whose tests moved | `describe('listSourcesOf')` and `describe('listPathsToGrade')` in scripts/tested-sources.core.test.ts hold the same ten, six and one cases, with the same assertions | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the fix write to a database or keep state? | The files it changes are scripts, their tests, one CI job and documents. No service, repository or controller is among them | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The job `mutation-shards` itself was not run, because it starts on a pull request. R01 runs its command under the same condition, no package installed, on Node 24.24.0 and not on the 24.22.3 of `.nvmrc`.

## Verdict: PASS
