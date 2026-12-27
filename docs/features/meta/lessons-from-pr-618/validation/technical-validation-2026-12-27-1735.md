# Technical validation — Friction inventory of PR #618

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (a kaizen sweep has none)
- Branch: claude/lessons-from-pr-618
- Base: 6991716fc03980bcd7ab30e31dd444f260a10d70
- Run at: 2026-12-27T17:31:00+00:00
- Round: 2
- Reviewed: 08ccde29292034d11cf603753305b438a506b943
- Touched workspaces: root tooling (`scripts/`), `docs/`. No app or `infra/` file changed since round 1

This round reads only `9599c5be36590daabb098586b7b4c1468aad085e..08ccde29292034d11cf603753305b438a506b943`, one commit. The other rows stand in `technical-validation-2026-12-27-1723.md` and are left out here. No use case is routed to `/visual-validation`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 01, Root 1 | The fix still names another session's branch | scripts/branches-in-conflict.sh:17-20 | Run in a scratch repository with an amended `claude/mine` and a conflicting `claude/other`: only `[same-files] origin/claude/other, not merged, conflicts with this branch in: apps/x.ts` is printed. Dropping `--no-contains HEAD` prints nothing more: a branch stacked on HEAD merges without conflict, and the run printed nothing | PASS |
| A02 | Row 01, header of the script ("Name each other branch") | The session's own branch is left out when the local branch has another name or none | scripts/branches-in-conflict.sh:9 | `own_branch="origin/$(git branch --show-current)"` is `origin/` on a detached HEAD. Failing case, run in a scratch repository: push `claude/mine`, amend the same line, `git checkout --detach`, run the script. It prints `origin/claude/mine` as another branch. Expected: nothing. Pushing `HEAD:claude/mine` from a branch with another name would do the same (inferred). The notice refuses nothing, and a session on its own named branch does not meet it | FAIL (non-blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, the session's own branch is named after an amend | `08ccde292` scripts/branches-in-conflict.sh:9 and :20, `[ "$branch" != "$own_branch" ]`. Replayed in scratch repositories: after an amend, and after a rebase that resolves a conflict with a moved `main`, the script prints nothing. The round-1 version prints `origin/claude/mine` in both | PASS |
| R02 | D04, no test covers the session's own remote ref | `08ccde292` scripts/branches-in-conflict.test.ts:95, `it('leaves out the branch itself, as GitHub held it before an amend')`, `expect(printConflicts()).toBe('')`. Run here with the round-1 script put back, it is the one test of six that fails | PASS |
| R03 | B02, the ADR says Last Loop's preview keeps being seeded | `08ccde292` docs/adr/2026-08-09T1654-pragma-previews-clone-production.md:135-142, an amendment. It matches the `cloneFromSchema` check at .github/workflows/preview.yml:368, and `removeEveryEdition` did arrive with `9a2140d8e` (#617) | PASS |
| R04 | Note on the clone, dismissed: "a migration that runs the clone again did so before this branch" | The claim holds. `git diff --stat` from the base over `infra/cdk/src` is empty, and `provisionSchema` calls `migrateFromSource`, then `copySourceRows`, on every Update (infra/cdk/src/internal/migration-runner/index.ts) | PASS |
| R05 | Same note, dismissed: "a validator seeds again after it" | Holds as a remedy. A race fixture removes every edition first, `await removeEditions(await getAllEditions())` in `applyRaceFixture` of test-seed.service.ts, so a new seed clears editions the clone put back. No code makes the validator do it: before this branch the deploy itself seeded after the clone | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | No source file under `apps/` or `infra/`, no `VOCABULARY.md` and no `INVARIANTS.md` changed since round 1 | `git diff --stat` lists one ADR, the round-1 report, the hook firings, the script and its test | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | grep over `scripts/branches-in-conflict.test.ts` | One hit, the word "as" in a test title | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | tooling | `pnpm exec vitest run scripts/branches-in-conflict.test.ts --reporter=verbose`: 1 file, 6 tests | 0 | PASS |
| C02 | tooling, lint | `scripts/pre-push-passed.sh 9599c5be36590daabb098586b7b4c1468aad085e` prints `knip oxlint commitlint tooling` | recorded pass | PASS |
| C03 | @borso-app/last-loop-lepin | not run: no file of the app changed since round 1, whose core and e2e runs passed. e2e not run: no api/ or domain/ file changed | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The session's own branch is left out after an amend | See R02 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the fix write to a database or keep state? | No. `git diff --stat` since round 1 lists no `*.service.ts`, `*.repository.ts` or `*.controller.ts` | PASS |

## Blocking findings

- None.

## Non-blocking findings

- A02 — on a detached HEAD, `branches-in-conflict.sh` still names the session's own amended branch.

## Notes

- None.

## Verdict: PASS
