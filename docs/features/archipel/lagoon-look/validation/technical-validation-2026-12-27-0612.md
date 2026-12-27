# Technical validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/wonderful-ride-qsvrhg
- Base: 03b13ee30dfda369c4e015861d9f54a0627b2609
- Run at: 2026-12-27T06:27:00Z
- Round: 1
- Reviewed: dfddd10664d9492e52167e951f69dcd2393af046
- Touched workspaces: `@borso-app/archipel`

This is round 1 of the revision made since [the report of 04:55](./technical-validation-2026-12-27-0455.md), which passed. It reads commit `537c2f0e2` and the seams of the two merges of `origin/main`, `0280fd0c7` and `dfddd1066`. The other rows of the spec stand in the earlier reports and are left out. What `main` brought by itself is out of scope. The report of 04:55 has no FAIL row, and no commit since dismisses a finding.

0 use cases of this diff routed to /visual-validation; out of scope for this report.

`S` is `apps/archipel/site/src`, `M` is `S/components/molecules`, `O` is `S/components/organisms` and `B` is `apps/archipel/browser`. The probes were extra browser tests, removed before this report. They ran at 320, 340, 359, 360, 361, 412 and 430 px, on each side of the `narrow` limit of 360 px.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 13, the wide log button « shows the latest line, name included » | The widest line a roll, a discard or an offer can give stays inside the button | S/lib/log-line.core.ts:114-133, M/LogLine.tsx:179 and :151 | `isCompact && !isRefusal && !isBetweenSeats ? fitLine(parts) : null`, `style={{ flexBasis: room }}`. Probe of 98 random rolls of 2 to 30 cards, the 2 widest rolls, the widest discard and 5 offers at each of the 7 widths: 0 part leaves the pill or covers another, and the smallest card is 10.5 px | PASS |
| A02 | Edge: a long nickname « is cut with an ellipsis before the cards are » | The name gives way first, and keeps 48 px | M/LogLine.tsx, the name's classes | `'min-w-12': isCompact`, `'shrink-999': isCompact && !isBetweenSeats`. The least width of the name of 23 characters is 48 px in every probe above | PASS |
| A03 | Behaviour 13, a line between two seats | A theft still draws whole, though its cards now take their size from the line | M/LogLine.tsx:226-234 | `isSmall ? 'text-[1.25rem]' : 'text-[1.625rem]'`. Probe of a theft at 320, 360 and 375 px: no fault, card of 26 px | PASS |
| A04 | Behaviour 13, the menu, the clock, the reactions and the dice above the board | The strip holds the longest clock or the pause beside three dice | O/BoardTopStrip.tsx:31-38, M/TurnClock.tsx:12, O/BoardStage.tsx:63 | `'w-2 shrink-99 lg:w-2.5'`, and `min-w-0` on both pills. Probe of the 4 contents at the 7 widths: every gap is 5 px or more, the least padding of a pill is 4.4 px, and nothing passes the right edge | PASS |
| A05 | Behaviour 12, a closed seat shows « colour, points and cards » | The points take the room the cards leave | S/lib/seat-strip.core.ts:98-112, M/SeatTile.tsx | `(100cqw - ${taken}px) / ${pointEms}`. Probe of 30 pairs of counts, for 3 to 6 seats, in a classic game and in a rush, at the 7 widths: no part spills out, no part covers another, and no badge covers a count. See the first note for the rounded corner | PASS |
| A06 | Behaviour 15, the offer bar of a rush | Its cards keep their 26 px | O/rush/RushOfferBar.tsx:23 | `text-[1.625rem]`, with `size-[1em]` in M/LogCards.tsx | PASS |
| A07 | Behaviour 13, a refused action shows its sentence; seam of the merge | `useRefusedSend` keeps the branch's `onRefused` and main's `useSettledValue` | S/lib/refused-send.hook.ts:29 and :32 | `onRefused: () => void,` and `= useSettledValue(0, REFUSAL_SHOWN_MILLISECONDS)`, then `onRefused();` before the note and `settleLater(id);` after it. `GameScreen.tsx:73` passes the callback | PASS |
| A08 | Behaviour 14, the summary of an absence; seam of the merge | The broadcast keeps the branch's log of the game, and the event keeps main's `play.records` | apps/archipel/api/src/play/commit-announcement.service.ts:33 and :44 | `describePlayedLog(committed.loaded)` and `'play.records': fresh.map(…)` | PASS |
| A09 | Seams of the merges | Nothing was changed by hand beyond the one conflict | `0280fd0c7`, `dfddd1066` | `git show --cc` prints one hunk, A07's, for the first, and none for the second. `git show --remerge-diff` prints nothing for either | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware` on the 22 changed or merged `.ts` and `.tsx` files, and `pnpm --filter @borso-app/archipel run typecheck` | exit 0 twice, nothing printed by the linter | PASS |
| B02 | Type assertions and `any` | `grep -nwE 'any\|as'` on the same files | Only `as const`, `expect.any` and words of messages | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The 9 source files of the commit, the 2 merged ones and `VOCABULARY.md`, read against each bullet and the blueprints they name | No finding. The entries *Row of seats*, *Board strip*, *Harvest* and *Deadline* are true of the merged code | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 03b13ee30dfda369c4e015861d9f54a0627b2609 --coverage --reporter=verbose` (27 files, 546 tests, `log-line.core`, `seat-strip.core`, `SeatStrip`, `BoardTopStrip`, `LogButton` and `refused-send.hook` among them; coverage 100 %) | 0 | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 03b13ee30dfda369c4e015861d9f54a0627b2609 --reporter=verbose` (12 files, 152 tests, `play.controller` and `socket.service` among them) | 0 | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser board-size table-content short-table --reporter=verbose`, alone among this agent's commands (3 files, 248 tests: 141, 84 and 23) | 0 | PASS |
| C04 | @borso-app/archipel | Every `*.utils.ts` has its sibling test: 0 missing | 0 | PASS |

`scripts/pre-push-passed.sh` printed no gate for this commit and exited 1, so every run above is this agent's own.

## D. Test coverage of spec

The new browser tests were also run on the 9 source files as they were before the commit. 37 of the 60 fail there, in each of the three groups below.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 13. The latest line stays whole for the widest rolls | B/board-size.browser.test.ts:400 « holds a roll of $name inside its pill », `expect(line).toMatchObject({ faults: [], cards, faces: 5 })` | PASS |
| D02 | 13. The latest line stays whole for the widest discard | B/board-size.browser.test.ts:412 « holds two cards of each kind put back inside its pill », `expect(line).toMatchObject({ faults: [], cards: 16 })` | PASS |
| D03 | Edge: a long nickname is cut before the cards | The test of D01, `expect(line.nameWidth).toBeGreaterThanOrEqual(LEAST_NAME_WIDTH)` with every card counted | PASS |
| D04 | 13. The strip holds the clock, the pause and the dice apart | B/board-size.browser.test.ts:436, `expect(parts.leastGap).toBeGreaterThanOrEqual(LEAST_GAP)` | PASS |
| D05 | Edge: each button of the strip has a touch area of 44 px | The same test, `expect(missed).toEqual([])` | PASS |
| D06 | 12. A closed seat shows its points and cards whole | B/table-content.browser.test.ts:327 « the seats on a phone of $width px », `expect(seat).toMatchObject({ isInside: true, faults: [], cards: countCards(hand) })` at line 347 | PASS |
| D07 | 13. A refused action, after the merge | S/lib/refused-send.hook.test.tsx, « shows a refusal live, then clears it once its time runs out, and keeps it in the list », `expect(onRefused).toHaveBeenCalledOnce()` and `expect(readText('live')).toBe('none')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in scope | Does the commit or a seam write to a database or keep state on the server? | `git diff --stat 0280fd0c7 537c2f0e2 -- apps/archipel/api apps/archipel/domain infra packages` prints nothing. The one merged API file, `commit-announcement.service.ts`, announces a commit already made. It has no `insert(`, `update(`, `delete(`, `transaction(` nor module-level variable | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Should `WIDEST_COUNTS` in `B/table-content.browser.test.ts` also hold 8 points with 0 cards, and 8 points with 20 cards? The test's own rule « digits past the rounded corners » reports both. The first does in a classic game of 5 or 6 seats at every probed width, the second in a rush of 3 or 4 seats below 360 px. In a game of 6 the corner of the rectangle around the 8 passes the rounded corner by 0.36 px at 320 px and by 0.02 px at 375 px. The digit is itself round, and nothing is seen outside the tile on the capture, so it is no defect of the screen. The excess of the second case was not measured in pixels.
- The probe files were removed and the 9 source files put back. `git status` was empty before this report.

## Verdict: PASS
