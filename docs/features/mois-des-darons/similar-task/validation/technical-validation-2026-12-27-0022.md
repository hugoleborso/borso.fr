# Technical validation — A proposal that looks like an existing task says so first

- Spec: [`../spec/spec.md`](../spec/spec.md) (S below) and [`../../vote-start/spec/spec.md`](../../vote-start/spec/spec.md) (V below)
- Plan: none (Tier 1)
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 613c02cacb8449e3d361268a51b677e661119b1c
- Run at: 2026-12-27T00:24:20Z
- Round: 1
- Reviewed: 8fc961d2db28b844a2498f76ed33eb8ed04812d6
- Touched workspaces: @borso-app/mois-des-darons

This is round 1 on the revision made since [the last report](./technical-validation-2026-12-27-0006.md), which passed. It reads only `613c02cacb8449e3d361268a51b677e661119b1c..8fc961d2db28b844a2498f76ed33eb8ed04812d6`, one commit whose only source file is `site/src/components/molecules/TaskRow.tsx`. The other rows stand in the three earlier reports. The commit answers row D2 of [the last visual report](./visual-validation-2026-12-27-0006.md), the checks and votes that did not line up. No spec text changed.

1 use case routed to /visual-validation; out of scope for this report (V10: the place of the check and the vote on the row). Paths are relative to `apps/mois-des-darons/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | V10 | A voted task keeps its check and its vote, a number of points or `Refus` | site/src/components/molecules/TaskRow.tsx:63 | `<span className="flex min-w-11 justify-end">` wraps the unchanged `isPoints ? ( ownVote.points ) : ( … t('tasks.vote.refusal') … )` | PASS |
| A02 | V10 | The time left of a voted task stays beside its limit | site/src/components/molecules/TaskRow.tsx:53 | `{hasClosing ? <> · {closing}</> : null}`, inside `detail`, untouched | PASS |
| A03 | V8 | A task whose vote has started shows the time left, one that has not shows none | site/src/components/molecules/TaskRow.tsx:75 | `if (!hasClosing) return <ListRow {...row} />;` then `endVariant="words" end={<span className={WORD_CLASS}>{closing}</span>}`. Only the alignment changed | PASS |
| A04 | S2 | A row of the question is the one of the task list | site/src/components/organisms/SimilarTasksQuestion.tsx:39 | `<TaskRow`, the same component as `TaskBoard.tsx:97`, so both take the change | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/mois-des-darons/site/src/components/molecules/TaskRow.tsx` | exit 0, nothing printed. `run typecheck` also exits 0 | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` over the same file | no match | PASS |
| B03 | Standards checklist | `TaskRow.tsx` read in full, with the blueprint `molecule-presentational` | no finding. The change reuses the `words` variant that `ListRow.tsx` already had | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 613c02cacb8449e3d361268a51b677e661119b1c --coverage --reporter=verbose` | 0. 2 files, 33 tests: `site/src/routes/TasksPage.test.tsx` and `site/src/routes/RootPage.test.tsx` | PASS |
| C02 | @borso-app/mois-des-darons | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | V10: a voted row shows the vote, in points | `marks the tasks an admin voted on, with their vote, below the ones that wait for it`, site/src/routes/TasksPage.test.tsx:198; `expect.stringMatching(/^PurgerUne fois · .*[56] hTon vote 30$/u)` :220 | PASS |
| D02 | V10: a voted row shows the vote, as `Refus` | same test, `expect.stringMatching(/^BouderUne foisTon vote Refus$/u)` :221 | PASS |
| D03 | V10: the time left moves beside the limit | same test, `Une fois · .*[56] h` before `Ton vote` :220 | PASS |
| D04 | V8: an unvoted task shows its time left at the end of the row | same test, `expect.stringMatching(/^Changer les draps.*[56] h$/u)` :219 | PASS |
| D05 | V8: a task whose vote has not started shows no time in the list | `shows no time on a vote nobody gave points to, then the time left once an admin does`, TasksPage.test.tsx:177; `expect(screen.queryByText(/\d (h\|min)$\|Clos/u)).toBeNull()` :192 | PASS |
| D06 | V10: the checks and the votes line up from one row to the next | layout in a browser | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none in the range | Write path or per-process state | `git diff --name-only 613c02cacb8449e3d361268a51b677e661119b1c...HEAD -- apps infra packages scripts` lists `TaskRow.tsx` alone, which holds no state. The write paths of the branch stand in the first report, E01 to E03 | PASS |

## Blocking findings

- none

## Non-blocking findings

- none

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- D06 was measured here anyway, because the fix rests on 44 px being wider than every vote. On the local app as `Grand Daron`, with votes of 1, 2, 11, 15, 25, 88, 100 and `Refus`, every check starts 82 px from the right edge of its row and every vote ends 12 px from it, at 375 x 812 and at 1280 x 720. The widest votes are `Refus`, 41.8 px, and `100`, 39.6 px. The question sheet was not measured again with this change.
- The last visual report still ends on FAIL, on D2 alone. `/visual-validation` has to close that row.

## Verdict: PASS
