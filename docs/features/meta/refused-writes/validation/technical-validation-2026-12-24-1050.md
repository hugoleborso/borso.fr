# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: 14aca20d4411fb9f36ca442b69fe8e4c3d80a5c5
- Run at: 2026-12-24T10:57:59Z
- Round: 1
- Reviewed: 0ce7ac019735f046ea689416d9e24d904386872a
- Touched workspaces: @borso-app/pragma, @borso-app/talos, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso/shared, and the root (`scripts/hooks`)

The last report closed its revision on round 2, so this is round 1 of the revision made since: one commit, `14aca20d4..0ce7ac019`. Behaviours this commit does not touch stand in the earlier reports ([1005](./technical-validation-2026-12-24-1005.md), [1024](./technical-validation-2026-12-24-1024.md)) and have no row here.

2 use cases routed to /visual-validation (behaviour 9's look, scroll and hook, and behaviour 14); out of scope for this report.

Nine probe tests were run on the real hooks and pages, then deleted. Four failed, and rows A02, A03 and A05 quote them. Three red checks removed one line each and restored it.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 2, 3 (report 1024, A01) | A refused removal or new order puts the breaks of a setlist back, beside a later one | apps/pragma/site/src/lib/queries/setlist-breaks.queries.ts:119-123 | `undo(); refetchOnceWritesSettle(queryClient, setlistKeys.entryMutation(), key); onFailure();`, called from `.mutateAsync(…).catch(failRemoval)`, which TanStack Query does not drop. Two reorders both refused end on the first place and call both failure handlers (measured by a probe) | PASS |
| A02 | 6 | "the read waits until no write of the same kind is pending, so it never takes a waiting change off the screen": a break added after the refused removal | apps/pragma/site/src/lib/queries/setlist-breaks.queries.ts:121, with the three break mutations at :47, :64 and :80 | The read waits for `setlistKeys.entryMutation()`. The break mutations share the scope `setlist-entry-writes` but declare no `mutationKey`, so the read does not wait for them. **Case**: a break after song 3. Remove `a`, then add a break while that request is pending. `a` is refused, the read and the break's `POST` leave together. The `POST` answers first and the new break shows. The read, taken before the `POST` was stored, answers next. The breaks end as `[["p",3]]`, and the accepted break is gone until the next read (measured). The read is new in this commit | FAIL (blocking) |
| A03 | 2, 6 | Same claim: a removal made while the breaks are read again | apps/pragma/site/src/lib/queries/setlist-breaks.queries.ts:116 | `const undo = writeOptimistically<BreaksCache>(…)` runs with no `cancelQueries` on the breaks. `writeEntries` cancels the entries only. **Case**: a break after song 3. Remove `a`, refused, and the read starts. Remove `b` before it answers. The break moves to 2, the read answers with 3, and `b` is accepted. The break ends at `songsBefore: 3` where it should be 2, and nothing reads again (measured) | FAIL (blocking) |
| A04 | 5 (report 1024, A02) | A Talos counter ends right when a draft reopened then deleted has its reopening refused | apps/talos/site/src/lib/queries/today.queries.ts:28-31, drafts.queries.ts:80 and :126, proposals.queries.ts:71 and :114 | `undo(); refetchOnceWritesSettle(queryClient, todayKeys.all, overviewKey);`. The four mutations that move a count carry `mutationKey: todayKeys.all`, and `shiftTodayCount` cancels the running read before it writes | PASS |
| A05 | 11 | "In Pragma's […] bars and members, a refusal shows its message even when another change was sent after it" | apps/pragma/site/src/routes/bars/BarsPage.tsx:160-161, :185 and apps/pragma/site/src/routes/members/MembersPage.tsx:116-117 | `update: (input) => updateBar.mutate(input, mutationOptions)` and `update: (input) => updateMember.mutate(input, mutationOptions)`, with `onError` inside `mutationOptions`. Only the deletion of a bar and the instruments of a member were changed. **Case**, on each page: open Alpha, save a new name, close the sheet while the request waits, open Beta, save it. Alpha is refused, Beta accepted. No `role="alert"` is on the page. With Alpha's save alone, the message shows (all four measured). Dragging a card of the kanban after the save goes through the same `updateBar.mutate` (read, not run). It is the shape the new paragraph of standard 06 forbids | FAIL (blocking) |
| A06 | 11 | Same claim for tasks, setlists, mastery and the deletion of an inspiration | task-sheet.hook.ts:58-71, :83, :113; SetlistEditor.tsx `saveSongLineup`, `updateSetlistEntry`, `removeSetlistEntry`, `undoRemoval`; SetlistOrderPage.tsx:149; setlist-breaks.hook.ts:57-67; MasteryMatrix.tsx:100 and :109; InspirationsPage.tsx:79 | `save.mutateAsync({ memberId, instrumentId, score }).catch((error: unknown) => {` and the same shape in each | PASS |
| A07 | 12 | A task being typed stays open when the one saved before it is accepted | apps/pragma/site/src/components/organisms/task-sheet.hook.ts:72 | `setOpenSheet((current) => (current === openSheet ? null : current));` | PASS |
| A08 | 13 | A page reloaded while a write waited reads the server again | apps/pragma/site/src/lib/query-client.setup.ts:41, persisted-query.core.ts:33-39 | `serialize: (cache) => serializeCache(cache, queryClient.isMutating())` and `isInvalidated: query.state.isInvalidated \|\| pendingWriteCount > 0`. A cache saved with a write pending is restored with `isInvalidated: true` (measured by a probe) | PASS |
| A09 | 9 | `Fil` has each day's band above its successes | apps/mois-des-darons/site/src/components/organisms/FeedBoard.tsx:83-107 | One `<li>` per day holds the `<h2>` band, then a `<ul className="lg:contents">` of its successes. See the question in Notes | PASS |
| A10 | 8, report 1024 B03 | The current edition of Last Loop Lepin is right after three writes, two of them refused | apps/last-loop-lepin/site/src/lib/queries/editions.ts:46-48 | `cached === undefined ? cached : deriveTheCurrentEdition(queryClient, cached)` runs after both undos. The case of B03 now ends on `b` (measured) | PASS |
| A11 | Goal | A value read that equals the refused prediction is kept (the question of report 1024) | packages/shared/query-cache/optimistic-write.queries.ts:47-52 | `if (history === undefined \|\| history.updateCount === query.state.dataUpdateCount) return;` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nP` on the 29 changed code files | 6 hits, all prose in comments, a message and a test title | PASS |
| B03 | Standards checklist, every `reviewer` bullet | changed sources read in full | no finding on a bullet | PASS |

## C. Tests pass

`<base>` is 14aca20d4411fb9f36ca442b69fe8e4c3d80a5c5.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` (80 files, 652 tests, 1 failed) | 1 | FAIL (blocking) |
| C02 | @borso-app/talos | same command (18 files, 175 tests, with `drafts.queries`) | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | same command (8 files, 121 tests, with `editions`) | 0 | PASS |
| C04 | @borso-app/mois-des-darons | same command (2 files, 14 tests, with `FeedBoard`) | 0 | PASS |
| C05 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --coverage --reporter=verbose` (1 file, 12 tests, `optimistic-write.queries`) | 0 | PASS |
| C06 | root | `pnpm exec vitest run scripts/hooks/checks/screen-fits.core.test.ts` (10 tests) | 0 | PASS |
| C07 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C08 | mutation, apps/pragma | `scripts/mutate-changed.sh <base> apps/pragma`: score 87.61 under a threshold of 100, 10 mutants survived and 4 had no coverage | 1 | FAIL (blocking) |
| C09 | mutation, the other four | same script: no gated file changed, nothing ran | 0 | PASS |
| C10 | typecheck | `run typecheck` in the four apps and `packages/shared` | 0 | PASS |

C01 fails at `apps/pragma/site/src/sheet-refused-save.test.tsx:304`, `says so in words inside the sheet of 'a task'`. It fails each time, 4 runs out of 4, 3 of them alone:

```
AssertionError: expected  to have a length of 1 but got +0
```

The test sets `isSubmitRejectionUncaught: true` for a task (:156). `holdRejectedSubmit` (:92) then replaces `MutationObserver.prototype.mutate` so that a refused promise never settles. The sheet now takes its message from that promise's `catch` (task-sheet.hook.ts:71), where it used to read `isError`. The message does show without that replacement, as `task-sheet.hook.test.tsx` proves, so the test and the hook disagree and the member sees no defect.

C08's survivors:

- `setlist-breaks.hook.ts` (score 56): the `?.` and the `[]` at :43, :47 and :49, `listProps` replaced by `{}` at :60, and the three handlers `onAddBreakAfter`, `onRenameBreak` and `onRemoveBreak` at :62-67, each replaced by `() => undefined`, and their arguments by `{}`. No test calls these handlers.
- `task-sheet.hook.ts` (score 95): `useState(false)` at :51, and `setHasWriteFailed(false)` at :82 and :111, each turned to `true`. No test asserts that a page starts with no failure, or that a new deletion or toggle clears the last one.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2, for the breaks: a refused removal beside a later one | `says a removal was refused and puts the break where the server has it, after a later one` at setlist-breaks.hook.test.tsx:138, asserted at :155, `expect(readBreaks(queryClient)?.[0]?.songsBefore).toBe(1)` | PASS |
| D02 | 5. A draft reopened then deleted, the reopening refused | `ends on the count of the server when the status is refused` at drafts.queries.test.tsx:105, asserted at :135, `toEqual({ readyDraftCount: 2 })`. It fails with the refetch line of `today.queries.ts` removed (measured) | PASS |
| D03 | 6. The new read of the breaks never takes a waiting change off the screen | (none found) See A02 and A03 | FAIL (blocking) |
| D04 | 6. The new read of a Talos count waits for the pending writes | (none found) With both `mutationKey: todayKeys.all` lines of `drafts.queries.ts` removed, the 4 tests of `drafts.queries.test.tsx` still pass (measured). The code is right | FAIL (non-blocking) |
| D05 | 11, tasks | `says the first of two creations was refused though the second is accepted` at task-sheet.hook.test.tsx:152, asserted at :165, `expect(result.current.pageFailure).toBe(FAILURE)` | PASS |
| D06 | 11, setlists | the test of D01, asserted at :156, `expect(onFailure).toHaveBeenCalledOnce()` | PASS |
| D07 | 11, bars and members | (none found) No test sends a second save after a refused one on either page. See A05 | FAIL (blocking) |
| D08 | 11, mastery and inspirations | (none found) `MasteryMatrix.test.tsx` passes `onError={() => undefined}` and refuses nothing. `InspirationsPage.test.tsx:120` refuses one deletion alone. The code is right as read | FAIL (non-blocking) |
| D09 | 12 | `keeps the task being typed when the one saved before it is accepted` at task-sheet.hook.test.tsx:139, asserted at :149, `expect(result.current.openSheet).not.toBeNull()` | PASS |
| D10 | 13, the rule | `with %i pending write, saves an entry whose staleness is %s as %s` at persisted-query.core.test.ts:47, asserted at :57 | PASS |
| D11 | 13, the saved cache of the app uses that rule | (none found) With the `serialize` line of `query-client.setup.ts:41` removed, `query-client.setup.test.ts` and `persisted-query.core.test.ts` still pass (measured). The code is right | FAIL (non-blocking) |
| D12 | 9. Each day's band above its successes | `FeedBoard.test.tsx:71-73`, `expect(feed?.children).toHaveLength(2)` for two days | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database? | `git diff --name-only <base>...HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |
| E02 | `const historyOf = new WeakMap<CachedQuery, History>()` (packages/shared/query-cache/optimistic-write.queries.ts:39) | Per-process state | It lives in one browser tab, keyed by that tab's own query object, and holds no rule for the application | PASS |

## Blocking findings

- A02 — In Pragma, a break added right after a refused song removal can leave the screen though the server accepted it. The new read does not wait for break writes. D03 is its missing test.
- A03 — In Pragma, a song removed while the breaks are read again leaves the break one song too late. The write does not cancel that read. D03 is its missing test.
- A05 — In Pragma's bars and members, a refused save shows no message once a second save was sent. D07 is its missing test.
- C01 — `sheet-refused-save.test.tsx` fails for a task on every run, so CI is red.
- C08 — 14 mutants are not killed in `setlist-breaks.hook.ts` and `task-sheet.hook.ts`, so the mutation gate is red.

## Non-blocking findings

- D04 — No test fails when the Talos count stops waiting for pending writes before its new read.
- D08 — No test covers a refusal followed by a second change in mastery or inspirations.
- D11 — No test fails when the app stops saving its cache through `serializeCache`.

## Notes

- Both blocking findings of report 1024 are fixed at their own case (A01, A04), and so is its non-blocking one (A10). A02 and A03 come from the new read that fixed the first.
- Question: behaviour 9 says `Fil` "is one list". It is now a list of days, each holding a list of its successes, and the test went from "one list on the page" to "the first list has two children". Is a list of lists still what the spec means?
- Question: an inspiration saved, its form closed while the request waits, then refused, has its message set inside the closed form (`InspirationForm.tsx`). Behaviour 11 names inspirations. Should that refusal show on the page? Read, not run.
- Question: a bar or a member saved, its sheet closed, then accepted while another one is being typed, runs `setFormInitial(null)` or `closeForm`, which would close the sheet being typed. Behaviour 12 names tasks only. Is it out for the others? Read, not run.
- Question: a kanban move of a bar and the deletion of a member show no message when refused, alone or not. No failure text is wired to them, and this is older than the branch. Does behaviour 11 cover them?
- The change to `screen-fits.core.ts`, which now looks through `display: contents` rows, has no test of its own. Its 10 existing tests pass.

## Verdict: FAIL
