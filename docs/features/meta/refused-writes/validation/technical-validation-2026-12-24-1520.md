# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: e835b6d9b79aba66c8ed2717b888b9a369608d4d
- Run at: 2026-12-24T15:36:30Z
- Round: 1
- Reviewed: 4c80bfb6ad9c97a1d88750e8aa71bdb5339b8170
- Touched workspaces: @borso-app/pragma

The previous report ([1405](./technical-validation-2026-12-24-1405.md)) was a round 1 that passed, so this is round 1 on the revision made since: two code commits, `e0f4a5594` and `40f0c90d0`, two of documents, no merge. The spec rows this diff does not touch stand in the earlier reports and are left out.

3 use cases routed to /visual-validation; out of scope for this report. They are the motion of a dropped row (18), the motion of a dropped clip (19), and the ruler, the lanes and the clip staying in view while it is held (19).

Probes were run and deleted, and the sources put back. `git status --short` was empty before this report was written. "The probe" below is a jsdom test of the whole `SketchPage`, with two lanes, a stubbed server, placed rectangles and a keyboard drag.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 19 | A clip dropped on the timeline stays where it was dropped | apps/pragma/site/src/components/organisms/SketchEditor.tsx:82 and :150 | `useShownDrop(sketch, Object.is)` and `showDrop(moveClipInSketch(shownSketch, move));`. In the probe, the clip dropped from 0:10 on the first lane reads 0:13 on the second in the same render, before the cache is written. Without line 150 it reads 0:10 on the first lane in that render | PASS |
| A02 | 2, 19 | A refused drop goes back | apps/pragma/site/src/components/molecules/shown-drop.hook.ts:18-19 | `const isDropAnswered = drop !== null && shown === given;` then `if (isDropAnswered) setDrop(null);`. In the probe, a 409 and a 500 both end at 0:10 on the first lane | PASS |
| A03 | 19 | The clip stays in view above and below while it is held (finding D27 of the visual report 1455) | apps/pragma/site/src/routes/compos/sketch-timeline.core.ts:243-244, used at SketchTimeline.tsx:158 | `Math.min(transform.y, timeline.bottom - clip.bottom)` and `Math.max(timeline.top - clip.top, lowest)`. In the probe, eight presses down stop at 52 px, the bottom of the timeline. Without the modifier they reach 200 px | PASS |
| A04 | 19 | The ruler is no longer cut, and the timeline does not grow under a held clip (finding D26 of the visual report 1455) | SketchTimeline.tsx:52 and :159 | `overflow-x-clip` is on each lane and no longer on the box that holds the ruler. `autoScroll={{ threshold: { x: 0.2, y: 0 } }}` leaves the time axis alone to scroll. What it looks like is the visual validator's | PASS |
| A05 | 18 | The two lists still show the drop in the same render after the hook was split | InstrumentsList.tsx:101, SetlistOrderList.tsx:89 | `useDroppedOrder(`, which is now `useShownDrop(givenIds, isSameOrder)` at shown-drop.hook.ts:27 | PASS |
| A06 | Commit `40f0c90d0` | "The closing of a vote drops its songs through the same hook as the two lists", with no change on the vote | apps/pragma/site/src/components/organisms/VoteClosePanel.tsx:50 | `const { drop } = useDroppedOrder(keptSongIds, setKeptSongIds);`. A probe dropped the first of three songs one place lower: the list reads Two, One, Three | PASS |
| A07 | Commit `e0f4a5594`, which keeps finding B03 of 1405 | "a request already sent reads the same list when it places the song" | apps/pragma/site/src/components/organisms/setlist-removal.hook.ts:54-72, apps/pragma/site/src/lib/queries/setlist-entries.queries.ts:260 | The reason holds, read in the code. One `precedingIds` array goes to `removedEarlier` and to the restore, and `didPlaceOnServer(setlistId, stored.id, variables.precedingIds)` reads it after the `POST` answers | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 15 changed code files | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | one `as const` (SetlistOrderList.tsx:50), and prose | PASS |
| B03 | Standards checklist: "checks the choice between `.core.ts` and `.utils.ts`, because the question is whether the name is one the band or the race would recognise" | read in full | `export function selectShown<TShown>(` at apps/pragma/site/src/components/molecules/shown-drop.core.ts:11, beside `isSameOrder` at :6. Both are generic helpers with no word of the band, which standard 02 puts in a `.utils.ts`; Introduced: this branch; Fix size: one file, its test and one import | FAIL (non-blocking) |
| B04 | Standards checklist, every other `reviewer` bullet | the changed source files read in full | no finding | PASS |

## C. Tests pass

`<base>` is e835b6d9b79aba66c8ed2717b888b9a369608d4d.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`: 31 files, 362 tests, with `shown-drop.core.test.ts`, `shown-drop.hook.test.tsx`, `dropped-row.test.tsx` and `sketch-timeline.core.test.ts`. Coverage 100 % | 0 | PASS |
| C02 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | typecheck | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | `*.utils.ts` siblings | `find` over apps/pragma: each has its `.utils.test.ts` | 0 | PASS |

## D. Test coverage of spec

"Fails without" means the line was deleted or replaced and the test run again.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 18. Each list draws the dropped order, and a drop is stored (finding D07 of 1405) | "stores a dropped %s, and shows it in place before the given rows follow" at apps/pragma/site/src/components/organisms/dropped-row.test.tsx:61. Assertions: `toHaveBeenCalledExactlyOnceWith(['Drums', 'Bass', 'Voice'])` at :76 and the order of the rows at :78. Fails when either list draws the given rows, and when the list of instruments loses `onDragEnd={drop}` | PASS |
| D02 | 19. A drop shows until its source follows, and a refusal shows the old state | "shows a drop until the state it was made from is replaced, then forgets it" at apps/pragma/site/src/components/molecules/shown-drop.hook.test.tsx:58. Assertions: `toBe('dropped')` at :65, `toBe('cached')` at :67, `toBe(start)` at :70 | PASS |
| D03 | 19. A held clip stops at the top and the bottom of the timeline | "stops at the top / follows the finger inside / stops at the bottom of the timeline" at apps/pragma/site/src/routes/compos/sketch-timeline.core.test.ts:239. Assertion: `toEqual({ ...transform, y: kept })` at :250 | PASS |
| D04 | 19. The sketch uses both: the timeline draws the dropped clip, and the held clip is bounded | (none found). `showDrop(…)` was deleted from `SketchEditor`, then `modifiers={DRAG_MODIFIERS}` from `SketchTimeline`. The 378 core test files under `site/src`, 3675 tests, pass each time. The code is right today, measured in A01 and A03, so nothing breaks if it ships | FAIL (non-blocking) |
| D05 | A drop in the closing of a vote changes the order | (none found). The same 3675 tests pass without `onDragEnd={drop}` in `VoteClosePanel`. The spec does not name the vote, the gap is older than this branch, and the code is right today, measured in A06 | FAIL (non-blocking) |
| D06 | 18, 19. No jump at the drop, and the ruler, the lanes and the clip in view | motion and layout | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database or keep state in a process? | `git diff --stat <base>..HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file. The only module-level value added is the constant `DRAG_MODIFIERS` | PASS |

## Blocking findings

None.

## Non-blocking findings

- B03 — `shown-drop.core.ts` holds generic helpers, which standard 02 names `.utils.ts`.
- D04 — No test fails if the sketch stops showing the drop at once, or stops bounding the held clip.
- D05 — No test fails if a drop in the closing of a vote does nothing.

## Notes

- The last visual report, 1455, is a FAIL read at 1817168a3, before the fix `40f0c90d0`. No visual report on the branch covers that fix yet, so D26 and D27 are confirmed here by code and probe only, not by a browser.
- The probe had to set `overflow-x: auto` on the timeline by hand, because jsdom loads no stylesheet. In a browser the class `overflow-x-auto` does it.
- Question: `threshold: { y: 0 }` also stops the page from scrolling under a held clip. With more lanes than the phone shows, can a member still bring a clip to a lane below the screen in one drag? Behaviour 19 asks that the ruler stay in view, which such a scroll would break, so this is no finding.

## Verdict: PASS
