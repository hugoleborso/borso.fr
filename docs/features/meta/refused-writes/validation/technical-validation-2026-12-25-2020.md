# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: 383a7a41bfced0d75f0aa673c8403a5a18ec608d
- Run at: 2026-12-25T20:41:27Z
- Round: 2
- Reviewed: 63af8196c40d1e15e182e123c43a7629db5ce245
- Touched workspaces: @borso/shared, @borso-app/talos, @borso-app/last-loop-lepin, @borso-app/pragma

Round 2 reads only `git diff 759bccbb8be9cbad81e4581701d57c503048267b..HEAD`, two commits. The other rows stand in [the round 1 report](./technical-validation-2026-12-25-1850.md). No commit message dismisses a finding of round 1. The new scope is the `readApiError` rollout in Last Loop Lepin and Talos, walked under A and D.

0 use cases of this diff are newly routed to /visual-validation. The taller fade behind the bottom buttons (`BottomActions.tsx:9`) is a look, so it is that validator's.

"The setlist probe" is `setlist-undo.test.tsx` with other cases: the whole `SetlistEditorPage` in jsdom, the real query client and outbox, and the stub server of that test. The stub orders songs as `arrangeSongAt` and `arrangeReorder` do. "The drafts probe" is the real Talos client and hooks against a stub that keeps the drafts. Both were deleted, and every source changed for a probe was put back.

The three blocking findings of round 1 are fixed. Two cases of behaviour 8 are still wrong, A01 and A02.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 8 | `Undo` puts every break back where it stood, on the screen. The last commit says so too: "keep breaks beside their songs when removals and undos follow fast" | apps/pragma/site/src/components/organisms/setlist-breaks.hook.ts:102-109, apps/pragma/site/src/lib/outbox-reads.setup.ts:59 | `if (hasBreaks \|\| !isStoredInPlace) storeOrder(order);` **Case, with no refusal:** One, Two, break, Three. Remove Two, and tap `Undo` before the removal is answered. The server ends on One, Two, break, Three. The screen ends on One, break, Two, Three and was still so 3 s later. Measured in the setlist probe, details in Notes | FAIL (blocking) |
| A02 | 8 | The same, "whichever other removal was refused meanwhile" | setlist-breaks.hook.ts:103-108 | `const shownIds = listShownIds(); await readAgainWhatIsStale();` **Case:** One, Two, break, Three. Remove Two, tap `Undo`, remove Three before the `POST` of the undo is answered, and Three is refused with 409. The order is computed while Three is off the screen, so the `PUT` sends One, Two, break. The server holds four items and answers 409. Measured: the screen and the server both end on One, break, Two, Three, where they should end on One, Two, break, Three. The same on 759bccbb8. With Three accepted, it is right | FAIL (blocking) |
| A03 | 4 | A counter of Talos ends on the server's count, even when a later change had brought it back to the same number | packages/shared/query-cache/later-changes.setup.ts:45 | `state.dataUpdateCount !== query.state.dataUpdateCount` | PASS |
| A04 | 8, and the last commit | A refused removal stops offering its `Undo`, and leaves the offer of a later removal | apps/pragma/site/src/components/organisms/SetlistEditor.tsx:173-176, timed-offer.hook.ts:34-36 | `removal.withdraw(removed);` and `setOffered((current) => (value === current ? null : current))` | PASS |
| A05 | 5 | No wording changes with the `readApiError` rollout | apps/last-loop-lepin/site/src/lib/api-error.ts:12-17 | `return new ApiError(response.status, await response.json().catch(() => null));` is the expression it replaces. In Talos, four labels gain the status (`registration` becomes `registration 500`). `grep -rnE "\.message\b" apps/talos/site/src` finds no screen that reads an error's message | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, D02: a third change cuts the reading short and the refused one stays off the screen | `74fa552c7` packages/shared/query-cache/later-changes.setup.ts:14-26: `if (isReadAgain) unsubscribe();`. Drafts probe, first refused, second accepted, third deleted during the read: the list ends on the first, as on the server, after two reads. Also right with the third refused. Test "reads again after a third change that cut the reading short" at later-changes.setup.test.ts:143, `toEqual(['first'])` at :165, fails when the listener always leaves | PASS |
| R02 | A08, D07: a refused order leaves the breaks where the server does not hold them | `74fa552c7` setlist-breaks.hook.ts:61: `.catch(takeBreaksBack)`. Test "shows the order the server holds when it refuses the one sent after the undo" at apps/pragma/site/src/routes/setlists/setlist-undo.test.tsx:149, `toEqual(['One', 'this break', 'Two', 'Three'])` at :163, fails without that catch | PASS |
| R03 | A09, D11: a removal refused after the tap on `Undo` leaves the song in the wrong place | `74fa552c7` setlist-breaks.hook.ts:102-109. Test "puts song and break back in place when an earlier removal is refused after the tap" at setlist-undo.test.tsx:133, on the server at :145 and on the screen at :146, fails when `settleOrder` is replaced by `sendOrder`. The setlist probe also ends right when the three changes are made with no network and One is refused on the return | PASS |
| R04 | A04 (non-blocking): a refused removal takes back the move of a later one | `74fa552c7` apps/pragma/site/src/lib/queries/setlist-breaks.queries.ts:195-196: `if (isLastMove)`. Test at setlist-undo.test.tsx:166, `toEqual(['this break', 'Three'])` at :180, fails without it | PASS |
| R05 | E02 (non-blocking): two Talos changes sent in one tick share a snapshot | `74fa552c7` apps/talos/site/src/lib/queries/cache-snapshot.queries.ts:12-16: the snapshot and `write()` have no `await` between them. Drafts probe, first accepted and second refused in one tick: the list ends on second and third, as on the server | PASS |
| R06 | D16 (non-blocking): no test on a drop in the closing of a vote | "closes a vote on the order its songs were dropped in" at apps/pragma/site/src/components/organisms/dropped-row.test.tsx:93, `toEqual(['Drums', 'Bass', 'Voice'])` at :110, fails without `onDragEnd={drop}` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 38 changed code files | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | `as const`, imports and test titles only | PASS |
| B03 | Standards checklist, every `reviewer` bullet | the changes of each source file, and in full `later-changes.setup.ts`, `SetlistEditor.tsx`, `setlist-breaks.hook.ts`, `setlist-breaks.queries.ts`, `setlist-entries.queries.ts`, `timed-offer.hook.ts` and `cache-snapshot.queries.ts` | no finding on a bullet | PASS |

## C. Tests pass

`<sha>` is 759bccbb8be9cbad81e4581701d57c503048267b.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <sha> --reporter=verbose`: 1 file, 6 tests, `later-changes.setup.test.ts` | 0 | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed <sha> --coverage --reporter=verbose`: 17 files, 171 tests, with `drafts.queries.test.tsx` | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | same command: 19 files, 289 tests, with `punches.test.ts` and `AccountPage.test.tsx` | 0 | PASS |
| C04 | @borso-app/pragma | same command: 68 files, 817 tests, with `setlist-undo.test.tsx`, `setlist-breaks.hook.test.tsx`, `setlist-breaks.core.test.ts`, `dropped-row.test.tsx` and `timed-offer.hook.test.tsx` | 0 | PASS |
| C05 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C06 | typecheck | `pnpm --filter <pkg> run typecheck` for the four workspaces | 0 | PASS |
| C07 | `*.utils.ts` siblings | the one changed, `setlists.utils.ts`, has its `setlists.utils.test.ts`, run in C04. No `.utils.ts` was added | 0 | PASS |

## D. Test coverage of spec

"Fails without" was tried by changing the line and running the related tests again.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8. `Undo` tapped before the removal is answered, the break on the screen | (none found). The page tests check the screen only after a refusal. The code is wrong, A01 | FAIL (blocking) |
| D02 | 8. A removal made after `Undo`, then refused | (none found), and the code is wrong, A02 | FAIL (blocking) |
| D03 | 4. A counter brought back to the same number is read again | "reads again a value the later change had brought back to what it was" at packages/shared/query-cache/later-changes.setup.test.ts:124: `isInvalidated).toBe(true)` at :140. Fails without the comparison of A03 | PASS |
| D04 | A reading of the breaks started before an `Undo` does not land over it | "keeps the break after its returned song when an older reading answers late" in setlist-breaks.hook.test.tsx: `songsBefore).toBe(2)`. Fails without `cancelQueries` at setlist-breaks.queries.ts:189 | PASS |
| D05 | A refused removal stops offering its `Undo` | "stops offering the undo of a removal the server refused" at setlist-undo.test.tsx:183: `toBeNull()` at :192. Fails without the withdrawal. "keeps the offer shown when an older one is withdrawn" in timed-offer.hook.test.tsx: `toBe('second')` | PASS |
| D06 | 5, 8. The page puts the breaks back after a refused removal and a refused `Undo`, and sends the order of an `Undo` kept without network | (none found). `undoBreaks()`, `onRefused: takeBreaksBack` and `onKept: sendOrder` were each replaced by a no-op in `SetlistEditor.tsx`, and the 64 related tests pass each time. The code ends right in the setlist probe for a refused `Undo` and for one kept without network | FAIL (non-blocking) |
| D07 | 5. The `readApiError` rollout keeps the status and the body | **structural:** apps/last-loop-lepin/site/src/lib/api-error.ts:16 is the expression each call site held | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database or keep state in a process? | `git diff 759bccbb8..HEAD --name-only -- '*.service.ts' '*.repository.ts' '*.controller.ts' 'apps/*/api' 'apps/*/domain'` prints nothing | PASS |
| E02 | `readAgainOnceSettled`, a listener in the browser (later-changes.setup.ts:20-26) | When does it leave? | It stays while a list of its filter is stale, and `invalidateQueries` does not read a list no screen shows. **Case:** in Talos, the drafts are on the screen and the overview is only in the cache. A deletion is refused after a later one, then a third draft is deleted. Drafts probe: that accepted deletion sends one more `GET` of the drafts, and none when the overview is not in the cache. The list shown is right. By the code, each later write does the same until a screen reads the overview | FAIL (non-blocking) |

## Blocking findings

- A01, D01 — After a song is removed and put back before the removal is answered, the screen shows the break on the wrong side of the song, and the server holds the right order.
- A02, D02 — When a song removed after an `Undo` is refused, the order sent is refused too, and the break ends on the wrong side of its song on the screen and on the server.

## Non-blocking findings

- D06 — No test fails if the setlist page stops putting the breaks back on a refusal, or stops sending the order without network.
- E02 — After one refusal in Talos, later writes can each cost one more read of the list.

## Notes

- A01, how often. With each write answered after 50 to 600 ms and reads answered at once, 30 runs of 30 ended wrong, and 4 of 6 with 20 ms. With 50 ms each way on reads and writes alike, it depends on how much longer the server takes to store the order than to read the list: right in 8 runs of 8 at 0 and 5 ms more, wrong in 12 of 12 at 10, 20 and 40 ms more. How long the deployed API takes was not measured.
- A01, the sequence read in a trace. The removal and the undo wait on each other, so the outbox marks the setlists as behind. When the `POST` is answered, `settleOrder` starts the `PUT`, and the outbox announces the root as outdated before that `PUT` is among the waiting changes. `waitForKeptChanges` finds nothing waiting and lets the read go. The read meets the server between the `POST` and the `PUT`, and lands over the breaks after `cancelQueries` has run. Nothing marks them stale afterwards.
- A01 is as old as `main`: its versions of the same files end wrong in 9 of 12 runs at 10 to 40 ms more. It is graded against behaviour 8, which this branch writes, and against the claim of the last commit.
- A01 also shows after two removals and undos in a row, of the same song or of two neighbours: 20 runs of 84.
- The spec names neither the `readApiError` rollout nor the fade of the bottom buttons, so it is incomplete on both.

## Verdict: FAIL
