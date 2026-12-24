# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: a33eb7fbc2fa13879439d0f810933e2341620027
- Run at: 2026-12-24T17:44:00Z
- Round: 1
- Reviewed: cc7ec2329fd810ac68b523c364ab66f2cf805851
- Touched workspaces: `@borso-app/pragma`, its site only

This round reads the revision made since the report of 14:43, which is one commit, `cc7ec2329`, with no merge. The energy bars that report blocked on are fixed (A01, D01). The new rule that clears a refusal brings one blocking defect: it can erase the words of a transition note that was never saved.

The commit also amends behaviour 8 of `december-quality-pass` and behaviour 33 of `screens-fit`. The *Spec ref* names the spec when it is not this one. The plan does not hold these amendments, so the files are taken from the diff. The other rows of the specs stand in the earlier reports.

5 claims routed to /visual-validation; out of scope for this report. They are the low-screen layout with any line at the top, "Ensuite" whole at 375 x 553 and 320 x 568, the page of a song and the vote that scroll from a finger that starts anywhere, the height of the chart preview, and one sentence that starts no scroll. Nothing here says they hold.

`S` is `apps/pragma/site/src`. "Red probe" means the code was changed, the test run, and the file restored. No probe is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 33 of `screens-fit` | A scroll that starts on the energy bars changes nothing (blocking finding of 14:43) | S/components/atoms/EnergyMeter.tsx:89 | `const isSliding = active.isSliding \|\| isSlideAlongBars(across, event.clientY - active.startY);` then `if (!isSliding) return;`, before `onChange(next)` | PASS |
| A02 | 8 | "changes the same thing with success, from any screen: a save that carries every field refused" | S/lib/outbox-rows.core.ts:152 | `return isWithin(readFieldNames(refused), readFieldNames(accepted));`, once both name the same thing | PASS |
| A03 | 8 | "a score or a vote set or cleared, or the thing deleted" | S/lib/outbox-rows.core.ts:146 and 150 | `if (accepted.method === 'DELETE') return refusedThing.startsWith(acceptedThing);` and, for a refused clearing, `return readEndingIdentifiers(readPathname(accepted.path)).length === 0;` | PASS |
| A04 | 8 | "A refused deletion stays while the thing is only edited" | S/lib/outbox-rows.core.ts:149 to 151 | The same line 150 answers `false` when the accepted path ends with an identifier, as `PUT /api/tasks/:id` does | PASS |
| A05 | 8 | "Saving another row never clears it" | S/lib/outbox-rows.core.ts:140 | `const names = named.length > 0 ? named.toSorted() : ...` sorts the identifiers of the path, so the notes A to B and B to A become one thing. They are two rows: `uniqueIndex('transition_comment_ordered_pair')` (transitions.schema.ts:15), and `first-features` spec line 211 says "A→B and B→A can coexist as two distinct rows". **Failing case:** `PUT /api/transition-comments/A/B` with "capo off" is answered 500 for ten minutes and set aside. The member swaps the two songs and saves "tune down" on `PUT /api/transition-comments/B/A`, answered 200. Run on the real outbox store with a fake server, the refusals go from `[["capo off"], canSendAgain true]` to `[]`. "capo off" was never saved, and its words and "Send again" are gone from the phone (outbox.store.ts:128 dismisses it). A plain refusal of A to B is cleared the same way | FAIL (blocking) |
| A06 | 8 of `december-quality-pass` | "A refusal with nothing typed and nothing to send again has no "Show"", and the buttons are behind "Show" otherwise | S/components/molecules/refused-change.core.ts:94, RefusedChanges.tsx:27 | `return canSendAgain \|\| typedTexts.length + typedNumbers.length > 0;` and `const isWholeAbove = isAlone && !hasMoreToShow(first);` | PASS |
| A07 | 33 of `screens-fit` | "under 704 px with a line at the top (the install offer, the offline line or a refusal), a screen is low" | S/styles/tokens.css:35 | `html:has([data-top-strip]) & {` under `@media (height < 44rem)`. `InstallBanner.tsx:18`, `OfflineBanner.tsx:16` and `FailureNotice.tsx:62` carry the attribute, the last two only while they say something. No `data-install-banner` is left. The layout is routed | PASS |
| A08 | 33 of `screens-fit` | "at any height [...] the page scrolls [...] from a finger that starts anywhere", for the vote and the chart preview | S/components/organisms/VoteDeck.tsx:148, SongDetail.tsx:173 | `'absolute inset-0 touch-pan-y rounded-lg ...'` and `previewClassName="min-h-56 grow basis-0"`, neither limited to a low screen any more. The effect is routed | PASS |
| A09 | 8 | "or the thing deleted", when it goes with what holds it | S/lib/outbox-rows.core.ts:146 | The match is on the start of the path, so it misses a holder served under another API root. **Failing case:** `PATCH /api/sketches/A/clips/B` is refused, then `DELETE /api/compositions/A` succeeds. The refusal of the clip stays, though the clip is gone. The same holds for `/api/gear-items/A/B` and `DELETE /api/sessions/A`. Non-blocking, because the spec does not name the holder, nothing is lost, and the cross drops the refusal | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 17 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the same files | no `any`. Only `as const`, one import alias, and English words in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist, `05-frontend-architecture.md`: "The write belongs [...] on the first `pointermove` that has travelled further along the control's own axis than across it for a slide." | `EnergyMeter.tsx` and `energy-meter.utils.ts` read in full | `return Math.abs(horizontalTravel) > Math.abs(verticalTravel);` at energy-meter.utils.ts:24. Nothing is written on `pointerdown` | PASS |
| B05 | Standards checklist, the other files | `InstallBanner`, `OfflineBanner`, `RefusedChangeActions`, `RefusedChangeNotice`, `RefusedChanges`, `refused-change.core`, `FailureNotice`, `VoteDeck` and `outbox-rows.core` read in full. `SongDetail`, whose change is one class name, read through its diff. No `VOCABULARY.md` or `INVARIANTS.md` changed | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed a33eb7fbc2fa13879439d0f810933e2341620027 --coverage --reporter=verbose` | 0, 144 files, 1625 tests, coverage 100%. It ran `outbox-rows.core.test.ts`, `EnergyMeter.test.tsx`, `energy-meter.utils.test.ts`, `RefusedChangeNotice.test.tsx` and `refused-change.core.test.ts` | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

Rows D02 to D07 are in S/lib/outbox-rows.core.test.ts, under `describe('the refusal of a change made another way since')`. "goes" asserts `expect(isForgotten(refused, accepted)).toBe(true);` (401), and "stays" the same with `false` (441).

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 33 of `screens-fit`: a scroll from the energy bars changes nothing, and a slide still changes the level | "changes nothing when it scrolls the page, even drifting sideways", S/components/atoms/EnergyMeter.test.tsx:31, `expect(onChange).not.toHaveBeenCalled();`, with a first move of 18 px across and 50 px up. "changes the level when it slides along them" (38), `toHaveBeenCalledExactlyOnceWith(6)`. Red probe without the check: the first fails | PASS |
| D02 | 8: a save that carries every field refused clears it | "goes once its row is saved from the sheet, with the same field among others" | PASS |
| D03 | 8: a save that leaves one field out does not | "stays when the accepted change leaves one of its fields out" (406) | PASS |
| D04 | 8: a score or a vote set or cleared | "goes once a score is typed over a refused clearing" (385), "a refused score is cleared", "a vote is cast after a refused withdrawal", "a refused vote is withdrawn" | PASS |
| D05 | 8: the thing deleted | "goes once its row is deleted" (379), and four more cases. Red probe with the `DELETE` line answering `false`: six cases fail | PASS |
| D06 | 8: a refused deletion stays while the thing is only edited | "stays when the row it wanted to delete is edited instead" (411). Red probe with line 150 answering `true`: it fails | PASS |
| D07 | 8: saving another row never clears it, for two rows whose path holds the same identifiers in another order | (none found). "another row is saved with the same field and more" (416) uses two tasks, whose identifiers differ. No case has the pair A, B then B, A. Same defect as A05 | FAIL (blocking) |
| D08 | 8 of `december-quality-pass`: the buttons of a change set aside are behind "Show", with nothing typed too | "keeps the buttons of a deletion set aside behind Show, so the sentence stays short", S/components/molecules/RefusedChangeNotice.test.tsx:91, `expect(screen.queryByRole('button', { name: 'Send again' })).toBeNull();`. Red probe without `canSendAgain`: it fails | PASS |
| D09 | 8 of `december-quality-pass`: nothing typed and nothing to send again has no "Show" | "offers to drop a lone refusal with nothing typed, never to show an empty line", same file, `expect(screen.queryByRole('button', { name: 'Show' })).toBeNull();` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git log --stat a33eb7fbc2fa13879439d0f810933e2341620027..HEAD` lists only `apps/pragma/site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |

## Blocking findings

- A05 and D07 — One defect. Saving the transition note from B to A erases the unsaved note from A to B, with its words and its "Send again". No test has two rows with the same identifiers in another order. Introduced: this branch, by `cc7ec2329`. Fix size: one file, and its test.

## Non-blocking findings

- A09 — The refusal of a clip or of a gear item stays after its composition or its session is deleted.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The sort of A05 is there for the scores, whose body and path may give the same identifiers in another order. Red probe without it: "a refused score is cleared" and "a score is typed over a refused clearing" fail. So removing it alone breaks D04.
- The vote card now gives every mostly vertical swipe to the page, on tall phones too. The three-point zone is at the top right. Does a finger that starts upwards then turns right still reach it on a real phone? No phone was tried here.
- The commit message says a longer word than "Show" made a page that fitted scroll. That is a layout measure, and it was not run again here.

## Verdict: FAIL
