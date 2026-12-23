# Technical validation — Friends play Archipel, an original island-settling board game, on their phones

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-knuth-c5cowa
- Base: 305f6fcee70beed82b3b9fa656da448298b9802f
- Run at: 2026-12-23T04:35:30+00:00
- Round: 1
- Reviewed: 78a85bdb485c5e5157876eb8eb63281be99eb524
- Touched workspaces: `@borso-app/archipel`

One blocking finding. Confirmé and Expert bots now accept a trade that lets the leader win on the same turn, where the spec says a bot never does. The base refused that offer at both levels.

The branch holds three commits on a feature already on the base: the port drawn over the pirate and over a chosen hex, the port kept whole beside a chosen land hex, and the four bot levels made stronger. This report walks the spec sentences those commits touch. The rest of the spec was validated in earlier reports of this folder and no file of it moved.

3 use cases routed to /visual-validation; out of scope for this report. They are how the coin reads over the pirate, how it reads over the gold ring and the lifted tile, and the brown of the ore card.

Paths are under `apps/archipel/` unless they start elsewhere. Probe files were deleted before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q.O.D. "How is a port drawn?" | The coin and rate "are drawn over the pirate" when he stands on the port's hex | site/src/components/organisms/BoardDrawing.tsx:159, board-marks.core.ts, `isPortCrossed` | `const isBlockerHere = blockers.some(({ address }) => keyOfAddress(address) === key);` and `{crossedPorts.map((port) => (<PortCoin …/>))}` after `upright.map` | PASS |
| A02 | Same | "and over a chosen hex, its own or one beside it" | board-marks.core.ts, `isPortCrossed` | `isChosen && Math.hypot(centre.x - sea.x, centre.y - sea.y) < HEX_RADIUS * RADII_A_CHOSEN_TILE_REACHES`, with a reach of 2 radii, between the neighbour at 1.73 and the next hex at 3 | PASS |
| A03 | Same | "a wake to each of the two corners it serves, each marked by a dot" | BoardDrawing.tsx:121, site/src/components/atoms/PortCornerDots.tsx | `{ports.map((port) => (<PortCornerDots key={port.tile} port={port} />))}`, drawn for every port and before the pieces | PASS |
| A04 | Q.O.D. "How warm is the board?" | "the ore card takes the brown of its tile" | site/src/styles/tokens.css:77 and :164 | `--color-tile-ore: #96857c;` and `--color-card-ore: #9a867b;`. The spec sentence is new, the colour was on the base | PASS |
| A05 | Edge case, a bot answers a trade | "never gives a trade that lets the partner win" | api/src/bots/bot-policy.core.ts:61 and :68, bot-trade.core.ts:47-51 | **Failing case**, run through `decideBotAction` and the reducer. Point target 5. Seat 1 plays its turn with 2 points, two settlements, four roads in a line and `{ wood: 2, brick: 1, wheat: 2, ore: 2 }`. It offers 1 wood for 1 ore to seat 0, a bot with 1 point and `{ ore: 2, brick: 1, wheat: 1, wool: 1 }`. Confirmé and Expert accept in all three styles. Seat 1 confirms, builds a city (+1) and a fifth road (+2) and wins that turn. The only guard is `points + POINTS_FROM_TARGET_NEVER_HELPED >= view.settings.pointTarget`, with a value of 2, and a seat 3 points away can still win in one turn. On the base, `answerAsSolid` refused this offer (read, not run): seat 1 is the leader and is ahead, so `isFeedingTheLeader` is true. The branch deleted it. Amateur accepted before this branch too. Introduced: this branch for Confirmé and Expert, pre-existing for Amateur. Fix size: one file | FAIL (blocking) |
| A06 | Same | The rule also holds for a bot's own offers | bot-trade.core.ts, `isWorthConfirming` and `proposeOneOffer` | `if (isSeatNearTarget(view, partner)) return false;` and `.filter((other) => other !== seat && !isSeatNearTarget(view, other))`. New on this branch and an improvement. It shares the 2-point limit of A05 | PASS |
| A07 | Q.O.D. "How many bot levels?" and plan row "bots, four levels" | Confirmé is "greedy plus a weighted opening, a build plan and the points a move takes" | solid-bot.core.ts:64, expansion-value.core.ts, `projectSolidAction` | `return chooseHarvestOpening(view, draw) ?? chooseCasualMove(view, style, draw);` and `return addLongestRoadPoints(view, projected);` | PASS |
| A08 | Same | Expert has "a planned opening and a bounded search of its own turn" | expert-search.core.ts:205-218 | `return choosePlannedOpening(view, draw) ?? chooseCasualMove(view, style, draw);` and `findWinningMove(view, style) ?? playBuildingPhase(…)` | PASS |
| A09 | Result, "Bots … see what a human sees" | The new code reads the seat view only | opening.core.ts, point-gain.core.ts, expert-projection.core.ts | every export takes `view: SeatView` or a `BotPosition`. None imports `GameState` | PASS |
| A10 | Q.O.D. "What proves the rules and bots?" and plan row "proof" | No simulated-games gate in CI | bot-tournament.setup.ts, `knip.json` | `grep -n "tournament" apps/archipel/vitest.config.ts` prints nothing. The script is a knip entry only | PASS |
| A11 | Architectural choices, "The license notice ships with the port" | The ported file keeps its notice | greedy-value.core.ts:1 | `// SPDX-License-Identifier: MIT` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every changed `.ts` and `.tsx` file | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep` on the changed files | no match | PASS |
| B03 | Standards checklist: "a rule in an `INVARIANTS.md` [is] still true" | read against the code | "A bot of any level never accepts an offer from a seat two points from the target, so no trade it gives lets its partner win." at api/src/bots/INVARIANTS.md:33. The second half is false, by the case of A05. Introduced: pre-existing sentence, made false for Confirmé and Expert by this branch; Fix size: one line, with A05 | FAIL (non-blocking) |
| B04 | Standards checklist: "the reason on a disable comment is a claim about that line which a reader can check" | expert-search.core.ts:206 | `equivalent mutant, since a search out of reach of the target finds no win and only costs time` is false. Failing case: city expansion, seat 0 with 3 points and a target of 8, a city, a settlement, four roads, science at level 3, hand `{ wood: 1, brick: 1, wheat: 2, ore: 3, paper: 4 }`. `isWinInReach` is false, and `searchOwnTurn(view, 'merchant', 80)` returns 1000, a win: metropolis +2, longest road +2, city +1. `MOST_POINTS_IN_A_TURN = 4` is too low, so the invariant "only once the target is within the points one turn can bring" is false too. Expert still won that turn by its ordinary moves, and a probe over 24 bot games found no position where the skipped search held a win. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist: "each test named under a rule asserts that rule" | expert-search.core.test.ts:279 | INVARIANTS.md says "An Expert plays the development card a Confirmé would time before it searches." The code does the reverse, `findWinningMove(view, style) ?? playBuildingPhase(…)`, and `playBuildingPhase` is what plays the timed card. The test passes because its position holds no winning line. Introduced: pre-existing; Fix size: one line | FAIL (non-blocking) |
| B06 | Standards checklist: "a comment documents something the code cannot say" and is true | bot-tournament.setup.ts:8 | `Its arguments name the table, and a missing one is refused with the usage line.` Missing arguments take defaults, `[gamesWord = '400', seatsWord = '4', …]`. `bot-tournament.setup.ts abc` prints `beginner 0 \| casual 0 \| no winner 0` for each pair and exits 0, because only `games === 0` is refused and `Number('abc')` is not 0. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B07 | Standards checklist: "a file name says what the file holds" | bot-tournament.setup.ts | `docs/standards/01-naming.md` gives `.setup.ts` to "Wiring run once at start, such as i18n". This file is a measuring script run by hand. Introduced: this branch; Fix size: one file, plus the plan, the ADR and `knip.json` that name it | FAIL (non-blocking) |
| B08 | Standards checklist, the other `reviewer` bullets | changed source, `VOCABULARY.md` and `INVARIANTS.md` read against them | no finding. The *Opening* entry and the corrected *Shoreline* entry match the code | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 305f6fcee70beed82b3b9fa656da448298b9802f --coverage --reporter=verbose` | 0. 36 files, 591 tests, 100% coverage. All the bot test files, `Board.test.tsx`, `board-marks.core.test.ts` and `opened-boards.test.ts` are among them | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 305f6fcee70beed82b3b9fa656da448298b9802f --reporter=verbose` | 0. 9 files, 136 tests, `play.controller.test.ts` and `play.service.test.ts` included | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh 305f6fcee70beed82b3b9fa656da448298b9802f apps/archipel` | 0. 14 files, 1593 mutants, 1586 killed, 7 timed out, none survived, score 100 | PASS |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run typecheck` | 0 | PASS |
| C05 | @borso-app/archipel | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | The coin and rate are drawn over the pirate | `it('draws the port the pirate stands before over him, and every other port under the pieces')` at site/src/components/organisms/Board.test.tsx:201; `expect(listPortsDrawnAfter(document.querySelector('[data-figure=pirate]'))).toHaveLength(1);` | PASS |
| D02 | They are drawn over the port's own chosen hex | `it('lights the sea the pirate is sent to, with no tile lifted out of the water')` at Board.test.tsx:185; `expect(chosenPort).toBeDefined();` on the ports drawn after `[data-tile-mark=chosen]` | PASS |
| D03 | They are drawn over a chosen hex beside the port, and no further | `it('crosses the port of the chosen hex and those beside it, and none further away')` at site/src/components/organisms/board-marks.core.test.ts:205; `expect(crossed).toContain(port);`. And `it('reaches the row of hexes around the chosen one, and stops short of the next')` at :216; `expect(isPortCrossed(portAway(2 * HEX_RADIUS), marks, none)).toBe(false);` | PASS |
| D04 | The pirate keeps to one end of the port's hex, and the resource stays named | `it('stands the pirate clear of the coin and the rate of his port wherever the board is large enough, and keeps its resource')` at site/src/components/organisms/opened-boards.test.ts:139; `expect(isLargeEnough && Math.max(...hidden) >= READABLE_PIRATE.hiddenPixels).toBe(false);` | PASS |
| D05 | A bot never accepts a trade that lets the partner win | `it('refuses at every level an offer from a seat two points from the target, so no trade lets the partner win')` at api/src/bots/bot-policy.core.test.ts:130; `expect(decideBotAction(viewOf(nearWinner, 0), profile, SAME_DRAW)).toEqual(refuse);`. Its partner stands 1 point from the target. No test puts the partner 3 points away with a city and the longest road ready, so nothing fails on A05. The branch deleted the test of the leader refusal | FAIL (blocking) |
| D06 | A bot never confirms its own offer with a partner that close, nor offers to one | `describe('a partner two points from the target')` at api/src/bots/bot-trade.core.test.ts:202; `toEqual({ type: 'withdraw-trade', offer: 7 })` and `recipients: [1, 3]` | PASS |
| D07 | A bad counter-offer is not confirmed | `it('withdraws rather than confirm a counter-offer that breaks its city')` at bot-trade.core.test.ts:172; `toEqual({ type: 'withdraw-trade', offer: 7 })` | PASS |
| D08 | Confirmé decides better than Amateur, by decision fixtures | `it('opens on wheat and ore where an Amateur counts only the pips')` and `it('takes the longest road rather than settle one more corner')` at api/src/bots/solid-bot.core.test.ts:139 and :151; each asserts the Confirmé move, then the different Amateur move | PASS |
| D09 | Expert decides better than Confirmé, by decision fixtures | `it('opens on the resources it lacks where a Confirmé adds up the harvest')` at api/src/bots/expert-search.core.test.ts:294; `vertex: 2` for Expert and `vertex: 41` for Confirmé | PASS |
| D10 | Bots see what a human sees | `it('decides the same move whatever the hidden cards of the other seats hold')` at bot-policy.core.test.ts:199 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths | Does the diff write to a database? | No `*.service.ts`, `*.repository.ts` or `*.controller.ts` file is in the diff, and `grep -rn "insert(\|update(" api/src/bots` prints nothing | PASS |
| E02 | `joinedNetworks` (api/src/bots/bot-position.core.ts:44) and `measuredNetworks` (greedy-value.core.ts:139) | Per-process state | Both are `WeakMap` caches of a pure result, keyed by the identity of an immutable road list. A hit is checked against the ships, or against the seat, the buildings and the defenders. A cold instance computes the same value, so two instances cannot disagree. `it('follows it again when a rival building or a rival defender cuts it')` at greedy-value.core.test.ts:130 | PASS |

## Blocking findings

- A05 — Confirmé and Expert accept a trade from the leader, 3 points from the target, who then wins on that turn. The base refused it.
- D05 — no test covers a partner who can win from 3 points away, so A05 passes every gate.

## Non-blocking findings

- B03 — the invariant says no trade a bot gives lets its partner win, which A05 disproves.
- B04 — the reason on a Stryker disable is false: a turn can bring 5 points, more than `MOST_POINTS_IN_A_TURN`.
- B05 — an invariant says Expert plays its timed card before it searches, and the code searches first.
- B06 — the tournament script says it refuses a missing argument, but it uses a default, and `abc` games prints zeros with exit 0.
- B07 — the tournament script carries the `.setup.ts` suffix, which the naming table keeps for start-up wiring.

## Notes

- How far should the refusal of A05 reach? A 3-point limit closes the case shown. The probe of B04 shows a turn worth 5 points with the city expansion, so a fixed limit leaves some cases open. A test of what the partner could build with the cards received would follow the spec sentence. If the operator accepts a limit, the spec sentence should say so.
- The ADR says the leader refusal "brought nothing", 50.8 % of wins. That measures strength. It does not measure the spec sentence the rule partly held.
- The win rates in the ADR amendment were not reproduced. A run of 60 games a pair on the plain map gave Amateur 60 to 0 over Débutant, Confirmé 29 to 31 against Amateur, and Expert 39 to 21 over Confirmé. One standard error is about 6.5 points there, so it neither confirms nor contradicts the 56.4 % and 57.5 % of the table.
- Expert decision time was probed on one hand holding `swap-number-tokens`, with 147 listed moves: 112 ms at first, then about 50 ms. The hand of about 600 moves in the kaizen log was not rebuilt.
- The plan row "bot answers a trade" still names `trade-evaluation.core.ts` and `refuseTradeThatHandsTheWin`, which do not exist. Its self-check describes the partner one point from the target only.

## Verdict: FAIL
