# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: 68a44910da169798e7a45a9dfaefcb92dc34101c
- Run at: 2026-12-24T13:31:32Z
- Round: 2
- Reviewed: d23eb54a1c7883aded4c5fbb7e123ef1d4f812ce
- Touched workspaces: @borso-app/pragma

The previous report ([1255](./technical-validation-2026-12-24-1255.md)) was a round 1 that failed, so this round reads only `9001481a892e7654981c2064a2eb95719f4b0f3b..HEAD`: one code commit and one of documents, no merge. The rows this diff does not touch stand in the earlier reports and are left out. No commit message dismisses a finding of round 1. 0 use cases routed to /visual-validation; out of scope for this report.

Behaviour 15 was also run by probe tests, on the stubbed setlist server of `setlist-removal.hook.test.tsx`. One probe played 288 sequences: four layouts of three songs and one break, two or three removals, each earlier one accepted or refused, `Undo` pressed before or after the answers. All 288 end in the right order, on the screen and on the server. A second probe found A01. The probes were deleted and the sources put back.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | "`Undo` after a removal puts the song and every break back where they stood" | apps/pragma/site/src/components/organisms/setlist-removal.hook.ts:50 and :67 | `listIdsBefore(itemIds, entry.id, removedEarlier.current)`. The ids name the placeholder of a song still being put back, and that id is replaced by the stored one. Setlist `a b c`: remove a, `Undo`, remove b while the `POST` of a waits, let everything settle, `Undo` → screen and server hold `b a c`, where the spec wants `a b c`. No request is refused. When a's `Undo` settles before b is removed, the order is right. The same probe gives the same wrong order on 9001481a8, so the fix did not introduce it | FAIL (blocking) |
| A02 | 2, 15 | A new order moves the songs and the breaks in one write, and one undo takes both back | apps/pragma/site/src/lib/queries/setlist-entries.queries.ts, `writeEntries` and `useReorderSetlist` | `(breaks) => recountSongsBefore(breaks, variables.entryIds)`, and in `writeEntries` `undoEntries(); undoBreaks?.();` inside one `notifyManager.batch` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, a neighbour's removal refused | `d23eb54a1` setlist-removal.hook.ts:50: `const precedingIds = listIdsBefore(itemIds, entryId, removedEarlier.current);` counts the songs already off the screen. Both failing cases of 1255 are now test cases, and the 288 sequences pass | PASS |
| R02 | A03, the `position` of a restored song | `d23eb54a1` apps/pragma/site/src/lib/queries/setlists.utils.ts, `settleRestoredEntry`: `{ ...stored, position: entry.position }`. The probe reads `[new-a, 0], [b, 1], [c, 2]` in the cache, where 9001481a8 gives `new-a` position 2 | PASS |
| R03 | A04, a refused place with no message | `d23eb54a1` setlist-removal.hook.ts, `undo`: `if (!isPlaced) onFailure('setlist.failure.reorder');`, shown by the `role="alert"` of SetlistEditor.tsx through `t(displayFailureKey)`: "The new order was not saved. Check the connection and try again." | PASS |
| R04 | C03, mutation at 0.00 for `setlist-removal.hook.ts` | `d23eb54a1` adds `setlist-removal.hook.test.tsx`. `scripts/mutate-changed.sh 9001481a892e7654981c2064a2eb95719f4b0f3b` exits 0: 267 mutants, all killed, 33 of them in the hook | PASS |
| R05 | D03, no test of `Undo` after another refusal | `d23eb54a1` "puts a song back where it stood when the removal of %s is refused" at setlist-removal.hook.test.tsx:225, four cases, with `expect(server.items).toEqual(order)` at :241 and `expect(result.current.shown).toEqual(order)` at :242 | PASS |
| R06 | B03, the blueprint text of `useTimedOffer` | `d23eb54a1` timed-offer.hook.ts:13: "clears it before each start", which is what `present` does | PASS |
| R07 | B04, `isPlacedOnServer` sends a write | `d23eb54a1` renames it `didPlaceOnServer` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 12 changed code files | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nE` on the changed code files | only `as const` | PASS |
| B03 | Standards checklist: "checks that a test name states the behaviour and the condition" | setlist-removal.hook.test.tsx read in full | `it('puts the song and the break back at once, and stores that order'` at apps/pragma/site/src/components/organisms/setlist-removal.hook.test.tsx:110. The test holds the `POST` for ever and never reads `server.items`, so it checks no storage. Other tests do; Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | The blueprint a file claims to copy | `scripts/blueprint.sh show hook-stateless-callback` | "with no `useState`, ref or effect", and the hook marked with it now holds `const removedEarlier = useRef<readonly RemovedItem[]>([]);` in apps/pragma/site/src/components/organisms/setlist-removal.hook.ts; Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist, every other `reviewer` bullet | the seven changed source files read in full | no finding on a bullet | PASS |

## C. Tests pass

`<reviewed-sha>` is 9001481a892e7654981c2064a2eb95719f4b0f3b.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose`, 40 files, 445 tests, with `setlist-removal.hook.test.tsx` and `setlists.utils.test.ts` | 0 | PASS |
| C02 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | typecheck | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | `*.utils.ts` siblings | `find` over apps/pragma: each has its `.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 15. The song and the break are back on the screen at once | setlist-removal.hook.test.tsx:110, with the `POST` held: `expect(result.current.shown).toEqual(['a', 'b', 'break', 'c'])` | PASS |
| D02 | 15. A song and its break are never drawn apart | "never draws a song and its break one without the other" at :129. Assertion: `expect(new Set(drawn)).toEqual(new Set(allowed))` at :144 | PASS |
| D03 | 2, 15. A refused removal puts its break back while a later removal waits | "puts a break back with a refused song while a later removal waits" at :147. Assertion: `toEqual(['a', 'b', 'break', 'd'])` at :157 | PASS |
| D04 | 15. "whichever other removal was refused meanwhile", with two refusals | "puts three songs back where they stood when two removals are refused" at :160. Assertion: `expect(server.items).toEqual(['a', 'break', 'b', 'new-c', 'd'])` at :179 | PASS |
| D05 | 15, 16. `Undo` before the refusal adds no second song, and the offer leaves with the refusal | "withdraws the offer of a refused removal, and stores nothing when it was undone first" at :247. Assertion: `expect(server.items).toEqual(['a', 'b'])` at :266 | PASS |
| D06 | 11. A refused `Undo`, or a refused place, says so | "says it when the return of a song %s" at :272. Assertion: `toHaveBeenCalledExactlyOnceWith(failure)` at :279 | PASS |
| D07 | 15. `Undo` of a removal made while an earlier `Undo` was being stored | (none found). See A01 | FAIL (blocking) |
| D08 | 2, 11. A new order moves the breaks with the songs, and its refusal shows its message | (none found). With the `recountSongsBefore` argument of `useReorderSetlist` deleted and `setHasReorderFailed(true)` replaced by `undefined` in SetlistOrderPage.tsx, the 72 test files of the setlist routes, the queries and the setlist organisms still pass, 653 tests. `SetlistOrderPage.test.tsx` mocks both query modules and refuses no reorder. The code itself reads right, see A02. This diff rewrote both lines | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database or keep state in a process? | `git diff --stat <reviewed-sha>..HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file, and the site files add no module-level `let`, `Map` or `Set` | PASS |

## Blocking findings

- A01 — A song removed while the `Undo` of the one before it is being stored comes back on the wrong side of it, on the screen and on the server.
- D07 — No test covers A01's sequence.
- D08 — No test fails if a new order stops moving the breaks, or if its refusal stops showing a message.

## Non-blocking findings

- B03 — A test title says the order is stored, and the test does not check it.
- B04 — `useSetlistRemoval` is marked with the stateless blueprint and now holds a ref.

## Notes

- All seven findings of 1255 are fixed.
- A01 needs the second removal within the time of the first `Undo`'s requests: one `POST`, two reads and one `PUT`, after any write already waiting. How long that is in production was not measured.
- The 288 sequences did not cover several breaks, a break added or removed meanwhile, or two `Undo` in one sequence. A01 came from the last of these.
- Question: when a song is added while an `Undo` waits and the place of that `Undo` is then refused, does the screen show the restored song after the added one while the server holds it before? `settleRestoredEntry` puts it last. Read in the code, not run.

## Verdict: FAIL
