# Technical validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/wonderful-ride-qsvrhg
- Base: fd7a6af980e146a4cf3f1cfc4e09b223381797fe
- Run at: 2026-12-27T04:06:00Z
- Round: 1
- Reviewed: f76a25c479222991236cd9863e8ab0bb45dbfc1d
- Touched workspaces: `@borso-app/archipel`

This is round 1 on the revision made since [the second round](./technical-validation-2026-12-26-2327.md), so the base is the SHA that round reviewed. It reads only `git diff fd7a6af980e146a4cf3f1cfc4e09b223381797fe..HEAD`: the fixes of the two visual validations, and the faster tests. The other rows of the spec stand in the earlier reports and are left out.

4 use cases routed to /visual-validation; out of scope for this report: the labels at 320 px, the look of the crown, the single panel of the form that names a group, and the whole-sea veil with live WebGL.

`S` is `apps/archipel/site/src`, `O` is `S/components/organisms`, `M` is `S/components/molecules` and `B` is `apps/archipel/browser`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 13, latest line of the log on the phone | The line reads whole, with the cards of each player | M/LogLine.tsx:43 and :98 | `isInOneLine ? 'min-w-18' : 'min-w-0'`, and the gain of a roll passes `isNamed={!isCompact} isInOneLine={isCompact}`. A gain shows no name in this line, so its 20 px face now holds 72 px. **Failing case, 320 x 568:** Hugo rolls 3 + 3 in the four-seat cities fixture with other seats gaining. The gains wrap to three rows, from y = 444 to 508, in a pill that runs from 454 to 498, so a face and a card are drawn outside it. **At 375 x 667:** 52 px of empty room separate each face from its cards, and the same roll takes two rows with the cards at the far edge. Measured over 4 fixtures and 10 rolls at 320, 375 and 390 px: 12 lines leave the pill, all at 320 px. With `min-w-18` kept to a named seat, 0 do | FAIL (blocking) |
| A02 | Behaviour 13, « Each line of the log names its player » | A closed build window and an expired offer name their seat | S/lib/named-seat.core.ts:12-16 | `case 'build-window-closed': return action.seat;` and `records.find(({ revision }) => revision === action.offer)` | PASS |
| A03 | Behaviour 13, in the replay | A seat taken over or taken back is named | S/lib/replay/replay-record.core.ts:93-94 | `const isAboutItsSeat = action.type === 'seat-taken-over' \|\| action.type === 'seat-resumed'; return isAboutItsSeat ? action.seat : selectNamedSeat(record, records);` | PASS |
| A04 | Behaviour 13, the strip above the board | The pause follows the reactions, off the ports | O/BoardTopStrip.tsx:63, O/BoardStage.tsx:111 | `{pause}` after the reactions button, fed by `isPaused ? <PauseChip … /> : null` | PASS |
| A05 | Behaviour 14 | After an absence the panel stays until it is pressed | S/lib/absence-panel.hook.ts:12-23, O/GameScreenSheets.tsx:42-54 | `isOpen: isAway \|\| kept !== null`, and `absence.answer(); if (isAway) resumeSeat.mutate();` | PASS |
| A06 | Behaviour 14, a press whose request fails | The summary of the turns played after that press is shown | S/lib/absence-panel.hook.ts:15 | `const isOver = !isAway && isAnswered;`, and nothing clears `isAnswered` when the request fails or a newer summary arrives. **Failing case:** the player presses « Reprendre ma place », the request fails, the robot plays on until the summary says 3 turns, then the clock gives the seat back. The panel closes by itself. Seen with a probe of the hook: `isOpen` goes from true with 3 turns to false. Non-blocking, because the player did press the panel once, and the spec does not say what a failed press does | FAIL (non-blocking) |
| A07 | Behaviour 12 and edge case, 24 characters on two lines | The name fits the open seat, and goes under the counts when it has no room beside them | S/lib/seat-strip.core.ts:51-60, S/lib/text-room.utils.ts:109-113 | `isLong && shape.seatCount >= PACKED_ROW ? 'open-over-name' : 'open'`, and `max(min(${whole}cqw, ${most}), min(${broken}cqw, ${READABLE_PIXELS}px))` | PASS |
| A08 | Edge case, a nickname in a line of the log | It is cut before the cards are | M/LogLine.tsx:106 and :141-144 | `isCompact ? 'shrink-0' : 'flex-wrap'` on the cards, `truncate` with `grow basis-auto` on the name | PASS |
| A09 | Behaviour 10, the panel lies over the log | It covers no seat, and hides the bank or the track only when they do not fit | O/TableSideColumn.tsx:53 and :59, O/BuildPanel.tsx:82 | The bank and the track sit in a `lg:flex-wrap lg:overflow-x-clip` column above the panel, itself `relative flex max-h-full min-h-0` | PASS |
| A10 | Behaviour 11, the player's own offer | The answers write whole names | M/OfferAnswerButton.tsx:51-53 | `wrap-anywhere` and ``fontSize: `max(${LEAST_NAME_SIZE}, ${fitFontInTwoLines(name, MOST_NAME_SIZE)})` `` | PASS |
| A11 | Behaviour 16, summary and replay | Their board is centred, since they hold no control | O/board-scene.hook.ts:57, O/board-opening.core.ts:66 | `const hasControls = viewer.kind !== 'replay';` and `if (!hasControls) return [];`. Both screens build a `{ kind: 'replay' }` viewer: O/history/FinalBoard.tsx:24 and O/replay/ReplayPlayer.tsx:53 | PASS |
| A12 | Behaviours 1 and 16, the look | The dimmed sea has no edge, a sheet shows no second panel, a taken colour keeps its hue, a long address does not scroll the profile, a wide name stays in the victory title | S/components/atoms/SeaVeil.tsx:8, SheetPanel.tsx:35, ColourBead.tsx:13, O/account/ProfilePanel.tsx:132, O/VictoryScreen.tsx:70 | `outline-[100vmax]`; `[--panel-edge:transparent]`; `isTaken ? X : Check`; `line-clamp-2`; `wrap-anywhere` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 86 changed .ts and .tsx files>` | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | `grep -nwE 'any\|as' <changed files>`, tests filtered out | Only `as const`, imports and one comment. `tsc --noEmit` prints nothing | PASS |
| B03 | Standards checklist, 01-naming: « a definition in a `VOCABULARY.md` … [is] still true » | read in full | « The strip over the top of the board: the menu, the clock, the reactions and the last dice. » at apps/archipel/VOCABULARY.md, *Board strip*. The strip now also holds the pause of a rush. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist, the other `reviewer` bullets | Each changed source file and `api/src/bots/INVARIANTS.md` | No finding. The two invariants whose tests moved name the files that now hold them | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed fd7a6af980e146a4cf3f1cfc4e09b223381797fe --coverage --reporter=verbose` (153 files, 2120 tests, among them absence-panel, named-seat, opened-boards, LogButton and whole-names; coverage 100 %) | 0 | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed fd7a6af980e146a4cf3f1cfc4e09b223381797fe --reporter=verbose`: « No test files found ». The `api/` diff holds only core tests, a test helper and `INVARIANTS.md`, so no e2e file depends on it | 0 | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser --reporter=verbose`, which CI runs at ci.yml:522: 1 failed, 250 passed. « shows the whole log line of every roll of a large game » at 375 x 667, B/board-size.browser.test.ts:328, `expected 0 to be greater than 0`. Run alone 5 times, it failed once more, at 1024 x 768. **Cause:** `show()` (B/browser-table.test-utils.ts:185-200) dropped its 100 ms wait in `1dfc16ab6` for two animation frames after the answer is read, and the table is not drawn yet by then. Measured on one roll that gives a card: the log held no gain in 78 of 80 reads right after `table.play()`, and held it in 80 of 80 reads made 100 ms later. With a wait of 150 ms put back in `show()`, 251 of 251 pass. **What it hides:** each step of that test reads the line of an earlier roll, and any check that measures right after `show()` or `play()` can read the screen before the change | 1 | FAIL (blocking) |
| C04 | @borso-app/archipel | Every `*.utils.ts` of `site/`, `api/` and `domain/` has its sibling test | 0 missing | PASS |

The machine was shared, with a load average of 9 to 12 on this run. The 78 of 80 does not depend on a rare slow frame.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 13. The latest line keeps the cards of a roll inside the pill, at 320 px as at 375 | B/board-size.browser.test.ts « shows the whole log line of every roll of a %s game » has no window of 320 px, and passes at 375 px on the code of A01. No test sees the 52 px hole or the cut at 320 px | FAIL (blocking) |
| D02 | 13. A closed build window names its seat | S/lib/named-seat.core.test.ts:25, `expect(selectNamedSeat({ ...closed, actor: { kind: 'clock' } }, [])).toBe(2)` | PASS |
| D03 | 13. An expired offer names its seat | S/lib/named-seat.core.test.ts:30, `expect(projectLog([other, offered, expired], [])[0]?.seat).toBe(1)` | PASS |
| D04 | 13. The replay names the seat of a takeover, a return and a closed window | S/lib/replay/replay-record.core.test.ts:75, `.seat).toBe(2)` for each of the three events | PASS |
| D05 | 13. The pause follows the reactions | O/BoardTopStrip.test.tsx:55, `expect(reactions.nextElementSibling?.hasAttribute('data-pause')).toBe(true)` | PASS |
| D06 | 13. A theft between two long names stays on one line | O/LogButton.test.tsx:151, `expect(parts?.className).toBe('contents')` and `expect(victim?.className).not.toContain('max-w')` | PASS |
| D07 | 14. The panel stays once the clock gave the seat back, until it is pressed | O/GameScreen.test.tsx:257, `expect(isOffered()).toBe(true)`, then false with `expect(fetchStub).not.toHaveBeenCalled()`; S/lib/absence-panel.hook.test.tsx:50, `toMatchObject({ isOpen: true, summary: later })` | PASS |
| D08 | 12. A long name goes under the counts from four seats | O/SeatStrip.test.tsx:195, `expect(isNameUnder(1)).toBe(true)`, and false with three | PASS |
| D09 | Edge: 24 characters on two lines | S/lib/text-room.utils.test.ts:103-112, `expect(broken).toBeCloseTo(brokenEms, 3)` | PASS |
| D10 | 12. The badge of a seat never covers its name | B/short-table.browser.test.ts:93, `for (const seat of narrow) expect(seat.faults).toEqual([])`, whose faults hold « status over name » | PASS |
| D11 | 10. The build panel covers no seat, and leaves the bank when it fits | B/short-table.browser.test.ts:160, `expect(await listCoveredBySideOf(table.page)).toEqual([])`, and :148, `expect(bank.y + bank.height).toBeLessThanOrEqual(panel.y)` | PASS |
| D12 | 11. An offer writes whole names, its proposer's and its answers' | O/GameDock.test.tsx:153, `expect(party?.textContent).toBe('Capitaine Barbe-Rousse B')`; M/whole-names.test.tsx:69, « wraps and is never cut on the answer to an offer » | PASS |
| D13 | 16. The board of a finished game is centred | O/board-scene.hook.test.tsx:66, `expect(result.current.controls).toEqual([])`; O/board-opening.core.test.ts:147, `toEqual({ ...BOUNDS, top: -0.5, height: 3 })` | PASS |
| D14 | 16. A taken colour is crossed out in its own colour | M/ColourChoice.test.tsx:10, `expect(taken.querySelector('[data-taken] .lucide-x')).not.toBeNull()` | PASS |
| D15 | 16. The crown shows above a person | O/VictoryScreen.test.tsx:83, `expect(middle + … - radius).toBeGreaterThanOrEqual(middle)` | PASS |
| D16 | 1. The dimmed sea has no line, and a sheet no second panel | B/short-table.browser.test.ts:129, `expect(await measureVeilSeam(table.page)).toBeLessThanOrEqual(LARGEST_SEAM)`, and :107, `expect(await listRaisedPanels(table.page)).toEqual([])` | PASS |
| D17 | 16. The profile holds the longest address | B/short-phone.test-utils.ts:115, « a profile with the longest address », walked by « shows whole, with two rows or more of a list that scrolls » | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | `git diff --stat fd7a6af980e146a4cf3f1cfc4e09b223381797fe..HEAD -- apps/archipel/api apps/archipel/domain infra packages pnpm-lock.yaml` lists only `INVARIANTS.md`, three core test files and one test helper, all under `api/src/bots/` | PASS |

## Blocking findings

- A01 — On the phone, the latest line of the log opens a 52 px hole between a player's face and the cards they gained, and at 320 px the cards leave the pill. `min-w-18` is meant for a named seat only.
- C03 — The browser suite fails at random, because `show()` returns before the table is drawn. Its checks can read the previous screen.
- D01 — No test sees the defect of A01.

## Non-blocking findings

- A06 — After a press on « Reprendre ma place » whose request failed, the panel later closes by itself on a summary the player has not read.
- B03 — The glossary entry *Board strip* does not name the pause.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- `docs/features/archipel/screens-fit/spec/spec.md:117` now says the answers to an offer cut a name « only when both [lines] are full ». `OfferAnswerButton.tsx` holds no line clamp, and its test says the name is never cut, so a longer name should take a third line. This is read from the code, not seen on a screen. Which of the two is meant?
- The commit `1dfc16ab6` says « No check is dropped ». C03 shows that the checks made right after `show()` lost the wait they relied on.
- The probes of A01, A06 and C03 were run in this worktree and removed. `LogLine.tsx` and `browser-table.test-utils.ts` were put back as committed.

## Verdict: FAIL
