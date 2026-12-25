# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: 63af8196c40d1e15e182e123c43a7629db5ce245
- Run at: 2026-12-25T21:26:43Z
- Round: 1
- Reviewed: cbceabfb22fe86fee259d4bd24add0cabf626b01
- Touched workspaces: @borso-app/pragma

This is round 1 on the revision made since [the report of 20:20](./technical-validation-2026-12-25-2020.md). It reads one commit, `cbceabfb2`, against behaviours 8 and 11, the two the commit writes. The other rows stand in the earlier reports.

1 use case routed to /visual-validation; out of scope for this report. It is behaviour 11, the rows behind the bottom buttons.

Both blocking findings of 20:20 are fixed. One new case of behaviour 8 is wrong, A07.

"The setlist probe" is the whole `SetlistEditorPage` in jsdom, with the real query client and outbox and a stub server that places songs as `placeIdAfter` does. Its songs and breaks have real identifiers, where `setlist-undo.test.tsx` uses words. It ran 160 cases: 4 places of the break, 10 sequences of removals, undos and refusals, and 4 pairs of read and write delays from 0 to 60 ms. Every probe was deleted and every source changed for one was put back.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 8 | One request puts the song back, and names the songs and breaks before it | apps/pragma/site/src/components/organisms/SetlistEditor.tsx:183-184 | `const takeBreaksBack = breakActions.returnSong(entry.id, precedingIds);` `restoreEntry.mutateAsync({ setlistId, entry, precedingIds }).catch(takeBreaksBack);` No `PUT` follows | PASS |
| A02 | 8 | The server places the song after them | apps/pragma/api/src/setlists/setlist-entry.service.ts:95-97, apps/pragma/domain/running-order.core.ts:7-9 | `const place = precedingIds ?? index;` and `others.findLastIndex((id) => precedingIds.includes(id)) + 1` | PASS |
| A03 | 8 | Song and breaks end where they stood, on the screen and on the server, when another removal is refused with a no (A01 and A02 of 20:20) | the same, and apps/pragma/site/src/lib/queries/setlists.utils.ts:211-219 | `placeIdAfter(ids, entry.id, precedingIds)` is one function for the page and the server. The setlist probe ends right on both in 160 cases of 160, with the two failing sequences of 20:20 among them | PASS |
| A04 | 8 | Pressed before the removal is refused, it adds no second song | setlist-entry.service.ts:96 | `const isPlacedAtTheEnd = place === undefined \|\| !appended.hasNewEntry;` A known identifier is answered and not inserted. The 16 cases "own removal refused" of the probe end on the first order | PASS |
| A05 | 8 | A refused removal stops offering its `Undo` | SetlistEditor.tsx:173-176 | `undoBreaks();` `removal.withdraw(removed);` | PASS |
| A06 | commit message | "The rank stays accepted, for undos kept on a phone by an older page" | apps/pragma/api/src/setlists/setlists.schema.ts:111-112, setlist-break.core.ts:63 | `index: z.number().int().min(0).optional(),` and `if (typeof place === 'number') return arrangeSongAt(items, songEntryId, place);` The older page's second request, `PUT /reorder`, is untouched | PASS |
| A07 | 8 | `Undo` puts the song back "on the server, whichever other removal was refused meanwhile" | setlist-breaks.hook.ts:70, apps/pragma/site/src/lib/outbox-rows.core.ts:55 and :83 | `(earlierRow.length > 0 && isWithin(earlierRow, laterBody))` with `earlier.canSendAgain`: the outbox holds a write whose body names a row that has a change set aside. The body now names every song and break before the returned one. **Case:** One, Two, break, Three, and the removal of One was set aside after repeated 500s. Remove Two, tap `Undo`. The `DELETE` of Two leaves and the `POST` never does. Measured in the setlist probe 3 s later: the screen shows One, Two, break, Three, and the server holds One, break, Three. The same with an edit of One set aside. Details in Notes | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 18 changed code files | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed files | `as const` and test titles only | PASS |
| B03 | Standards checklist, every `reviewer` bullet | the 9 changed source files and `INVARIANTS.md`, read in full | no finding on a bullet. The placing rule moved to `domain/` instead of being written twice, and the new invariant is held by the test it names (D02) | PASS |

## C. Tests pass

`<base>` is 63af8196c40d1e15e182e123c43a7629db5ce245. No merge commit sits above it.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`: 60 files, 886 tests, with `running-order.core.test.ts`, `setlist-break.core.test.ts`, `setlist-undo.test.tsx`, `setlist-breaks.hook.test.tsx`, `setlist-entries.queries.test.tsx` and `setlists.utils.test.ts` | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed <base> --reporter=verbose`: 62 files, 698 tests, with `given-ids.controller.test.ts`, `setlists.controller.test.ts` and `setlist-breaks.controller.test.ts` | 0 | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | `*.utils.ts` siblings | every one of the application has its test file | 0 | PASS |

## D. Test coverage of spec

"Fails without" was tried by changing the line and running the related tests again.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8. One request, sent before the removal is answered, puts song and break back on both sides | "puts both back in place in one request, before the removal is answered" at apps/pragma/site/src/routes/setlists/setlist-undo.test.tsx:142: `toEqual([['DELETE'], ['POST']])` at :155, the server at :156, the screen at :157 | PASS |
| D02 | 8. The server places the song after the songs and breaks named, one of them gone | "puts a returned song after the songs and breaks it followed, one of them gone" at apps/pragma/api/src/idempotent-writes/given-ids.controller.test.ts:238: `toStrictEqual([firstId, restoredId, secondId])` at :250, `[{ songsBefore: 1 }]` at :253. Fails without `precedingIds` in the service | PASS |
| D03 | 8. An earlier removal is refused after the tap | "puts song and break back in place when an earlier removal is refused after the tap" at setlist-undo.test.tsx:126: the server at :138, the screen at :139 | PASS |
| D04 | 8. A removal made after the `Undo` is refused | "keeps song and break in place when a removal made after the undo is refused" at setlist-undo.test.tsx:160: the screen at :173, the server at :174 | PASS |
| D05 | 8. Another change is set aside, not answered with a no | (none found), and the code is wrong, A07. The identifiers of `setlist-undo.test.tsx` are words such as `One`, which the outbox does not read as identifiers, so no case of that file can meet the rule | FAIL (blocking) |
| D06 | 5. A refused `Undo` takes song and break back | "takes song and break back when the server refuses the undo" at setlist-undo.test.tsx:177: `toEqual(['One', 'this break', 'Three'])` at :187. Fails without `.catch(takeBreaksBack)`, which closes that part of D06 of 20:20 | PASS |
| D07 | 8. A refused removal stops offering its `Undo` | "stops offering the undo of a removal the server refused" at setlist-undo.test.tsx:207: `toBeNull()` at :216. Fails without the withdrawal | PASS |
| D08 | An older page's rank is still obeyed | "puts an entry at the index it names, in one request, breaks staying in their slots" at given-ids.controller.test.ts:215: `toStrictEqual([restoredId, firstId, secondId])` at :231. Fails without `index` in the service | PASS |
| D09 | 5. A refused removal puts the breaks back | (none found). With `undoBreaks()` at SetlistEditor.tsx:174 replaced by a no-op, the 501 related tests pass, while 11 of the 160 cases of the setlist probe then end wrong. The code is right. This is what is left of D06 of 20:20 | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `appendEntry` → `insertEntryWithin`, `placeEntryWithin` → `writeItemOrderWithin` (setlist-entry.service.ts:86-99) | Check-then-write: the order is computed from rows read earlier in the request | Held by `didClaimSetlistWithin` (setlists.repository.ts:205-215), an `UPDATE` of the setlist's row that opens the transaction, before any row is read. The diff changes only what is computed after it | PASS |
| E02 | the same | Concurrent proof | "keeps positions distinct when an append and a reorder land at the same moment" at setlists.controller.test.ts:244: `toEqual([0, 1, 2])` at :273. It sends no place, so a probe on the local Postgres sent, 15 times, the same undo twice, another placed song and a reorder at once: 4 songs and positions 0 to 4 each time | PASS |
| E03 | per-process state | A module-level variable in the API? | `git diff <base>..HEAD -- apps/pragma/api apps/pragma/domain` adds none | PASS |

## Blocking findings

- A07, D05 — When an earlier change to a song or break standing before the removed one was set aside, `Undo` shows the song back but never sends it, until the member answers that older change.

## Non-blocking findings

- D09 — No test fails if the page stops putting the breaks back after a refused removal.

## Notes

- A07, how it is reached. `judgeServerError` sets a change aside after five answers of 500 over at least ten minutes, so it is rare. It then stays aside until the member presses `Send again` or drops it, and it holds every later `Undo` whose list names that row. How often production holds such a change was not measured.
- A07, what the member sees. The notice speaks of the older change ("A change was not saved."), and the outbox counts one change waiting. The rest of the band does not see the song. Once the older change was dropped in the probe, the `POST` left and the server ended on One, Two, break, Three, so nothing is lost for good.
- A07 comes with this commit. For the same older change, `selectNextChange` answers `next` for a body with `index`, as the page sent before, and `blocked` for one with `precedingIds`. Measured for a removal of One, an edit of One and a rename of the break. Before, only the second request, the order, was held.
- A07 and the words of the spec. The vocabulary tells a change set aside from a refused one, though the code stores both as `state: 'refused'`. Read strictly, "refused" leaves the case out, but the first half of behaviour 8, back "on the server", still fails. The hold is meant for an order that lists a row (`outbox-rows.core.test.ts`, "an order that lists its row"). A place needs none, since the server skips an identifier it does not hold.
- What is the new `onSettled` of `useRestoreSetlistEntry` for (setlist-entries.queries.ts:271-278)? Without its `refetchQueries`, the 501 related tests pass and the 160 cases of the setlist probe end right.
- During a deploy, a new page that meets the older API has its `precedingIds` ignored, so the song would land last. Read from the schema, not tried.

## Verdict: FAIL
