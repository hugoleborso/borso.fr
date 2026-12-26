# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: 383a7a41bfced0d75f0aa673c8403a5a18ec608d
- Run at: 2026-12-25T19:00:00Z
- Round: 1
- Reviewed: 759bccbb8be9cbad81e4581701d57c503048267b
- Touched workspaces: @borso/shared, @borso-app/talos, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso-app/pragma

The previous report ([1520](./technical-validation-2026-12-24-1520.md)) was a round 1 that passed, so this is round 1. Its `Reviewed:` line is older than a merge of `main`, so the base here is the merge base with `origin/main`, as the brief asks, and the whole branch was read again.

5 use cases routed to /visual-validation; out of scope for this report. They are the look and scroll of `Fil` with a silent `[screen-fits]` hook (6), the motion of a dropped row in the two lists and in the vote (9), and the lit lane, the clip in view and the page scroll of a sketch (10).

"The setlist probe" is the whole `SetlistEditorPage` in jsdom, with the real query client and outbox, against a stub that keeps the order as `arrangeSongAt` and `arrangeReorder` do. "The drafts probe" is the real Talos client and hooks against a stub that keeps the drafts. Both were deleted, and the sources put back. The probes ran on this branch and on `main`'s versions of the files.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | In Talos and Last Loop Lepin the later change never leaves the screen | packages/shared/query-cache/later-changes.setup.ts:20-47, passed to `MutationCache` in both `query-client.setup.ts` | `if (onError === undefined \|\| !hasLaterChange(mutation, client)) return;` then `query.setState({ ...state, fetchStatus, fetchMeta })` | PASS |
| A02 | 1 | The refused change comes back once both are answered | packages/shared/query-cache/later-changes.setup.ts:13-19 | `unsubscribe(); void client.invalidateQueries(filters);` The listener leaves before the read has answered. **Case:** in Talos the drafts are a, b, c. Delete a (refused) and b (accepted), then delete c while the list is being read again. The `onMutate` of c calls `cancelQueries`, which drops that read, and its `setQueryData` clears the invalidation. Measured in the drafts probe: the screen ends on an empty list, the server holds a, one `GET` was sent and `isInvalidated` is `false`. Draft a stays hidden until something else reads the list. `useVoidPunch` of Last Loop Lepin has the same shape, and its client sets `refetchOnWindowFocus: false` | FAIL (blocking) |
| A03 | 2 | The same holds in Pragma | apps/pragma/site/src/lib/rollback-limits.setup.ts:8 | `keepLaterChanges(mutation, client, (_client, filters) => void client.invalidateQueries(filters));` The read is held by `waitForKeptChanges`, as in #582 | PASS |
| A04 | 2, 8 | A refused removal takes back only its own move of the breaks | apps/pragma/site/src/components/organisms/SetlistEditor.tsx:171, apps/pragma/site/src/lib/queries/setlist-breaks.queries.ts:192-195 | `.catch(undoBreaks)` writes the whole `previous` list of breaks. **Case:** One, Two, break, Three. Remove One, then Two, and One is refused while Two still waits. Measured: the screen shows Three, break, where it should show break, Three. It is right again once Two is answered, so it lasts one request | FAIL (non-blocking) |
| A05 | 3 | Two refusals end on what the server holds | later-changes.setup.ts:13-19 | Drafts probe, both deletions refused: the list ends on a, b, c and the count on 3 | PASS |
| A06 | 4 | A counter of Talos ends on the server's count | apps/talos/site/src/lib/queries/drafts.queries.ts:56 | `snapshotCaches(queryClient, [listKey, overviewKey])`, so the overview is read again too. Drafts probe, a refused and b accepted: the count ends on 2, as on the server | PASS |
| A07 | 5 | A single refused write goes back to what it was, in Talos and Last Loop Lepin | apps/talos/site/src/lib/queries/cache-snapshot.queries.ts:14-16 | `for (const [queryKey, data] of snapshot) queryClient.setQueryData(queryKey, data);` | PASS |
| A08 | 5 | A single refused write goes back, "as before", in Pragma | apps/pragma/site/src/components/organisms/setlist-breaks.hook.ts:86-89 | `if (hasBreaks) reorder.mutate({ setlistId, entryIds: listShownIds() });` has no `onError`. **Case:** One, Two, break, Three. Remove Two, tap `Undo`, the `POST` is accepted and the `PUT` of the order answers 409 or 404. Measured: the screen stays on One, Two, break, Three, while the server holds One, break, Two, Three, and nothing reads the breaks again. `main` passed `{ onError: undoBreaks }`, and the same probe on `main`'s files ends on the server's order for 409 and 404. With 500 both versions end wrong | FAIL (blocking) |
| A09 | 8 | `Undo` puts the song back where it stood, whichever other removal was refused meanwhile | apps/pragma/site/src/components/organisms/SetlistEditor.tsx:181 | `const index = setlistEntries.findLastIndex(({ id }) => precedingIds.includes(id)) + 1;` is computed at the tap, from the songs on the screen. **Case:** One, Two, Three. Remove One, remove Two, tap `Undo`, and only then the server refuses the removal of One. Two was sent at index 0. Measured: the screen and the server both end on Two, One, Three. With breaks around the songs, the order sent next leaves out One, the server answers 409, and the breaks end in the wrong place on both sides. `main` ends the same way, but this is the case behaviour 8 promises. A refusal that comes before the tap is right | FAIL (blocking) |
| A10 | 8 | Pressed before the removal is refused, `Undo` adds no second song | apps/pragma/site/src/lib/queries/setlists.utils.ts:214 | `cache.entries.filter((existing) => existing.id !== entry.id)`, and the server keeps a known id. Setlist probe: `Undo`, then the removal answers 409: One, Two, break, Three on both sides | PASS |
| A11 | 6 | `Fil` is one list | apps/mois-des-darons/site/src/components/organisms/FeedBoard.tsx:83-85 | `<ul className="flex flex-col lg:grid …">` with one `<li key={day} aria-labelledby={day} className="lg:contents">` per day | PASS |
| A12 | 7 | The network failure leaves when another number is typed, and stays away until another attempt fails | apps/mois-des-darons/site/src/components/organisms/VotePanel.tsx:37 and :74 | `if (points === null) castVote.reset();` and `if (castVote.isError) castVote.reset();` | PASS |
| A13 | 9 | A dropped row shows in place in the same render, in both lists and in the vote | InstrumentsList.tsx:101, SetlistOrderList.tsx:89, VoteClosePanel.tsx:53 | `useDroppedOrder(`, which calls `show(ids)` before `onReorder(ids)` | PASS |
| A14 | 10 | A dropped clip goes to its lane, at its time | apps/pragma/site/src/components/organisms/SketchEditor.tsx:155-159, SketchTimeline.tsx:89-91 | `showDrop(moveClipInSketch(shownSketch, move));` and `selectDroppedClip(clip, event.delta.x, laneId)` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 57 changed code files | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | `as const`, import renames and prose only | PASS |
| B03 | Standards checklist, every `reviewer` bullet | the changed source files under `apps/` read in full in the diff, `later-changes.setup.ts` too | no finding on a bullet | PASS |

## C. Tests pass

`<base>` is 383a7a41bfced0d75f0aa673c8403a5a18ec608d.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --reporter=verbose`: 4 tests, `later-changes.setup.test.ts` | 0 | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed <base> --coverage --reporter=verbose`: 23 files, 200 tests, with `drafts.queries.test.tsx` | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | same command: 1 file, 1 test, `punches.test.ts` | 0 | PASS |
| C04 | @borso-app/mois-des-darons | same command: 4 files, 43 tests, with `FeedBoard.test.tsx` and `screens-fit.test.tsx` | 0 | PASS |
| C05 | @borso-app/pragma | same command: 64 files, 889 tests, with `setlist-breaks.hook.test.tsx`, `SetlistEditorPage.test.tsx`, `dropped-row.test.tsx` and `sketch-timeline.core.test.ts` | 0 | PASS |
| C06 | scripts | `pnpm exec vitest run scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts --reporter=verbose`: 13 tests | 0 | PASS |
| C07 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C08 | typecheck | `pnpm --filter <pkg> run typecheck` for the five workspaces | 0 | PASS |
| C09 | `*.utils.ts` siblings | `find` over the five workspaces: each has its `.utils.test.ts` | 0 | PASS |

`pnpm-lock.yaml` gained only a development dependency of `@borso/shared`, so no application's resolved dependency moved.

## D. Test coverage of spec

"Fails without" was tried by changing the line and running the related tests again.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. The later change never leaves the screen, and the refused one comes back | "keeps the second deleted draft off the screen when the first is refused" at apps/talos/site/src/lib/queries/drafts.queries.test.tsx:43: `expect(shown).not.toContain(2)` and `toEqual({ items: [FIRST] })`. "keeps the second voided punch off the screen when the first is refused" at apps/last-loop-lepin/site/src/lib/queries/punches.test.ts:37: `expect(shown).not.toContainEqual(['first', 'second'])` | PASS |
| D02 | 1. The refused change comes back when a third change is made during the read | (none found), and the code is wrong, A02 | FAIL (blocking) |
| D03 | 2. The same in Pragma | "stays on the screen throughout when the change before it is refused" at apps/pragma/site/src/lib/kept-writes.test.tsx:245: `expect(app.titles()).toEqual(['Old title', 'Waiting'])` | PASS |
| D04 | 3. Two refusals end on what the server holds | "restores the list when the later change was refused too" at packages/shared/query-cache/later-changes.setup.test.ts: `toEqual(FIRST_AND_SECOND)`. There the second is refused first. The order a member meets, first then second, has no test and was right in A05 | PASS |
| D05 | 4. A counter ends on the server's count | "puts back the draft and the count when a lone deletion is refused" in drafts.queries.test.tsx: `toEqual({ readyDraftCount: 2 })`. "reads again only what the refusal rolled back" in later-changes.setup.test.ts: `isInvalidated).toBe(true)` holds for any list rolled back | PASS |
| D06 | 5. A single refusal goes back | "restores the list when nothing was changed after the refused change" in later-changes.setup.test.ts, the lone deletion of D05, and "is taken back at once when it is refused and nothing came after it" at kept-writes.test.tsx:268 | PASS |
| D07 | 5, 8. The order sent after an `Undo` is refused | (none found). The case "the undo of a song removal" at setlist-breaks.hook.test.tsx:202 checks the notice, not where the breaks end. The code is wrong, A08 | FAIL (blocking) |
| D08 | 6. `Fil` is one list | "draws the successes of every day in one list, the only thing that may scroll" at apps/mois-des-darons/site/src/components/organisms/FeedBoard.test.tsx:67: `expect(feed?.children).toHaveLength(2)` | PASS |
| D09 | 7. The failure leaves at the next number, and waits for another failure | "says one thing about a vote, the refused number before the last failure" at apps/mois-des-darons/site/src/screens-fit.test.tsx:157: `queryByText(/Pas de réseau/u)).toBeNull()` at :172, :174 and :177, and `findByText` at :179 | PASS |
| D10 | 8. The song returns to its place, another removal being refused before the tap | "puts a song back after the one before it, whose removal was refused meanwhile" at apps/pragma/site/src/routes/setlists/SetlistEditorPage.test.tsx:127: `objectContaining({ index: 1 })` at :150 | PASS |
| D11 | 8. The same, the other removal being refused after the tap | (none found), and the code is wrong, A09 | FAIL (blocking) |
| D12 | 8. Every break goes back, on the screen and on the server | "moves a break back at once with its song, then sends the order it shows" at setlist-breaks.hook.test.tsx:73: `songsBefore).toBe(2)` and `toEqual({ entryIds: ['a', 'b', 'p', 'c'] })` at :89 | PASS |
| D13 | 8. The page uses those steps | (none found). `sendOrder`, `takeBreaksBack` and `.catch(undoBreaks)` were each replaced by a no-op in `SetlistEditor.tsx`, and the 547 setlist tests pass each time | FAIL (non-blocking) |
| D14 | 8. No second song | "does not duplicate an entry the cache already holds" at apps/pragma/site/src/lib/queries/setlists.utils.test.ts:376: `toEqual(['b', 'a'])` | PASS |
| D15 | 9. A row dropped in the two lists stays | "stores a dropped %s, and shows it in place before the given rows follow" at apps/pragma/site/src/components/organisms/dropped-row.test.tsx:61, on the order of the rows | PASS |
| D16 | 9. A row dropped in the vote | (none found). 100 vote tests pass without `onDragEnd={drop}` in `VoteClosePanel.tsx`. The code reads right. Open since report 1520 | FAIL (non-blocking) |
| D17 | 10. The held clip is bounded, and the drop gives its lane and time | `keepOnTimeline` and `selectDroppedClip` in apps/pragma/site/src/routes/compos/sketch-timeline.core.test.ts: `toEqual({ ...still, ...kept })` and `toEqual({ laneId: 'lane-a', offsetSeconds: 0 })` | PASS |
| D18 | 10. The sketch uses them | (none found). 53 sketch tests pass without `showDrop(…)`, without `modifiers={DRAG_MODIFIERS}`, and without `scrollIntoView`. The code reads right. Open since report 1520 | FAIL (non-blocking) |
| D19 | 6, 9, 10. Look, motion and scroll | a running browser | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database or keep state in a process? | `git diff <base>...HEAD --name-status -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing, and the grep for a module-level `let`, `Map` or `Set` in the changed files prints nothing | PASS |
| E02 | Talos, `snapshotCaches` (apps/talos/site/src/lib/queries/cache-snapshot.queries.ts:6-12) | Read, then write, in the browser's cache | `main` read the list and wrote it in one step after its last `await`. The snapshot now comes back through one more `await`. **Case:** two deletions sent in the same tick, a accepted and b refused. Measured: the list ends on a, b, c, and the server holds b and c. `main`'s file passes the same probe, and so does this branch when the two are sent in separate tasks. No screen of Talos sends two in one tick, so a member cannot meet it today | FAIL (non-blocking) |

## Blocking findings

- A02, D02 — A third change made while the list is read again cancels that read, and the refused change stays off the screen.
- A08, D07 — When the order sent after an `Undo` is refused, the breaks stay where the server does not hold them. `main` put them back.
- A09, D11 — A removal refused after `Undo` was tapped leaves the returned song in the wrong place, on the screen and on the server.

## Non-blocking findings

- A04 — For one request, a refused removal takes back the move a later removal gave the breaks.
- D13 — No test fails if the setlist page stops putting the breaks back or stops sending the order.
- D16 — No test fails if a drop in the closing of a vote does nothing.
- D18 — No test fails if the sketch stops showing the drop at once, bounding the clip, or scrolling to its lane.
- E02 — Two Talos changes sent in one tick share one snapshot, which `main` kept apart.

## Notes

- The stub of the setlist probe stands for the API, which was read and not run. The song order of A09 does not depend on its handling of breaks.
- A09 is as old as `main`. It is graded against behaviour 8, which this branch writes.
- Question: is the third change of A02 also lost in Pragma? Its `onMutate` cancels reads the same way, but its writes keep the invalidation. It was not measured, and #582 shipped that part.

## Verdict: FAIL
