# Technical validation — Friction inventory of PR #635

- Spec: [`../inventory.md`](../inventory.md)
- Plan: none (kaizen sweep)
- Branch: claude/lessons-from-pr-635
- Base: 4442d2e02daf010cc4c07d133710b42cc629d948
- Run at: 2027-01-02T03:20:00Z
- Round: 1, on the revision made since `technical-validation-2027-01-02-0250.md` (the brief calls it round 3)
- Reviewed: 23cb381bd76f9f8b3751362bf0310bf8c39bf103
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/mois-des-darons

This report reads `git diff 4442d2e02daf010cc4c07d133710b42cc629d948..HEAD` alone. The other rows stand in `technical-validation-2027-01-02-0235.md` and `technical-validation-2027-01-02-0250.md`. No commit message dismisses a finding. 3 use cases are routed to `/visual-validation`: the dimmed look of V5, the fit of V6, and the sentences as drawn in V1, V2 and V4.

`scripts/pre-push-passed.sh` printed nothing for this base, so every run below was made here. The probes were component tests with a server that compares `seen` as the real one does, and one rewrite of the repository. Each was undone, and `git status --short` was empty before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | The brief: no other hook using `useSettleTask` broke | The cancel added for the limit leaves the proposal and the vote as they were | apps/mois-des-darons/site/src/lib/queries/tasks.queries.ts:47 | `await queryClient.cancelQueries({ queryKey: tasksKeys.all });` then `setQueryData`, and nothing reads the list again. **Blank page:** a member opens Tâches, and the first `GET /api/tasks` is slow. The button « Proposer une tâche » is already there. They send a title, and the `POST` answers before the `GET`. The first read is cancelled, `writeTask(undefined, task)` writes nothing, and no read follows. The page then holds its title and its button, with no list, no error and no retry, until something else starts a read. **Lost news:** the admin comes back to the window, which reads the list. Another task has changed since, such as a vote that closed. They pick a limit before that read answers. It is cancelled and never made again, so the other task keeps its old state on screen. Both were run, the second with a changed title standing for the other task's change. The vote and the proposal go through the same function, which was read and not run for this second case. With the cancel line removed, both pass. With `invalidateQueries` added after the write, both pass too | FAIL (blocking) |
| A02 | V5 | While a pick is being saved, the three other limits take no tap, and no refusal shows on the next pick | apps/mois-des-darons/site/src/components/organisms/TaskLimitPanel.tsx:25 | `isSaving={changeLimit.isPending}` is the state of this mount of the panel alone. The admin picks « Chaque semaine », and closes then reopens the panel with the pencil before the answer. The limits take taps again. They pick « Chaque jour ». Sent: `{"limit":"weekly","seen":{"limit":"once"}}`, then `{"limit":"daily","seen":{"limit":"once"}}` → 409. Stored: `weekly`. Screen: « Chaque jour » : trop tard, limite changée. Nobody else changed it. The dantotsu says « takes no second pick until the first is saved », which is false here | FAIL (blocking) |
| A03 | V3, first half | One organiser saves two times in a row on one loop. Both are saved and no refusal shows | apps/last-loop-lepin/site/src/components/organisms/CorrectionPanel.tsx:72 | True while the runner stays open, see D01. Same hole as A02 when the runner is closed and reopened during the save: `useCorrectPunch()` and the draft belong to the field, which is mounted again. Save 06:41, close and reopen the runner, type 06:40, press. The button is enabled. The second request still names the time of before the first → 409 `changed-meanwhile` with 06:40. Stored: 06:41 | FAIL (blocking) |
| A04 | V3, second half, and visual defect D1 | A time typed while the first is being saved stays in the field | CorrectionPanel.tsx:94; correction-panel.core.ts:50 | `setDraft((latest) => keepLaterDraft(latest, timeOfDay, corrected));`. The key on `punch.finishedAt` is gone. Run: save 06:41, type 06:40 during the save, the field still reads 06:40 after the answer | PASS |
| A05 | V1 | After a refusal the field shows the stored time | CorrectionPanel.tsx:98 | `setDraft((latest) => dropDraftMadeOverAnotherTime(latest, isRefusedAsChanged));`. Run: the field reads the time the other organiser stored | PASS |
| A06 | V1, V2, V4 | The three sentences | apps/last-loop-lepin/site/src/i18n/fr.json:347, en.json:347; apps/mois-des-darons/site/src/i18n/fr/common.json:67 | `{{name}}, {{detail}} : trop tard, heure déjà corrigée.`, `{{name}}, {{detail}}: too late, time already corrected.`, `« {{value}} » : trop tard, limite changée.`. The French colons follow a no-break space, which closes visual defect D4 | PASS |

## Findings of the previous report

| # | Row | Fixed by | Verdict |
|---|---|---|---|
| R01 | R02 (blocking) | `23cb381bd`. **Late read:** tasks.queries.ts:47 cancels it, and the next pick sends `seen: weekly`. **Failed first pick:** TaskLimitPanel.tsx:27 sends `seenLimit: limit`, the limit stored, and the other limits are disabled while the panel saves. Run with a first answer of 503: the second sends `seen: once`, and `daily` is stored with no alert. Both paths named are closed. The fix of the first opened A01, and A02 is a third path to the same refusal | PASS |
| R02 | R09, E02 (non-blocking) | `23cb381bd` apps/last-loop-lepin/api/src/punch/punch.controller.test.ts:160, `await openConnectionsForConcurrentRequests();`. With the rule replaced by a read, a comparison and a plain write, the test failed 6 times in 8. It passes on the real code | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a pessimistic mutation writes what the response holds, then invalidates the affected key, because the read that follows can fail" | each changed source file read in full | `useSettleTask` at tasks.queries.ts:43 writes and does not invalidate. Introduced: pre-existing, and harmful since this branch cancels the read under way. Fix size: one file, plus the test stubs that answer the old list to a second read. Counted in A01 | PASS |
| B02 | Type assertions are `as const` or `as unknown`, no `any` | the diff read | none added | PASS |
| B03 | Lint and types | `pnpm run lint`, `typecheck` of both applications | all exit 0 | PASS |

## C. Tests pass

`<base>` is 4442d2e02daf010cc4c07d133710b42cc629d948.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `run test:core --changed <base> --coverage --reporter=verbose`: 28 files, 496 tests, `CorrectionPanel.test.tsx` and `correction-panel.core.test.ts` among them | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | `run test:e2e --changed <base> --reporter=verbose`: 1 file, 12 tests, `punch.controller.test.ts` | 0 | PASS |
| C03 | @borso-app/mois-des-darons | `test:core`, same flags: 28 files, 298 tests, `TasksPage.test.tsx` among them | 0 | PASS |
| C04 | @borso-app/mois-des-darons | not run: no api/ or domain/ file changed | - | PASS |
| C05 | both, the walk entries this diff adds | `pnpm screens last-loop-lepin --only correction`: no defect on 3 screens, 84 measures. `pnpm screens mois-des-darons --only limit`: no defect on 5 screens, 162 measures. The Last Loop picture at 375x553 shows the refusal | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | V3: a time typed during a save stays, and is sent over the one saved | `keeps a time typed while the one before is being saved, and sends it over that one` at CorrectionPanel.test.tsx:141; `{ finishedAt: correctedAgain, seen: { finishedAt: corrected } }` | PASS |
| D02 | V1: the field shows the stored time after a refusal | `shows the time another organiser saved when a correction made over the old one is refused` in CorrectionPanel.test.tsx; `expect(readTime()).toBe(formatHourMinute(new Date(corrected)))` | PASS |
| D03 | V5: the other limits take no tap during a save, and the next pick is saved | `takes the next pick once the first one is saved, over the limit it stored` at TasksPage.test.tsx:318; `expect(daily.disabled).toBe(true)` and `expect(sent[1]).toEqual({ limit: 'daily', seen: { limit: 'weekly' } })`. The reopened panel has no test, and is counted in A02 | PASS |
| D04 | A read that answers late does not undo the limit saved | `keeps the limit just saved when a read sent before it answers late` in TasksPage.test.tsx. It fails when the cancel is removed, run here | PASS |
| D05 | A first pick that failed does not refuse the next one | (none found). The behaviour was run here and holds, see R01. Nothing breaks today | FAIL (non-blocking) |
| D06 | V4: the refusal names the lost pick, and the choice shows the stored limit | `names the limit refused and shows the one another admin picked` at TasksPage.test.tsx:379; the alert's `textContent` and `checked` are asserted | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `correctPunch` → `didCorrectPunch` (apps/last-loop-lepin/api/src/punch/punch.repository.ts) | Concurrent proof | `inArray(loopPunchesTable.finishedAt, [seenFinishedAt, correction.finishedAt])` in the one conditional `UPDATE`, unchanged by this diff. The concurrent test at punch.controller.test.ts:155 now catches code without it, see R02 | PASS |
| E02 | Other write paths and module state | Any added | The diff changes no service, repository or controller, and only one API test | PASS |

## Blocking findings

- A01 — Mois des darons: a proposal sent before the first read answers leaves a blank task page, and a limit, vote or proposal saved during a read drops what that read would have shown.
- A02 — Mois des darons: closing and reopening the limit panel during a save lets a second pick leave, which is refused as somebody else's change.
- A03 — Last Loop: closing and reopening a runner during a save does the same to a second correction.

## Non-blocking findings

- D05 — no test holds the next pick after a first pick that failed.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- When the save under way is refused, a time typed during it is dropped too, and the sentence names only the time that was sent. V1 asks for the stored time in the field and V3 for the typed one to stay. Which one should win here?
- A01 and the late read of R01 can both hold: cancel, write, then invalidate, as `useCorrectPunch` of Last Loop does.

## Verdict: FAIL
