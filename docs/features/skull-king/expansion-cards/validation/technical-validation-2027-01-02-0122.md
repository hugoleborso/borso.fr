# Technical validation — A table playing with the expansion counts its cards

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/focused-thompson-del30v (name read from its friction log; the brief gave only the SHA)
- Base: fbc1c910094e5d768c3f675a5e0206cd3036ff31
- Run at: 2027-01-02T01:23:40Z
- Round: 1 (on the revision made since [`technical-validation-2027-01-02-0119.md`](technical-validation-2027-01-02-0119.md), a round 2 that passed)
- Reviewed: 015943c90937b3f79e528aa0b4448983d4d16e86
- Touched workspaces: none

The revision changes no code. Its two commits, `a4334a695` and `015943c90`, add or change ten files: the previous report, the run's records, three friction logs and two hook counts. `git diff <base>..HEAD --stat` prints nothing for `apps`, `infra`, `packages`, `scripts`, `.claude`, `lint-rules`, the lockfile, the spec and the plan. Every row of the spec stands in the earlier reports and is left out here; I did not check them again. 0 use cases of this revision routed to /visual-validation.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | None | The revision changes no behaviour the spec describes | `git diff fbc1c910094e5d768c3f675a5e0206cd3036ff31..HEAD --name-status` | Only paths under `docs/features/skull-king/expansion-cards/runs/`, its `validation/`, `docs/kaizen/` and `docs/quality/hook-firings/` | PASS |

## Dismissals since the previous report

The previous report had no finding. Its one question is dismissed by `015943c90`, so each claim of that reason is checked. Lines are in `.claude/workflows/feature-pipeline.js`, read and not run.

| # | Claim of the reason | Checked | Verdict |
|---|---|---|---|
| R01 | "Within one run it already does" review a fix made after its last run | True. `fix` sets `work.isReviewed = false` (line 485), and `for (let run = TWO_RUNS + 1; !work.isReviewed; run += 1)` (line 540) reviews again before *Ship*, up to `MOST_TECHNICAL_RUNS = 4` (line 162) | PASS |
| R02 | "A new run started on a failed last review does not" | True. With two runs counted, `while (runs < TWO_RUNS)` (line 500) is skipped, and `conclude` returns `needs-main-session` on `last.verdict === 'FAIL'` | PASS |
| R03 | The gap is "in the pipeline every app shares, outside this feature's spec" | True. The script takes its feature from its inputs, and the spec names neither a workflow nor a pipeline (grep) | PASS |
| R04 | "It is in the friction log" | True. `docs/kaizen/worktree-wf_bf148fee-811-5.md`: "a new run started on a state.json with technical.runs 3 and verdict FAIL makes no review of the fix committed since" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, every `reviewer` bullet | No file to read: the checklist covers source files under `apps/` and `infra/`, `VOCABULARY.md` and `INVARIANTS.md` | None is in the diff (A01) | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | No TypeScript file in the diff | A01 | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/skull-king, core | `pnpm --filter @borso-app/skull-king run test:core --changed fbc1c910094e5d768c3f675a5e0206cd3036ff31 --reporter=verbose` selects no test, as no file of the app changed: `No test files found, exiting with code 0`. The proof that the tests pass is `scripts/pre-push-passed.sh cd6d6c4575077020faff4ddad1c6d535d94b59d2`, which covers the last code change, `fbc1c9100`, up to HEAD. It prints `knip commitlint typecheck-skull-king architecture-externals oxlint tests-skull-king` | 0 | PASS |
| C02 | @borso-app/skull-king, e2e | not run: no `api/` or `domain/` file changed | - | PASS |
| C03 | The gates on this revision | `scripts/pre-push-passed.sh fbc1c910094e5d768c3f675a5e0206cd3036ff31` prints `knip commitlint` | 0 | PASS |
| C04 | @borso-app/skull-king | Each of the three `*.utils.ts` (`session-cookie`, `join-code`, `sw-cache`) has its sibling `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

Skipped: the revision adds no behaviour, so it owes no test.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | The revision writes to no database and keeps no server state | The diff since the base lists no file under `api/` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

None.

## Verdict: PASS
