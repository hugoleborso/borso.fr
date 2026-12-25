# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: a58dc9656bb11cbf496e611abdd97ca1115f27c0
- Run at: 2026-12-24T23:32:30Z
- Round: 1
- Reviewed: f1ab7eb3ca8bdf5b46be1bc90e828640c0643789
- Touched workspaces: `@borso-app/pragma`, its site only

This round reads one commit, `f1ab7eb3c`, the revision made since the report of 20:34. The blocking finding of that report is closed by a narrower sentence in behaviour 8, not by code. `outbox-rows.core.ts` did not change, and it does what the new sentence says in the eight cases run against it (A01 and A02). The rest of the commit is layout.

The commit amends behaviour 8 of this spec, behaviour 33 of `screens-fit` and behaviour 8 of `december-quality-pass`. The plan does not hold these amendments, so the files are taken from the diff. The other rows of the specs stand in the earlier reports.

5 claims routed to /visual-validation; out of scope for this report. They are: one line at the top starts no scroll on the page of a song on a computer under 768 px high, nor on practice mode from 608 px high, the page of a song with short names never scrolls for a sentence on a phone, the chart preview keeps room for several lines, a finger that starts on the vote card scrolls a page too tall, and the focus ring is whole inside the notice. Nothing here says they hold. No browser was opened.

`S` is `apps/pragma/site/src`. "Red probe" means the code was changed, the test run, and the file restored. No probe is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | 8, 33 of `screens-fit`, 8 of `december-quality-pass` | spec amended after the plan; files taken from the diff | the 8 changed files under `S` | `git diff a58dc9656..HEAD -- apps/` | PASS |
| A01 | 8 | Cleared by "the deletion of the thing or of the row that the change names as its holder, such as the composition of a lane, the concert of a gear item or the member of a score" | S/lib/outbox-rows.core.ts:150 to 156 | `const names = isNamedByFields ? Object.values(readBody(refused)) : path.split('/');` then `return names.includes(holder);`. A temporary test sent the three named cases through `selectReplacedRefusals`, 1 refusal cleared in each | PASS |
| A02 | 8 | "Once such a row is deleted, the refusal stays until the member drops it": the lane of a clip, the song of a setlist entry or of a commented take, the concert a setlist was being attached to | S/lib/outbox-rows.core.ts:18 and 151 | ``const ROW_OF_A_ROOT = new RegExp(`^/api/[^/]+/(${IDENTIFIER})$`, 'iu');`` does not read `/api/sketches/C/lanes/L`. The same temporary test sent five cases (clip moved, clip removed, entry, take comment, attached setlist), 0 refusals cleared in each | PASS |
| A03 | 33 of `screens-fit` | The page of a song closes its gaps with a line at the top on a computer under 768 px high | S/components/organisms/SongDetailHeader.tsx:35 and 70, SongDetail.tsx:173, SongNotesPanel.tsx:41 | `computer-with-strip:pt-0 computer-with-strip:pb-0`, `computer-with-strip:gap-1`, `computer-with-strip:min-h-38`, `computer-with-strip:min-h-22`. The built CSS holds the rules under `html:has([data-top-strip])`. "By the height of that line" is routed | PASS |
| A04 | 33 of `screens-fit` | "The chart preview keeps room for several lines at any height" | S/components/organisms/SongDetail.tsx:173, ChordChartViewer.tsx:76 and 90 | `previewClassName="min-h-40 computer-with-strip:min-h-38 grow basis-0"`, a lower floor than before, and `return isShaded ? 'py-1' : null;`, tighter sections in a preview only. The number of lines is routed | PASS |
| A05 | 33 of `screens-fit` | The vote in Balayage scrolls "from a finger that starts anywhere" when the room left is too low | S/components/organisms/VoteDeck.tsx:119 and 148 | `@container-size relative mx-auto h-full max-h-60 min-h-40` and `touch-none [@container(height<10.0625rem)]:touch-pan-y`. The deck is the part that shrinks (`grow` at SetlistVotePage.tsx:241), so it is at its floor of 160 px when the page is too tall, under the 161 px of the query. The built CSS holds `container-type:size` and `@container not (height>=10.0625rem)`, after `.touch-none`. The gesture itself is routed | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 7 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the same files | no `any`. Only `as const` and one import alias | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `ChordChartViewer`, `SongDetail`, `SongDetailHeader`, `SongNotesPanel`, `VoteDeck` read in full. `tokens.css` read only around its variants and its changed rule. No `VOCABULARY.md` or `INVARIANTS.md` changed | no finding. `VoteDeck` still writes only on `pointerup`, and drops the drag on `pointercancel` | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed a58dc9656bb11cbf496e611abdd97ca1115f27c0 --coverage --reporter=verbose` | 0, 21 files, 461 tests. It ran `outbox-rows.core.test.ts`, `VoteDeck.test.tsx`, `ChordChartViewer.test.tsx`, `SongDetailHeader.test.tsx`, `SongDetailPage.test.tsx` and `SetlistVotePage.test.tsx`. The coverage summary measured no file (0/0), so this run proves nothing about coverage | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |
| C04 | @borso-app/pragma | `pnpm exec vite build` into the scratchpad | 0 | PASS |

## D. Test coverage of spec

Rows D01 to D03 are in S/lib/outbox-rows.core.test.ts, under `describe('the refusal of a change made another way since')`. "goes" asserts `expect(isForgotten(refused, accepted)).toBe(true);` and "stays" the same with `false`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8: the deletion of the holder that the change names | "goes once the composition that holds a clip is deleted" (389, now with the real body, `laneId` and `offsetSeconds`), "the session that holds an item of gear is deleted" (394), "the member a score is about is deleted" (399) | PASS |
| D02 | 8: the deletion of a row under a root, such as the lane of a clip, leaves the refusal | "stays when only its vote is withdrawn" (474) and "stays when the note of the same two songs the other way round is deleted" (454). They use other routes than a lane, with the same shape of address. Red probe without the `$` of `ROW_OF_A_ROOT`: both fail, with the two lane cases of the temporary test | PASS |
| D03 | 8: the deletion of a row that only the body mentions, such as the concert of an attached setlist, or that nothing mentions, such as the song of an entry, leaves the refusal | "stays when a row its creation only mentions is deleted" (469), "a row its body only mentions is deleted" (464), "another row is deleted" (444). Red probe that reads the holder in the body too: 464 and 469 fail, with the attached concert of the temporary test | PASS |
| D04 | 33 of `screens-fit`: the vote card leaves a vertical swipe to the page only at its lowest | "keeps every swipe, and leaves a vertical one to the page once the deck is at its lowest", S/components/organisms/VoteDeck.test.tsx:55, `expect.arrayContaining(['touch-none', '[@container(height<10.0625rem)]:touch-pan-y'])` (58) and `classList.contains('@container-size')` (60). It holds the classes. jsdom has no layout, so the effect is routed | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git diff a58dc9656bb11cbf496e611abdd97ca1115f27c0...HEAD --stat` lists only `apps/pragma/site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |

## Blocking findings

- None.

## Non-blocking findings

- None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The reason given for the narrower sentence is looser than the code. "A change does not name [...] the lane of a clip" is not exact for a clip that is moved, whose body holds the `laneId` it goes to (sketches.schema.ts:64), nor for the attached concert, whose `sessionId` is in the body (setlists.schema.ts:147). What holds is that the address does not name them. For a move, the lane named is the destination, and the clip may still be in another lane. What the member sees is as the spec says, so this is no finding.
- Narrowing the spec leaves the member reading a refusal about a thing that is gone, until he drops it. Did the operator accept that? Nothing in the commit says who decided it.
- Two specs still differ. `december-quality-pass` behaviour 8 now says that with short names the page of a song "never" scrolls for a sentence on a phone. `screens-fit` behaviour 33 says that "at 375 x 667 Accords may scroll with a line at the top", with no condition on names. Which one judges Accords with short names?
- The 161 px of the container query in `VoteDeck.tsx:148` follows the `min-h-40` of line 119, and nothing ties them. If one changes alone, will anyone see that the card holds the finger again? The test passes in that case.

## Verdict: PASS
