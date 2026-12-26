# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: d23eb54a1c7883aded4c5fbb7e123ef1d4f812ce
- Run at: 2026-12-24T14:24:00Z
- Round: 1
- Reviewed: e835b6d9b79aba66c8ed2717b888b9a369608d4d
- Touched workspaces: @borso-app/pragma

The previous report ([1325](./technical-validation-2026-12-24-1325.md)) was a round 2, so this is round 1 on the revision made since: one code commit, `f977f1aaf`, and one of documents, no merge. The spec rows this diff does not touch stand in the earlier reports and are left out. The three blocking findings of 1325 (A01, D07, D08) are covered by A01, D01, D03 and D04 below.

1 use case routed to /visual-validation; out of scope for this report. It is the motion of a dropped row, in behaviour 18.

Probes were run and deleted, and the sources put back. `git status --short` was empty before this report was written.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | `Undo` puts the song and every break back where they stood, on the screen and on the server | apps/pragma/site/src/components/organisms/setlist-removal.hook.ts:74 | `recordStoredId(removedEarlier.current, entry.id, stored.id);` adds the stored id wherever the placeholder stood. Measured with a probe on the stubbed server, with several breaks, random delays, and removals and `Undo` interleaved: 400 sequences with 290 `Undo` and no refusal, 400 with 281 `Undo` and 30 % of removals refused. All 800 end in the expected order, on the screen and on the server | PASS |
| A02 | 11, 15 | A restored song whose place is refused says so, and the screen shows what the server holds | setlist-removal.hook.ts:75-81 | `if (isPlaced) return; onFailure('setlist.failure.reorder'); refetchOnceWritesSettle(` on `setlistKeys.entriesOf(setlistId)`. The breaks are read again by `onSettled` at apps/pragma/site/src/lib/queries/setlist-entries.queries.ts:277 | PASS |
| A03 | 18 | A row dropped on the order of a setlist stays where it was dropped | apps/pragma/site/src/components/organisms/SetlistOrderList.tsx:92-96 | `const { shownIds: rowIds, drop } = useDroppedOrder(` and `const rows = arrangeByIds(givenRows, rowIds);`. A probe dropped the first of three rows by keyboard while the given rows never changed: the list reads `N2 N1 N3` | PASS |
| A04 | 18 | The same in the list of instruments | apps/pragma/site/src/components/organisms/InstrumentsList.tsx:101 and :115 | `const { shownIds, drop } = useDroppedOrder(` and `{arrangeByIds(rows, shownIds).map((row) => (`. The same probe gives `N2 N1 N3`, and `onReorder` is called once with it | PASS |
| A05 | 2, 18 | A refused drop returns to the order before it | apps/pragma/site/src/components/molecules/dropped-order.hook.ts:22-23 | `const isDropAnswered = dropped !== null && shownIds === givenIds;` then `if (isDropAnswered) setDropped(null);`. The drop is forgotten once the cache takes it, so the undo of the cache shows | PASS |
| A06 | Commit `f977f1aaf` | `arrayMove` replaces two copies of itself, with no change on the vote | apps/pragma/site/src/components/organisms/VoteClosePanel.tsx:95 and :115 | `projectOrder(` returns the same order for a missing id or no target, as `reorderByDrop` did. `arrayMove(keptSongIds, position, position - 1)` cannot get -1, because the button has `disabled={props.isFirst}` (VoteProposalRow.tsx:52) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed code files | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed code files | only `as const`, and prose | PASS |
| B03 | Standard 02, *What counts as pure*: "It writes nothing outside its return value, which rules out mutating an argument" (not a `reviewer` bullet, no lint rule reads it) | read | `if (precedingIds.includes(placeholderId)) precedingIds.push(storedId);` at apps/pragma/site/src/components/organisms/setlist-breaks.core.ts:100. `recordStoredId` returns `void` and its only effect is on its argument. `RemovedItem.precedingIds` lost its `readonly` for it; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B04 | Standards checklist: "checks that a file name says what the file holds" | read in full | `export function selectShownOrder(` at apps/pragma/site/src/components/molecules/energy-curve.utils.ts:62, with `isSameOrder` and `DroppedOrder`. The file is named after the energy curve and marked `@Feature setlists`, and the lists of instruments and of the vote now import their drop order from it; Introduced: this branch; Fix size: one file, plus its imports | FAIL (non-blocking) |
| B05 | Standards checklist, every other `reviewer` bullet | the changed source files read in full | no finding | PASS |

## C. Tests pass

`<base>` is d23eb54a1c7883aded4c5fbb7e123ef1d4f812ce.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`: 43 files, 420 tests, with `dropped-order.hook.test.tsx`, `drag-sensors.hook.test.tsx` and `setlist-removal.hook.test.tsx`. Coverage 100 % | 0 | PASS |
| C02 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | typecheck | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | `*.utils.ts` siblings | `find` over apps/pragma: each has its `.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

"Fails without" means the line was deleted or replaced and the test run again.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 15. `Undo` of a removal made while an earlier `Undo` is being stored | "puts two songs back in order when the second is removed while the first returns" at apps/pragma/site/src/components/organisms/setlist-removal.hook.test.tsx:185. Assertion: `expect(server.items).toEqual(['new-a', 'new-b', 'c'])` at :198. Fails without `recordStoredId` | PASS |
| D02 | 11, 15. A refused place says so, and the screen matches the server | "says it when the return of a song %s" at setlist-removal.hook.test.tsx:291. Assertions: `toHaveBeenCalledExactlyOnceWith(failure)` at :298 and `expect(result.current.shown).toEqual(order)` at :301. Fails without the new read | PASS |
| D03 | 2. A refused order takes back the songs and the breaks | "moves the breaks with the songs, and takes both back when the order is refused" in apps/pragma/site/src/lib/queries/setlist-entries.queries.test.tsx. Assertions: `toEqual([['b', 'a'], 2])`, then `expect(readSongsBefore()).toBe(1)`. Fails without `recountSongsBefore` | PASS |
| D04 | 11. A refused order shows its message | "writes the new order as soon as a row is dropped, and says a refusal" at apps/pragma/site/src/routes/setlists/SetlistOrderPage.test.tsx:172. Assertion: `'The new order was not saved. Check the connection and try again.'`. Fails without `setHasReorderFailed(true)` | PASS |
| D05 | 18. The dropped order is given at once, and a refusal shows the old one | "shows a drop at once, then follows the given order, a refusal included" at apps/pragma/site/src/components/molecules/dropped-order.hook.test.tsx:32. Assertions: `expect(result.current.shownIds).toEqual(['c', 'a', 'b'])`, then `toEqual(['a', 'b', 'c'])` | PASS |
| D06 | 18. "with no jump" | motion, on both lists | routed to /visual-validation |
| D07 | 18. Each list draws the order the hook gives, and a drop in the list of instruments is stored | (none found). Three changes were tried one at a time, and the 376 core test files, 3667 tests, pass each time: `SetlistOrderList` drawing the given rows, `InstrumentsList` drawing the given rows, and `InstrumentsList` without `onDragEnd={drop}`. The code is right today, measured in A03 and A04, so nothing breaks if it ships. The hook itself is tested in D05 | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database or keep state in a process? | `git diff --name-only <base>..HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file. The grep for a module-level `let`, `Map` or `Set` in the changed hooks prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- B03 — `recordStoredId` changes its argument in a `.core.ts` file, which standard 02 rules out.
- B04 — `energy-curve.utils.ts` now holds the drop order of three lists, which its name does not say.
- D07 — No test fails if a list stops drawing the dropped order, or if a drop in the list of instruments stores nothing.

## Notes

- The probe of A01 left out a song removed again while its own `Undo` is being stored, which the spec puts out of scope, and a refused `POST` or `PUT`. D02 covers those two alone, not mixed with other removals.
- D07 is typed non-blocking because the code was run and is right. Report 1325 typed a like row (D08) blocking.
- The setlist order list keeps sensors of its own, with a 4 px distance. The commit's "three drag lists" are the instruments, the vote and the sketch.

## Verdict: PASS
