# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: 14aca20d4411fb9f36ca442b69fe8e4c3d80a5c5
- Run at: 2026-12-24T11:26:31Z
- Round: 2
- Reviewed: c83c633b9308448eb16ff09438184d8328ca1968
- Touched workspaces: @borso-app/pragma

This round reads `0ce7ac019735f046ea689416d9e24d904386872a..HEAD`, one commit, against the blocking findings of [the round-1 report](./technical-validation-2026-12-24-1050.md). The other rows stand in the earlier reports ([1005](./technical-validation-2026-12-24-1005.md), [1024](./technical-validation-2026-12-24-1024.md), [1050](./technical-validation-2026-12-24-1050.md)). 0 use cases of this diff routed to /visual-validation; out of scope for this report.

The fix carries new scope: the detach of a setlist, the kanban move, the deletion of a member, the words of the mastery grid, and the draft of a task. Categories A and D cover it.

Ten probe tests ran on the real hooks, forms and pages, then were deleted. Six failed, and rows A01 to A04 quote them. Red checks removed one part of the fix at a time and restored it.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, a break added after a refused removal | `c83c633b9` apps/pragma/site/src/lib/queries/setlist-breaks.queries.ts:49, :67, :84, `mutationKey: setlistKeys.entryMutation()`. The case of the report now ends on both breaks, and no read leaves while the `POST` waits (measured) | PASS |
| R02 | A03, a removal made while the breaks are read again | `c83c633b9` setlist-breaks.queries.ts:119, `void queryClient.cancelQueries({ queryKey: key })`. The case of the report now ends at `songsBefore: 2` (measured). The cancel has two cases of its own, A02 and A03 below | PASS |
| R03 | A05, a refused save of a bar or a member beside a later one | `c83c633b9` BarsPage.tsx:158-159, `updateBar.mutateAsync(input).then(showSaved, reportError)`, and MembersPage.tsx:116-118, the same shape | PASS |
| R04 | C01, `sheet-refused-save.test.tsx` red for a task | `c83c633b9` TaskForm.tsx:91, `form.handleSubmit().catch(() => undefined)`, and `isSubmitRejectionUncaught` removed for the task. `says so in words inside the sheet of 'a task'` passes | PASS |
| R05 | C08, 14 mutants not killed | `c83c633b9` 86 mutants killed out of 86 in `setlist-breaks.hook.ts` and `task-sheet.hook.ts` | PASS |
| R06 | D03, no test that the read of the breaks takes no waiting change off the screen | `keeps a break accepted after a refused removal, and a removal made while the breaks are read` at setlist-breaks.hook.test.tsx:224. It fails without the `cancelQueries` line. **It still passes with the three `mutationKey` lines removed** (measured, 8 passed), so nothing guards the fix of A02. Its stub answers the `POST` at once, so the `GET` sees the new break either way. A `POST` held open, with a check that no `GET` leaves meanwhile, does fail without the keys | FAIL (blocking) |
| R07 | D07, no test of a second save after a refused one, bars and members | `says a refused save beside a later one, and keeps the bar opened since` at BarsPage.test.tsx:128, asserted at :151, and `says a refused save though the member saved after it is accepted` at MembersPage.test.tsx:99, asserted at :120 | PASS |
| R08 | D04, D08 and D11, dismissed by the commit message: they "ask for a test of code the review read as right" | The claim holds. The 1050 report writes "The code is right" in D04 and D11, and "The code is right as read" in D08 | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 12 | "one typed and put aside is kept": the draft leaves once its own task is saved | apps/pragma/site/src/lib/sheet-draft.store.ts:46-49, called at TaskForm.tsx:71 | `const isRetyped = JSON.stringify(takeDraft(store.drafts, key)) !== JSON.stringify(saved); if (isRetyped) return;` The kept draft is the text of the last close, not of the save. **Case 1**: New task, type « Acheter », Escape. Open New task, which gives « Acheter » back, complete it to « Acheter des cordes », Save, accepted. New task then opens on « Acheter », where it should be blank. **Case 2**: the same on an existing task. It reopens on « Acheter » though « Acheter des cordes » is stored, and a Save writes the old title back. Both measured. Both pass with `kept.discard()`, so this commit brings the defect | FAIL (blocking) |
| A02 | 8, 6 | A song removed while the breaks load for the first time | setlist-breaks.queries.ts:119 | The line cancels the first read too, and nothing starts it again. **Case**: the songs of a setlist are cached and its breaks are not, as after the home page, which reads the entries alone. Open the setlist, remove a song before the breaks answer. The removal is accepted, the breaks stay `undefined`, the query is `idle` after 1 `GET`, and the break is missing until the setlist is opened again (measured on the hook; the way in through the home page is read, not run). Without the line the break shows, so this commit brings the defect | FAIL (blocking) |
| A03 | 2, 6 | A refused removal, then two accepted ones, the last during the new read | setlist-breaks.queries.ts:119-126 | The read is there because the undo is only close. Cancelling it leaves the close value for good. **Case**: songs a, b, c, a break, d. Remove `a`, then `d`. `a` is refused, the undo gives 2 where the server has 3, and the read leaves. Remove `b` before it answers. The screen ends with the break after 1 song, the server has it after 2, and no other `GET` leaves (measured). Without the line it ends at 3, wrong too, so the round-1 defect is moved and not removed | FAIL (blocking) |
| A04 | 12, for a bar | The bar opened since stays as typed when the one saved before it is accepted | apps/pragma/site/src/routes/bars/BarsPage.tsx:149-152 | `setFormInitial((current) => (current === formInitial ? null : current)); setWriteCount((current) => current + 1);` The form's key holds `writeCount`, so the second line remounts the sheet the first one keeps. **Case 1**: save Alpha, close the sheet while it waits, open Beta, type « Beta typed », Alpha is accepted. The name field reads « Beta » again. **Case 2**: the same with two new bars. Both forms are the one `BLANK_BAR_FORM`, so the second sheet closes. Both measured. Members keep the typed text in case 1 (measured). Spec 12 names a task only and the text was lost before this commit too, but these are the lines written to keep it, and typed text is lost | FAIL (blocking) |
| A05 | 11 | A refused detach of a setlist shows its message beside a later one | apps/pragma/site/src/components/organisms/SessionSetlistPreviews.tsx:32-35 | `unlinkSetlist.mutateAsync({ setlistId, sessionId }).catch(() => setHasDetachFailed(true));` | PASS |
| A06 | 11 | "a refusal shows its message in words, alone": a kanban move and the deletion of a member | BarsPage.tsx:185 and MembersPage.tsx:124 | `updateBar.mutateAsync({ id: draggedId, status }).catch(reportError);` A refused drop shows « The change could not be saved. Try again. » (measured by a probe) | PASS |
| A07 | 11 | The mastery grid says a refusal in words | MasteryMatrix.tsx:99 and :106, MembersPage.tsx `onError={reportRefusedSave}` | `save.mutateAsync({ memberId, instrumentId, score }).catch(onError);`, and `reportRefusedSave` sets `t('gear.writeFailed')` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nP` on the changed code files | 1 hit, a test title | PASS |
| B03 | Standards checklist, every `reviewer` bullet | the 7 changed sources read in full | no finding on a bullet | PASS |

## C. Tests pass

`<reviewed-sha>` is 0ce7ac019735f046ea689416d9e24d904386872a.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose` (17 files, 164 tests, with `setlist-breaks.hook`, `task-sheet.hook`, `TaskForm`, `SessionSetlistPreviews`, `BarsPage`, `MembersPage` and `sheet-refused-save`) | 0 | PASS |
| C02 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | mutation, apps/pragma | `scripts/mutate-changed.sh <reviewed-sha> apps/pragma`: score 100, 86 killed, 0 survived | 0 | PASS |
| C04 | typecheck | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |

The other four workspaces have no file in this diff.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 12. A task put aside is kept when the one before it is accepted | `keeps a task put aside while the one saved before it waited` at TaskForm.test.tsx:70, asserted at :87, `expect(readTitle()).toBe(TYPED_TITLE)`. It fails with `kept.discard()` (measured) | PASS |
| D02 | 12. A draft reopened, completed and saved is gone | (none found) `is gone once saved, so New task opens blank` never closes and reopens the sheet before the save. See A01 | FAIL (blocking) |
| D03 | 6. The cancelled read of the breaks starts again | (none found) See A02 and A03 | FAIL (blocking) |
| D04 | 12, for a bar. The text typed since stays when the first save is accepted | (none found) BarsPage.test.tsx:128 has the first save refused, so `showSaved` never runs for it. See A04 | FAIL (blocking) |
| D05 | 11. A refused detach beside a later one | `says a refused detach though the next one is accepted` at SessionSetlistPreviews.test.tsx:32, asserted at :59, `toContain('was not detached')` | PASS |
| D06 | 11. A refused deletion of a member | `says a refused deletion` at MembersPage.test.tsx:123, asserted at :134 | PASS |
| D07 | 11. A refused kanban move | (none found) The 8 tests of `BarsPage.test.tsx` pass with the `catch` removed (measured). The code is right | FAIL (non-blocking) |
| D08 | 11. The words of the mastery grid | (none found) The 26 tests of `MasteryMatrix`, `MembersPage` and `sheet-refused-save` pass with `onError` never called (measured). The code is right | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database? | `git diff --name-only <reviewed-sha>..HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file, and no new module-level state | PASS |

## Blocking findings

- A01 — In Pragma, a task draft reopened, completed and saved comes back as the older text. On an existing task, a second save writes the old title over the new one. New in this commit. D02 is its missing test.
- A02 — In Pragma, a song removed while the breaks of a setlist load for the first time hides its breaks until the next visit. New in this commit. D03 is its missing test.
- A03 — In Pragma, a removal made during the read that follows a refusal can leave the break one song off, with no read to correct it. D03 is its missing test.
- A04 — In Pragma's bars, the text typed in the next bar is lost when the one saved before it is accepted. D04 is its missing test.
- R06 — No test fails when the read of the breaks stops waiting for break writes, so the fix of the round-1 finding A02 is not guarded.

## Non-blocking findings

- D07 — No test covers the message of a refused kanban move.
- D08 — No test covers the words of a refused mastery score.

## Notes

- Every round-1 blocking case is fixed in the code. R06 is about its test. This was round 2 of two, so the next run starts a new revision from this `Reviewed:` line.
- A02 and A03 share one cause: `rewrite` cancels a read and never asks for another. The last three reports each found a defect in how the breaks follow the songs.
- Spec 12 names a task only. Should it also name a bar and a member, whose forms this commit now tries to keep open?
- Question left from round 1: an inspiration saved, its form closed while the request waits, then refused, has its message inside the closed form. Behaviour 11 now says "alone" too. The fix does not touch that file, so it was not run.

## Verdict: FAIL
