# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: c83c633b9308448eb16ff09438184d8328ca1968
- Run at: 2026-12-24T11:41:49Z
- Round: 1
- Reviewed: b5dc7c461629308d8cb809a97bbf5208bcad54de
- Touched workspaces: @borso-app/pragma

The previous report ([1120](./technical-validation-2026-12-24-1120.md)) was a round 2, so this is round 1 on the revision made since its `Reviewed:` line, two commits. The rows this diff does not touch stand in the earlier reports ([1005](./technical-validation-2026-12-24-1005.md), [1024](./technical-validation-2026-12-24-1024.md), [1050](./technical-validation-2026-12-24-1050.md), [1120](./technical-validation-2026-12-24-1120.md)) and are left out. 0 use cases of this diff routed to /visual-validation; out of scope for this report.

Seven probe tests ran on the real hooks and pages, then were deleted. One fails, row A07. Red checks changed one part of the fix at a time and restored it.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 12 | A task draft completed and saved does not come back (1120's A01) | apps/pragma/site/src/lib/sheet-draft.store.ts:48, called at TaskForm.tsx:70-72 | `const isRetyped = kept !== keptAtSave && JSON.stringify(kept) !== JSON.stringify(saved);` | PASS |
| A02 | 6, 8 | A song removed while the breaks load for the first time does not hide them (1120's A02) | apps/pragma/site/src/lib/queries/setlist-breaks.queries.ts:119-125 | `if (isReadInterrupted) { void queryClient.cancelQueries({ queryKey: key }); queueMicrotask(() => { refetchOnceWritesSettle(…) }) }` | PASS |
| A03 | 2, 6 | A refused removal, then two accepted ones, the last during the new read, ends where the server is (1120's A03) | the same lines | The case of the report now ends at `songsBefore: 2`, after a third `GET` (measured) | PASS |
| A04 | 6 | An interrupted read never takes the waiting removal off the screen | setlist-breaks.queries.ts:121 | With the `DELETE` held and the old read answered, the break stays at 1. Once refused it is back at 2 (measured) | PASS |
| A05 | 12 | A bar being typed stays as typed when the one saved before it is accepted (1120's A04) | apps/pragma/site/src/routes/bars/BarsPage.tsx:146, :150 | `setFormInitial({ ...initial });` and `setFormInitial((current) => (current === formInitial ? null : current));`. Holds for two edits (measured) and two new bars (D04) | PASS |
| A06 | 12 | A member being typed stays as typed | apps/pragma/site/src/routes/members/MembersPage.tsx:108 | `setOpenForm((current) => (current === openForm ? null : current));`. Holds for two edits (measured) | PASS |
| A07 | 8 | A single write goes on as before: a member who left the page of a setlist being deleted stays where they went | apps/pragma/site/src/components/organisms/SetlistHeaderActions.tsx:62 | `deleteSetlist.mutateAsync({ setlistId }).then(onDeleted, () => undefined);` with `onDeleted={() => navigateTo('/setlists')}` at SetlistEditorPage.tsx:157. The `then` runs even once the page is gone. **Case**: on `/setlists/:id`, delete the setlist and confirm, go to `/tasks` before the `DELETE` answers, the server accepts. The path becomes `/setlists`, where it should stay `/tasks` (measured), so a task sheet opened there closes (inferred). With the line this commit replaced, `deleteSetlist.mutate({ setlistId }, { onSuccess: onDeleted })`, the path stays `/tasks`, and the refusal message and the exit after an accepted deletion still work (measured). The commit brings the defect | FAIL (blocking) |
| A08 | 11 | A refused deletion of a setlist says so in words | apps/pragma/site/src/lib/queries/setlists.queries.ts:224-226, shown at SetlistHeaderActions.tsx:144 | `onSuccess: (_deleted, variables) => { queryClient.removeQueries({ queryKey: setlistKeys.detail(variables.setlistId) }); }`. The page stays and its alert shows (measured). It fails when the removal goes back to `onMutate` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nP` on the 11 changed code files | no hit | PASS |
| B03 | Standards checklist, every `reviewer` bullet | the 6 changed sources read in full | no finding on a bullet | PASS |

## C. Tests pass

`<base>` is c83c633b9308448eb16ff09438184d8328ca1968.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` (34 files, 350 tests, with `setlist-breaks.hook`, `TaskForm`, `setlists.queries`, `BarsPage` and `SessionGearPage`) | 0 | PASS |
| C02 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | mutation, apps/pragma | `scripts/mutate-changed.sh <base> apps/pragma`: score 100, 25 killed, 0 survived, on `setlist-breaks.hook.ts` | 0 | PASS |
| C04 | typecheck | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C05 | `*.utils.ts` siblings | `find` over apps/pragma: each has its `.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 12. A draft reopened, completed and saved is gone | `is gone once saved, though it was put aside before and completed since` at TaskForm.test.tsx:173, asserted at :185, `expect(readTitle()).toBe('')`. It fails without `kept !== keptAtSave` (measured) | PASS |
| D02 | 6. The read waits until no write of the kind is pending (1120's R06) | `reads the breaks again only once a break sent after a refused removal is stored` at setlist-breaks.hook.test.tsx:229, asserted at :259, `expect(listMethods()).toEqual(['DELETE', 'POST'])`. It fails without the three `mutationKey` lines (measured) | PASS |
| D03 | 6. An interrupted read starts again, breaks loaded or not | `reads breaks %s again when a removal interrupts their read` at setlist-breaks.hook.test.tsx:270, asserted at :289, `toEqual([afterRemoval])`. Both cases fail without the new read (measured) | PASS |
| D04 | 12. A bar being typed stays as typed | `keeps the name typed in the next bar when the one saved before it is accepted` at BarsPage.test.tsx:157, asserted at :178, `toHaveProperty('value', 'Next')`. It fails with either half of the fix taken out (measured) | PASS |
| D05 | 11. A refused deletion keeps the setlist its page shows | `keeps the setlist its page shows when the deletion is refused` at setlists.queries.test.tsx:83, asserted at :98, `toEqual(kept)`. It fails when the removal goes back to `onMutate` (measured) | PASS |
| D06 | 8. A member who left the page stays where they went | (none found) See A07 | FAIL (blocking) |
| D07 | 6. The old answer of an interrupted read never takes a waiting removal off the screen | (none found) The 10 tests of `setlist-breaks.hook.test.tsx` pass with the `cancelQueries` line removed (measured), and the break then goes back from 1 to 2 while the `DELETE` waits. This commit took out the assertion on that call. The code is right | FAIL (non-blocking) |
| D08 | 12. A member being typed stays as typed | (none found) The 43 tests of `routes/members` and `sheet-refused-save` pass with `closeSavedForm` closing any form (measured). MembersPage.test.tsx:99 has the first save refused. The code is right | FAIL (non-blocking) |
| D09 | 11. The words of a refused deletion of a setlist | (none found) The setlist page tests, `sheet-refused-save` and `setlists.queries` pass with the alert removed (measured). D05 covers the cache alone. The code is right | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database? | `git diff --name-status <base> HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file, and no new module-level state | PASS |

## Blocking findings

- A07 — In Pragma, a member who deletes a setlist and goes to another page is pulled to the setlists list when the server accepts. New in this commit. D06 is its missing test.

## Non-blocking findings

- D07 — No test fails when a removal stops cancelling the read of the breaks.
- D08 — No test covers a member typed while the one saved before it is accepted.
- D09 — No test covers the words of a refused deletion of a setlist.

## Notes

- Every blocking case of the 1120 report is fixed in the code, and its missing tests exist.
- The commit message leaves out 1120's D07 and D08 because the review "read as right" their code. That holds: both rows say "The code is right".
- 1120 typed one missing test on right code as blocking (R06) and two as non-blocking (D07, D08). This report types all of them non-blocking, since nothing breaks for a member if they ship.

## Verdict: FAIL
