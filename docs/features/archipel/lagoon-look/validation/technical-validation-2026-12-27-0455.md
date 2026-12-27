# Technical validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/wonderful-ride-qsvrhg
- Base: fd7a6af980e146a4cf3f1cfc4e09b223381797fe
- Run at: 2026-12-27T04:56:35Z
- Round: 2
- Reviewed: 03b13ee30dfda369c4e015861d9f54a0627b2609
- Touched workspaces: `@borso-app/archipel`

This is round 2 of [the report of 03:38](./technical-validation-2026-12-27-0338.md). It reads only `git diff f76a25c479222991236cd9863e8ab0bb45dbfc1d..HEAD` and settles that report's five FAIL rows. The other rows of the spec stand in the earlier reports and are left out. No commit since the reviewed SHA dismisses a finding.

0 use cases of this diff routed to /visual-validation; out of scope for this report.

The two defects the visual validation of 03:38 found, D18 and D19 there, are fixed in the same commit. Their code is new to this review, so they have rows in A and D.

`S` is `apps/archipel/site/src`, `M` is `S/components/molecules` and `B` is `apps/archipel/browser`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 12, a closed seat shows « colour, points and cards » | The badge of a player's state leaves the icon of the cards clear | M/SeatTile.tsx:41 and :92 | `beside: '[--status-drop:-0.25rem] [--status-side:0rem]'`, read by `right-(--status-side,-0.25rem)`. Probe with a sent offer in a cities game of 4, 5 and 6 seats at 320, 360, 375, 390, 430 and 667 px: every seat but one's own has a badge, and 0 of the 18 tables has a fault | PASS |
| A02 | Behaviour 13, the strip above the board | At 320 px the button of the reactions leaves the first die clear | M/TurnClock.tsx:12 | `pr-3.5 pl-[11px] narrow:pr-2.5 narrow:pl-2` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, the hole in the latest line of the log, and the cards out of the pill at 320 px | `03b13ee30` M/LogLine.tsx:46, `isNamed && isInOneLine ? 'min-w-18' : 'min-w-0'`. Probe of 10 rolls in each of the 5 fixtures at 320, 375 and 390 px: 27 of the 50 lines of each width hold a gain, and 0 leaves the pill | PASS |
| R02 | A06, the panel that closed on an unread summary after a failed press | `03b13ee30` S/lib/absence-panel.hook.ts:16-19, `if (isNews) { setKept(current); setIsAnswered(false); }`. Test at S/lib/absence-panel.hook.test.tsx:72. It fails on the old hook: `expected { isOpen: false, summary: null, …(1) } to match object { isOpen: true, … }` | PASS |
| R03 | B03, the glossary entry *Board strip* | `03b13ee30` apps/archipel/VOCABULARY.md:1160, « the menu, the clock, the reactions, the pause of a rush and the last dice » | PASS |
| R04 | C03, the browser tests that read the screen before the change | `03b13ee30` B/browser-table.test-utils.ts:172-182. `show()` waits for `[data-revision="${next.revision}"]`, then for `[data-roll-hold]` to be detached, then for stillness. `S/components/organisms/GameScreen.tsx:160-161` draws the revision and the roll hold in one commit, so the second wait cannot pass before the hold exists. Probe of 150 rolls: the line read right after `play()` equals the line read 300 ms later 150 times of 150, where the report of 03:38 measured 78 stale reads of 80. The full suite passed twice, 268 of 268, and the 41 tests of the log line, the strip and the badges passed three more times | PASS |
| R05 | D01, no test saw A01 | `03b13ee30` B/board-size.browser.test.ts:354 and :374, now at 320 px too, `expect(Math.max(...gaps)).toBeLessThanOrEqual(WIDEST_FACE_GAP)`. With the old `LogLine.tsx` put back, its 15 phone cases fail: `expected 56 to be less than or equal to 8`, or a cut line at 320 px | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 12 changed .ts and .tsx files>` | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | `grep -nwE 'any\|as' <the 12 changed files>` | Only `as const`, `import * as`, `expect.any` and one word of a message. `tsc --noEmit` exits 0 | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The 6 changed source files and `VOCABULARY.md`, read against each bullet | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed f76a25c479222991236cd9863e8ab0bb45dbfc1d --coverage --reporter=verbose` (19 files, 413 tests, absence-panel among them). The coverage table is empty, because the gate reads `core`, `utils`, `adapter` and `schema` files and the diff changes none | 0 | PASS |
| C02 | @borso-app/archipel | e2e not run: no api/ or domain/ file changed | – | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser --reporter=verbose`, alone among this agent's commands, twice on the reviewed code: 6 files, 268 tests passed each time. The load average went from 4 to 9 | 0 | PASS |
| C04 | @borso-app/archipel | Every `*.utils.ts` of `site/`, `api/` and `domain/` has its sibling test: 0 missing | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 12. The badge of a closed seat leaves the cards clear | B/short-table.browser.test.ts:105 « keeps the state of each of four players off their cards at $width px », `for (const seat of seats) expect(seat.faults).toEqual([])`. Its 4 widths fail with the old `SeatTile.tsx` | PASS |
| D02 | 13. The reactions button leaves the first die clear | B/board-size.browser.test.ts:385 and :415, `expect(dice.x - last.x - last.width).toBeGreaterThanOrEqual(LEAST_DICE_GAP)`. The cities game at 320 px fails with the old `TurnClock.tsx`: `expected 0 to be greater than or equal to 5` | PASS |
| D03 | Edge: each button of the strip has a touch area of 44 px | The same test, `expect(missed).toEqual([])`, which now also shows the clock and the dice, at 320 x 568 and 667 x 375 too | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | `git diff --stat f76a25c479222991236cd9863e8ab0bb45dbfc1d..HEAD` lists no file under `apps/archipel/api`, `apps/archipel/domain`, `infra` or `packages` | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The question of the report of 03:38 on the answers to an offer is settled. `docs/features/archipel/screens-fit/spec/spec.md:117` now says a name takes « one more [line] rather than cut it », and `M/OfferAnswerButton.tsx` clamps no line.
- The test of D01 is about four players and sits in the group « a table of six on the smallest phone in Safari ». Should it have its own group, so its full name is true?
- One more full browser run ended with 20 failures and is not counted in C03. This agent's red probe was still in place, because the command that removed it had been refused. The 20 are the ones the probe is meant to cause. The four files were then put back as committed, `git status` was empty, and the second counted run followed.
- The probe file was removed.

## Verdict: PASS
