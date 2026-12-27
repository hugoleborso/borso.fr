# Technical validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/wonderful-ride-qsvrhg
- Base: dfddd10664d9492e52167e951f69dcd2393af046
- Run at: 2026-12-27T07:30:00Z
- Round: 1
- Reviewed: 72a3d7c2c3339ac636d0ed984c3309c1190c34f2
- Touched workspaces: `@borso-app/archipel`

This is round 1 of the revision made since [the report of 06:12](./technical-validation-2026-12-27-0612.md), which passed. It reads commit `23e01c4db`, and the section *Decided after the go* of the spec with its correction in `72a3d7c2c`. The other rows of the spec stand in the earlier reports and are left out. The report of 06:12 has no FAIL row, and no commit since dismisses a finding. The plan does not hold the new section, so its files are taken from the diff.

0 use cases of this diff routed to /visual-validation; out of scope for this report.

`S` is `apps/archipel/site/src`, `M` is `S/components/molecules`, `O` is `S/components/organisms` and `B` is `apps/archipel/browser`.

The probe of the seats was a copy of the new browser tests, removed before this report. It drew 18 rows of counts from 2 to 20 points and 0 to 44 cards, for 2 to 6 seats, at 320, 340, 359, 360, 361, 412 and 430 px. Each row was drawn in a rush and with each seat open in turn. It ran the four hard names on the same rows, for 4 to 6 seats.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Decided after the go | spec amended after the plan; files taken from the diff | spec.md, *Decided after the go* | Five decisions, rows A02 to A07 | PASS |
| A02 | Decided, row 2 | « All closed seats of a row share one layout, picked by the widest » | O/SeatStrip.tsx:62, :84 and :100, S/lib/seat-strip.core.ts:92 and :111 | `const sharing = isNamed ? [panel] : closed;`, `room={selectCountsRoom(sharing, look, isCrowded)}`, `TIGHTEST_FIRST.find((cards) => row.includes(cards)) ?? 'room'`. In the probe the size and height of the faces, the font and baseline of the counts and the card icon are the same in every closed seat, and no part spills or covers another | PASS |
| A03 | Decided, row 1 | A gold crown stands above the winner's disc | O/VictoryScreen.tsx:63-66 | `<GameIcon concept="ui.winner" size={CROWN_SIZE} className="text-sun absolute inset-0" />`, then `<SeatFace colour={winner.colour} …/>`. No line of it changed since the last report | PASS |
| A04 | Decided, row 3 | The cards of the latest log line shrink to the room left | M/LogLine.tsx:179 and :151 | `isCompact && !isRefusal && !isBetweenSeats ? fitLine(parts) : null`, `style={{ flexBasis: room }}`. No line of it changed since the last report, which probed it | PASS |
| A05 | Decided, row 4 | After a reload the latest roll shows its dice without the cards, « as before this feature » | S/lib/game-cache.core.ts, `receiveAnswer` and `measureRollHarvest` | `if (after.revision !== before.revision + 1) return null;` and `cache === undefined ? null : keepHarvest(…)`. `origin/main` holds the same two lines | PASS |
| A06 | Decided, row 4 | « use case 16 keeps contents unchanged » | spec.md, use case 16 | Use case 16 opens « Every other screen of the app (lobby, creation, …) », so it does not rule the log of the game screen. Use case 17 does. The first half of the reason is true and carries the decision alone. Fix size: one line | FAIL (non-blocking) |
| A07 | Decided, row 5 | With six seats, sea and cities at 720 px high, the bank hides while the build panel is open | O/TableSideColumn.tsx, `lg:flex-col lg:flex-wrap lg:overflow-x-clip` | Probe at 1280 x 720: the bank is drawn at x 924 before, wraps to x 1628 outside its clipped box while the panel is open, and is back at x 924 once Escape closes it. At 800 px high it never moves | PASS |
| A08 | Behaviour 12, the open seat and its ring | The ring of the open seat stays clear of both neighbours | M/SeatTile.tsx:63 and :189 | `'mx-px first:ml-0 last:mr-0 narrow:mx-[3px]'`. In the probe at least 1 px stays between the ring and each neighbour | PASS |
| A09 | Behaviour 12, « opens with its whole name », and the edge of 24 characters | The badge stays clear of the name, which takes two lines at most and breaks after its hyphen | M/SeatTile.tsx:39-40, S/lib/text-room.utils.ts:114 | `'[--status-drop:3px] [--status-side:-0.125rem] [zoom:0.72]'`, `if (wholeEms < brokenEms * LEAST_GAIN_OF_A_CUT) return whole;`. The four names pass in the probe | PASS |
| A10 | Behaviour 17, the pause of a rush | The disc of the player who moves the robber stands at mid-height | O/BoardStage.tsx:71 | `<span className="flex" data-testid="blocker-mover">` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware` on `B`, `M` and the changed files of `O` and `S/lib`, and `pnpm --filter @borso-app/archipel run typecheck` | The linter exits 0. The type check prints no error | PASS |
| B02 | Type assertions and `any` | `grep -nwE 'any\|as'` on the nine changed sources and browser files | Only `as const`, `expect.any` and a word of a message | PASS |
| B03 | Standards checklist, every `reviewer` bullet | `SeatTile.tsx`, `SeatStrip.tsx`, `BoardStage.tsx`, `seat-strip.core.ts` and `text-room.utils.ts` read in full against each bullet and the blueprints they name | No finding. The entries *Row of seats*, *Board strip* and *Harvest* of `VOCABULARY.md`, which the commit does not change, are still true. The new disable comments give a reason a reader can check | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed dfddd10664d9492e52167e951f69dcd2393af046 --coverage --reporter=verbose` (34 files, 660 tests; coverage 100 % on `seat-strip.core.ts` and `text-room.utils.ts`) | 0 | PASS |
| C02 | @borso-app/archipel | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser board-size table-content --reporter=verbose`, alone among this agent's commands (2 files, 285 tests) | 0 | PASS |
| C04 | @borso-app/archipel | Every `*.utils.ts` has its sibling test: 0 missing | 0 | PASS |

`scripts/pre-push-passed.sh` printed no gate for this commit and exited 1, so every run above is this agent's own.

## D. Test coverage of spec

Two red probes ran the new browser tests on altered sources, put back since. With each seat fitted to its own counts and the disc of the pause no longer in a flex box, 24 of 84 fail. With the room for the ring, the place of the badge and the 12 px name undone, 42 of 84 fail.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Decided, row 2, one layout for the closed seats | B/table-content.browser.test.ts:446 « draw %s players as one row, whatever the counts of each, with clean room around the open one », `expect(layouts).toEqual(layouts.map(() => layouts[0]))` at :459 | PASS |
| D02 | Decided, row 2, the widest picks it | S/lib/seat-strip.core.test.ts:179 « gives every seat of %j under its face the layout of the widest », `expect(room).toMatchObject({ points, cards, isPacked })`, and O/SeatStrip.test.tsx:213, `expect(listCardSizes()).toEqual(['8', '12', '8', '8', '8', '8'])` | PASS |
| D03 | Decided, row 1, the crown above the disc | O/VictoryScreen.test.tsx:83 « keeps the crown whole above the disc of a person », `expect(middle + Number.parseFloat(face.style.top) - radius).toBeGreaterThanOrEqual(middle)` | PASS |
| D04 | Decided, row 3, the cards shrink and none is hidden | B/board-size.browser.test.ts:401 « holds a roll of $name inside its pill », `expect(line).toMatchObject({ faults: [], cards, faces: 5 })` | PASS |
| D05 | Decided, row 4, no cards after a reload | S/lib/game-cache.core.test.ts:351 « keeps the last harvest through the views that follow, and starts an empty cache with none », `expect(receiveAnswer(undefined, makeAnswer(1)).harvest).toBeNull()` at :381 | PASS |
| D06 | Decided, row 5, the bank gives its place to the panel | B/short-table.browser.test.ts « opens the pieces to build under the seats, over no part of one », at 1280 x 720 with six seats, `expect(await listCoveredBySideOf(table.page)).toEqual([])`, which reads the seats and the bank | PASS |
| D07 | 12. The ring clear of the neighbours | The test of D01, `expect(Math.min(...gaps)).toBeGreaterThanOrEqual(LEAST_CLEAN_GAP)` at :470 | PASS |
| D08 | 12 and edge of 24 characters, two lines and the badge clear | B/table-content.browser.test.ts:480 « hold the badge of the open one clear of $name, on two lines at most and cut at its hyphen », `expect(isClear).toBe(true)` at :492 and `expect(open?.nameLines.join('\|')).toMatch(lines)` at :493 | PASS |
| D09 | 17. The disc of the pause at mid-height | B/board-size.browser.test.ts « … the pause at mid-height, with $name », `expect(parts.drawnInThePause).toBe(paused)` at :482 and `expect(parts.farthestOffCentre).toBeLessThanOrEqual(MOST_OFF_CENTRE)` at :483 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the revision write to a database or keep state on the server? | `git diff --stat dfddd1066..HEAD` lists files of `B`, `S` and `docs/` only, none of `api/` or `domain/` | PASS |

## Blocking findings

None.

## Non-blocking findings

- A06 — the reason of the decision on a reloaded roll names use case 16, which covers the other screens. The one for the game screen is use case 17.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The note of the report of 06:12 on 8 points with 0 or 20 cards is settled. Both are in the probe, and neither crosses a rounded corner now that the test measures the digits in their own font.
- `pnpm run test:mutation` was not run, as the session runs it.
- The probe files were removed and the altered sources put back. `git status` was empty before this report.

## Verdict: PASS
