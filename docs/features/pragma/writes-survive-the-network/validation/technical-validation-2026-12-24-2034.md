# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: a33eb7fbc2fa13879439d0f810933e2341620027
- Run at: 2026-12-24T20:43:09Z
- Round: 2
- Reviewed: a58dc9656bb11cbf496e611abdd97ca1115f27c0
- Touched workspaces: `@borso-app/pragma`, its site only

This round reads one commit, `a58dc9656`, the revision made since the report of 17:34 (reviewed `cc7ec2329`). The blocking finding of that report, a transition note cleared by the one the other way round, is fixed. The new rule for "what holds it" covers three of the ways a thing goes with its holder and misses two, which is one blocking finding.

The commit also amends behaviour 8 of this spec and behaviour 33 of `screens-fit`. The plan does not hold these amendments, so the files are taken from the diff. The other rows of the specs stand in the earlier reports.

4 claims routed to /visual-validation; out of scope for this report. They are: a line at the top starts no scroll on a computer under 768 px high in practice mode and on the page of a song, Accords fits at 375 x 667, the chart preview keeps room for several lines, and a finger takes the vote card with a slanted swipe when the page fits. Nothing here says they hold.

`S` is `apps/pragma/site/src`. "Red probe" means the code was changed, the test run, and the file restored. No probe is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 8 | "Saving another row never clears it, not even the transition note of the same two songs the other way round" | S/lib/outbox-rows.core.ts:159 and 141 | `const isOrderKept = isNamedAtTheEnd(refused) && isNamedAtTheEnd(accepted);` then `const inOrder = isOrderKept ? named : named.toSorted();` | PASS |
| A02 | 8 | "the deletion of the thing or of what holds it", when the identifier of the holder is in the path or the row fields of the refused change | S/lib/outbox-rows.core.ts:161 | `if (accepted.method === 'DELETE') return isSameThing \|\| isHolderDeleted(refused, accepted);`. Covers the four cases that failed the visual report of 17:34 by their addresses: lane and composition, gear and session, public page and session, score and member | PASS |
| A03 | 8 | "the deletion of the thing or of what holds it", when the path of the refused change does not name the holder | S/lib/outbox-rows.core.ts:150 to 156 | `const holder = String(ROW_OF_A_ROOT.exec(readPathname(deletion.path))?.[1]);` only knows a deletion of the form `/api/<root>/<id>`, and `names` is the path of the refused change unless it is a `PUT` with no identifier in its path. **Failing case 1:** moving a clip along its lane, `PATCH /api/sketches/C/clips/K` with `{"laneId":"L","offsetSeconds":4}`, is refused. The member deletes that lane, `DELETE /api/sketches/C/lanes/L`, answered with success. The server deletes the clips of the lane (sketches.repository.ts:144, `delete(sketchClipTable).where(eq(sketchClipTable.laneId, laneId))`). The refusal stays, though the clip is gone. **Failing case 2:** a change of a setlist song, `/api/setlists/S/entries/E` with `{"energy":3}`, is refused, then `DELETE /api/songs/G` succeeds. The server deletes the entry (songs.repository.ts:296). The refusal stays. The same holds for a comment of a take of that song. Run through `selectReplacedRefusals`: 0 refusals cleared in each case, where the spec wants 1 | FAIL (blocking) |
| A04 | 33 of `screens-fit` | "On a computer under 768 px high with a line at the top, practice mode and the page of a song close their gaps" | S/styles/tokens.css:30, S/routes/sessions/PracticeModePage.tsx:219, S/components/organisms/SongDetail.tsx:105 | `@media (width >= 40rem) and (height < 48rem) { html:has([data-top-strip]) & {`, used as `computer-with-strip:gap-2 computer-with-strip:pt-2` over `sm:pt-7`. "By at least the height of that line" is routed | PASS |
| A05 | 33 of `screens-fit` | "The chart preview keeps room for several lines at any height" | S/components/organisms/SongDetail.tsx:173 | `previewClassName="min-h-46 computer-with-strip:min-h-42 grow basis-0"`, a floor in every case. The number of lines is routed | PASS |
| A06 | 33 of `screens-fit` | "when the room left is too low for what they show, the page scrolls [...] from a finger that starts anywhere", for the vote | S/components/organisms/VoteDeck.tsx:161 | `canScrollFromCard ? 'touch-pan-y' : 'touch-none'`, with `isCutBelow(document.documentElement)` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05 | `a58dc9656` S/lib/outbox-rows.core.ts:141 and 159. `PUT` B to A no longer clears the refusal of A to B | PASS |
| R02 | D07 | `a58dc9656` S/lib/outbox-rows.core.test.ts:449 and 454, "stays when the note of the same two songs the other way round is saved" and "is deleted". Red probe with `isOrderKept = false`: both fail | PASS |
| R03 | A09 (non-blocking) | `a58dc9656` S/lib/outbox-rows.core.ts:150. The two cases it named, the clip of a deleted composition and the gear of a deleted session, are cleared. Other holders are not, see A03 | PASS |
| R04 | Dismissed in the commit message, from the visual report of 17:34: "Show" opens an empty band for a deletion set aside | The reason claims that behaviour 8 of `december-quality-pass` wants it. That spec says "the buttons that send it again or drop it are behind "Show"", and "A refusal with nothing typed and nothing to send again has no "Show"". A deletion set aside has something to send again. The code agrees at S/components/molecules/refused-change.core.ts:94, `return canSendAgain \|\| ...`, held by RefusedChangeNotice.test.tsx:91. The two lines of the sentence are a layout measure, not run here | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 9 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | no `any`. Only `as const` and one import alias | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `outbox-rows.core.ts` and `VoteDeck.tsx` read in full. `ChordChartViewer`, `SongChartPreviews`, `SongDetail`, `SongNotesPanel` and `PracticeModePage`, whose changes are class names, read through their diff. No `VOCABULARY.md` or `INVARIANTS.md` changed | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed cc7ec2329fd810ac68b523c364ab66f2cf805851 --coverage --reporter=verbose` | 0, 137 files, 1591 tests, coverage 100%. It ran `outbox-rows.core.test.ts`, `VoteDeck.test.tsx`, `ChordChartViewer.test.tsx`, `SongDetailPage.test.tsx` and `PracticeModePage.test.tsx` | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

Rows D01 to D04 are in S/lib/outbox-rows.core.test.ts, under `describe('the refusal of a change made another way since')`. "goes" asserts `expect(isForgotten(refused, accepted)).toBe(true);` (424), and "stays" the same with `false` (489).

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8: the transition note the other way round never clears it, and the same note does | "stays when the note of the same two songs the other way round is saved" (449), "is deleted" (454), and "goes once the same transition note is written again" (404) | PASS |
| D02 | 8: the deletion of what holds the thing, named in the path or the row fields | "goes once the composition that holds a clip is deleted" (389), "the session that holds an item of gear is deleted" (394), "the member a score is about is deleted" (399), "the row that holds its own is deleted" (384). Red probe without `isHolderDeleted`: the four fail | PASS |
| D03 | 8: the deletion of what holds the thing, not named in the path: the lane of a clip, the song of a setlist entry | (none found). Same defect as A03. The clip case of line 389 sends `{"startSeconds":4}`, a field the clip route does not take, so no test holds the real body with its `laneId` | FAIL (blocking) |
| D04 | 8: a row only mentioned, or only taken out of another one, is not a holder | "stays when a row its body only mentions is deleted" (464), "a row its creation only mentions is deleted" (469), "the row it belongs to is only taken out of another one" (459) | PASS |
| D05 | 33 of `screens-fit`: the vote card leaves a vertical swipe to a page too tall, and keeps every swipe when it fits | "leaves a vertical swipe to a page that is too tall" and "keeps every swipe while the page fits", S/components/organisms/VoteDeck.test.tsx:57 and 58, `expect(card.classList.contains(touchClass)).toBe(true);` (63). Red probe with `touch-pan-y` always: the second fails | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git diff cc7ec2329fd810ac68b523c364ab66f2cf805851..HEAD --stat` lists only `apps/pragma/site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |

## Blocking findings

- A03 and D03 — One defect. The refusal of a clip stays after its lane is deleted, and the refusal of a setlist song or a take comment stays after the song is deleted, where behaviour 8 says the deletion of what holds the thing clears it. Nothing is lost, and the cross drops it. It is blocking because it is wrong against the sentence this commit added. Introduced: this branch. Fix size: one file and its test for the lane. The song needs more than the refused change holds, or a narrower sentence in the spec.

## Non-blocking findings

- None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- For the fix of A03: the `laneId` in the body of a refused move is the lane the clip was going to. When the move was from one lane to another, the clip is still in the first lane, so deleting the target lane does not delete the clip. Matching the body alone would clear a refusal whose clip still exists.
- `useIsContentCut` hears a change of size of the deck, not of the page. Can a line at the top make the page scroll while the deck is already at its smallest height, so the card keeps `touch-none` until the next touch renders it again?
- While a card is dragged low, does its own movement make the document taller, so the card is read as `touch-pan-y` just after the release on a page that fits? Not tried in a browser.

## Verdict: FAIL
