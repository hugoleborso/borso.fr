# Technical validation — Friction inventory of PR #635

- Spec: [`../inventory.md`](../inventory.md), section *Result*
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-635
- Base: 23cb381bd76f9f8b3751362bf0310bf8c39bf103
- Run at: 2027-01-02T03:36:00Z
- Round: 2
- Reviewed: d1cc5f80271b799cc661e05bce2f816f2801b31c
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/mois-des-darons

This report reads `git diff 23cb381bd76f9f8b3751362bf0310bf8c39bf103..HEAD`, one commit, and the functions it touches. The other rows stand in the earlier reports. The commit message dismisses no finding. 3 use cases are routed to `/visual-validation`: the dimmed look of V5, the fit of V6, and the sentences as drawn in V1, V2 and V4.

`scripts/pre-push-passed.sh` printed nothing for this base, so every run below was made here. The probes are temporary component tests, with a stubbed server that compares `seen` as `didCorrectPunch` and the limit route do. They were deleted, each source file changed for a red probe was copied back, and `git status --short` was empty before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | V3, and the goal of the brief: "never refuse one person's own next edit" | One organiser saves two times in a row on one loop. Both are saved and no refusal shows | apps/last-loop-lepin/site/src/components/organisms/CorrectionPanel.tsx:97 | `setDraft((latest) => dropDraftMadeOverAnotherTime(latest, isRefusedAsChanged));` keeps the draft after any other failure, with the `seenFinishedAt` of before the save. **Case, run twice:** the loop is stored at 06:42. Save 06:41. The server stores it and the answer is lost (run as a 503). The list is read again and holds 06:41. The same organiser types 06:40 and saves. The request still says `seen: 06:42` → 409, and the screen says the time was already corrected. Expected: 06:40 stored. Nobody else changed it. Nothing is lost: the field then shows 06:41, and a further save should pass. The line is older than this commit, which only moved it, and no earlier report names the case. Saving 06:41 again is accepted by the `inArray` of `didCorrectPunch` (read, not run). Mois des darons has no such hole by reading, because its next pick names the limit read again | FAIL (blocking) |
| A02 | V1 | The field shows the stored time after a refusal, even if another time was typed meanwhile | CorrectionPanel.tsx:99; correction-panel.core.ts:46 | `return isRefusedAsChanged ? null : latest;`. Run: 06:41 sent, 06:40 typed during the save, refused. The field shows the 06:30 of the other organiser, the refusal names 06:41, and the next save is stored. This answers the question in the Notes of the previous report | PASS |
| A03 | V3, last sentence | A runner closed and opened again during the save takes no time until it ends | CorrectionPanel.tsx:111; punches.ts:132 | `isDisabled={isSavingFromEarlierOpening}`. Run with the server not yet storing: typing 06:39 changes nothing. The same when the save is refused after the reopening: the field shows the stored time, the refusal shows, and the next save is stored | PASS |
| A04 | V4 | The refusal takes the place of « Proposée par … » | apps/mois-des-darons/site/src/components/organisms/TaskDetailSheet.tsx:103 | `{hasLimitFailure ? (<FailureNote … />) : (<p …>{t('tasks.proposed-by', …)}</p>)}` | PASS |
| A05 | V4 | The refusal speaks of the pick just made | TaskDetailSheet.tsx:50 | `const limitFailure = isChangingLimit ? (latestPick?.error ?? null) : null;` reads the save kept by the whole application. **Case, run:** « Chaque jour » is refused. The admin closes the sheet, opens the same task again and presses the pencil. « « Chaque jour » : trop tard, limite changée. » is there before any pick, in place of the proposer. It goes at the next pick, or when the library forgets the save, 5 minutes by its default (not measured). Before this commit the refusal left with the panel, by reading. Introduced: this branch. Fix size: one file | FAIL (non-blocking) |
| A06 | V5 | No second pick during a save, even after closing and opening again | TaskLimitPanel.tsx:16 | `const isSaving = latestPick?.status === 'pending';`. Run with the choice closed, and with the whole sheet closed: one request leaves, then the next pick is stored with no alert | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01 | `d1cc5f802` tasks.queries.ts:57, `if (isReading) void queryClient.invalidateQueries({ queryKey: tasksKeys.all });`. **Blank page**, run: a proposal answered before the first read now ends on the full list. **Lost news**: the test at TasksPage.test.tsx:374 shows the other task's new title, and fails without the line | PASS |
| R02 | A02 | `d1cc5f802` TaskLimitPanel.tsx:15 and tasks.queries.ts:109. See A06 | PASS |
| R03 | A03 | `d1cc5f802` punches.ts:103, `const isSaving = useIsMutating({ mutationKey }) > 0;`. The path named, closing and reopening the runner during the save, is closed. See A03 above. A01 above is another path to the same refusal | PASS |
| R04 | D05 (non-blocking) | Nothing. The diff adds no test of a pick that follows a failed one. The behaviour was run again and holds: 503, then `daily` stored with no alert | FAIL (non-blocking) |
| R05 | Question in Notes | The stored time wins, and V1 now says so. See A02 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | the seven changed source files read in full | No finding. "a pessimistic mutation writes what the response holds, then invalidates the affected key": tasks.queries.ts:57 invalidates only when it cancelled a read, which covers what the cancel took away | PASS |
| B02 | Type assertions are `as const` or `as unknown`, no `any` | the diff read | `['task-limit', taskId] as const` alone | PASS |
| B03 | Lint and types | `pnpm run lint`, `typecheck` of both applications | all exit 0 | PASS |

## C. Tests pass

`<base>` is 23cb381bd76f9f8b3751362bf0310bf8c39bf103.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed <base> --coverage --reporter=verbose`: 8 files, 218 tests, `CorrectionPanel.test.tsx` among them | 0 | PASS |
| C02 | @borso-app/mois-des-darons | same command and flags: 16 files, 191 tests, `TasksPage.test.tsx` among them | 0 | PASS |
| C03 | both, e2e | not run: no api/ or domain/ file changed | - | PASS |
| C04 | both, the walk | `pnpm screens mois-des-darons --only limit`: no defect on 6 screens, 198 measures. `pnpm screens last-loop-lepin --only correction`: no defect on 3 screens, 84 measures | 0 | PASS |
| C05 | both | each `*.utils.ts` has its `*.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | V5: no second pick after closing and opening again | `takes no second pick during a save, even once the choice is closed and opened again` in TasksPage.test.tsx; `expect(daily.disabled).toBe(true)`. It fails when the panel reads its own save alone, run here | PASS |
| D02 | A read cancelled by a write is made again | `keeps the limit just saved when a read sent before it answers late, and reads again` at TasksPage.test.tsx:374; `expect(await screen.findByText('Réparer le vélo')).toBeTruthy()` | PASS |
| D03 | V3: a reopened runner takes no time until the save ends | `takes no time during a save for a runner closed and opened again…` at CorrectionPanel.test.tsx:177 asserts the button alone. With `isDisabled={false}` on the field, all 5 tests still pass. Its stub answers the read of the reopening with the time already saved, so a time typed there names the right one. A read that still gives the old time, and an assertion on the field, would catch it | FAIL (non-blocking) |
| D04 | V1: a time typed during a refused save is dropped | `drops the time typed over one that somebody else changed, and keeps it after any other failure` at correction-panel.core.test.ts:84; `expect(dropDraftMadeOverAnotherTime(draft, true)).toBeNull()` | PASS |
| D05 | V4: the refusal names the lost pick, and the choice shows the stored limit | `names the limit refused and shows the one another admin picked` at TasksPage.test.tsx:418; the alert's `textContent` and `checked` are asserted | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | All write paths | Any added or changed | The diff changes no file under `api/`. `didCorrectPunch` still holds the rule in one `UPDATE`, with `inArray(loopPunchesTable.finishedAt, [seenFinishedAt, correction.finishedAt])` at punch.repository.ts:143 | PASS |

## Blocking findings

- A01 — Last Loop: when a correction is stored but its answer is lost, the same organiser's next time is refused as somebody else's change.

## Non-blocking findings

- A05 — Mois des darons: an old refusal shows again when the task is reopened, before any pick.
- R04 — no test holds the next pick after a first pick that failed.
- D03 — the test of the reopened runner passes without the disabled field.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A01 has one trap. After a failure that is not a refusal, the draft can move to the stored time only when that time is the one just sent. Moving it in every case would let a time typed over another organiser's change through in silence.

## Verdict: FAIL
