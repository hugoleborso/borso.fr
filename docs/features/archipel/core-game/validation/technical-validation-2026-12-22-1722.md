# Technical validation — Friends play Archipel, an original island-settling board game, on their phones

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/festive-knuth-c5cowa
- Base: 2c2503630291a9e2dfb961fb82444fc296893fcb
- Run at: 2026-12-22T17:51:47+00:00
- Round: 2
- Reviewed: 007170adc49265d78e1e305bd55a59e68f3552e4
- Touched workspaces: `@borso-app/archipel`

No blocking defect. The two blocking defects of the previous report, two seats for one account and picks lost in a rush, are fixed.

This round reads the diff since the SHA the previous report reviewed, which is also the base. That report is itself marked round 2, so this is a third reading of the branch. The fix commits carry new scope, so categories A and D also cover it: a rival's knight on a road, the opening of the whole board, the ports drawn as one object, the counter-offer cards, the player's own awards, the planning tiles and the word "Chevalier". No commit was merged from `main` above the base.

4 use cases routed to /visual-validation; out of scope for this report. They are the look of the port coin with its rate, the piece at the edge of the board, the fit of the own block with three awards, and the counter-offer cards at 375 px.

Paths are under `apps/archipel/` unless they start elsewhere. The one source probe was restored before this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q.O.D. rival's knight | "A rival's knight on a corner, active or not, stops a road or a ship there" | domain/rules/placement.core.ts:60 | `if (listRivalDefenderVertices(state, seat).includes(end)) return false;`, with no filter on `isActive` | PASS |
| A02 | Q.O.D. rival's knight | "and cuts the longest road" | domain/rules/award.core.ts:43 | `...listRivalDefenderVertices(state, seat),` in the `blocked` set. `settleLongestRoad` wraps the build, move, displace, relocate, desert and place handlers, and the displacement card | PASS |
| A03 | Q.O.D. rush decision | "A 7 pauses the table, and each of its steps has the same 30 s, connected player or not" | domain/rush/rush-clock.core.ts:104, domain/rush/rush-handlers.core.ts:134-135 | `return scheduleDecisionDelays(paused, occurredAt);` at the pause, then `scheduleDecisionDelays(dropDecisionDelay({ ...settled, phase: 'rush-paused' }, seat), context.at)` at each step | PASS |
| A04 | Q.O.D. rush decision | "settled for the seat by a bot after 30 s", one step at a time | api/src/play/due-work.core.ts:141 | `if (delay !== undefined) return Date.parse(delay.at) > Date.parse(controller.since);` gives the seat back once its next step has a new delay | PASS |
| A05 | Q.O.D. port | "its rate on the edge of the coin", "Coin and rate are one object" | site/src/lib/board/port-placing.core.ts:118 | `const reach = PORT_COIN_REACH - HEX_RADIUS * PROPORTIONS.tagLap;` sets the rate from the coin, on every stand tried | PASS |
| A06 | Q.O.D. port | "steps aside whole when a piece sits on a served corner" | site/src/lib/board/port-placing.core.ts:165-167 | `sumOver(pieces, (figure) => measureClash(tag, figure)) * CROWDED_WEIGHT +`, and the coin's own clash at `RIM_WEIGHT` | PASS |
| A07 | Q.O.D. port | "Where the board is too small for it, the rate drops its resource icon" | site/src/lib/board/port-placing.core.ts, `walkStands` | `const glyphChoices = port.trade.kind === 'resource' ? [true, false] : [false];` tries the icon first | PASS |
| A08 | Q.O.D. port | "a wake to each of the two corners it serves" | site/src/components/organisms/BoardDrawing.tsx | `<PortWakes key={port.tile} port={port} />` is now drawn after the sea tiles, which hid it | PASS |
| A09 | Q.O.D. trade | "Answers (accept, refuse, counter) show on the opponent panels and the proposer picks whom to trade with" | site/src/components/molecules/OfferAnswerButton.tsx, SeatDetail.tsx | `<MiniCards cards={answer.counter.give} />` and `<MiniCards cards={answer.counter.receive} />`, from the terms the domain settles with, `requireAgreedTerms(offer, seat)` | PASS |
| A10 | Q.O.D. opponent panels | "each award only while held … The same holds for the player's own block" | site/src/components/organisms/GameBottomRow.tsx | `const ownAwards = listHeldAwards(props.ownPanel);` then `<HeldAwardIcons awards={ownAwards} size={14} />` | PASS |
| A11 | Q.O.D. names | "Chevalier (the defender card)" | site/src/i18n/fr/game.json:12 | `"build-defender": "Lever un chevalier ici"`. A search for "défenseur" or "defender" in the texts of both locales finds none | PASS |
| A12 | Q.O.D. progress card | "A pair of dice can be chosen only when the deck of balanced dice still holds it" | site/src/lib/progress-picks.core.ts, `findPlayWithDie` | `const kept = withDie.find(({ other }) => other === wantedOther) ?? withDie[0];` reaches every pair left, even with no double | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A12, B03, E01, one account with two seats when a sign-in overlaps a join or another sign-in | `22529921a` api/src/accounts/accounts.repository.ts:112-127. Proven red: without the update of the game row, 3 of the 4 tests of `accounts.repository.test.ts` fail with two seats held | PASS |
| R02 | A03, the picks of an open sheet lost when another seat acts in a rush | `22529921a` site/src/components/organisms/DecisionSheets.tsx:67, 82, 93, 104, `key={moment}`, where the moment holds no revision | PASS |
| R03 | D07, no test gives the sheets a new revision after a pick | `22529921a` site/src/components/organisms/DecisionSheets.test.tsx:211 | PASS |

No commit message dismisses a finding. The commits also settle three notes of that report: the 7 a connected player ignores, the write made for each spectator, and the sentence of the forced exchange.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every changed `.ts` and `.tsx` file of the app | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and a grep for other `as` forms on the same files | only prose in test titles | PASS |
| B03 | Standards checklist: "a rule in an `INVARIANTS.md` [is] still true", and each test named under a rule asserts it | the changed rules read against the code and their tests | "One player holds at most one seat" now holds for sign-ins, see R01. The new rules on knights, delays, picks and spectators match the code | PASS |
| B04 | Standards checklist, the other `reviewer` bullets | the diff of each changed source file read against them, within the limit stated in Notes | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed 2c2503630291a9e2dfb961fb82444fc296893fcb --coverage --reporter=verbose` | 0. 185 files, 2033 tests, 100% coverage | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 2c2503630291a9e2dfb961fb82444fc296893fcb --reporter=verbose` | 0. 10 files, 131 tests, `accounts.repository.test.ts` and `games.controller.test.ts` included | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh 2c2503630291a9e2dfb961fb82444fc296893fcb apps/archipel` | 0. 43 files, score 100, no survivor | PASS |
| C04 | @borso-app/archipel | `pnpm typecheck` | 0 | PASS |
| C05 | @borso-app/archipel | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A rival's knight, active or not, stops a road | `it.each([false, true])('stops a road at a rival defender, active %s, …')` at domain/cities/defender.core.test.ts:117; `expect(refusalOf(guarded, 0, road)).toBe('not-connected-to-network');` :122 | PASS |
| D02 | A rival's knight stops a ship | `it('stops a ship at a rival defender, and never at an own one')` at defender.core.test.ts:131; `'not-connected-to-network'` :148 | PASS |
| D03 | A rival's knight, active or not, cuts the longest road | `'cuts the longest road of a rival like a settlement, active %s, and never its own'` at defender.core.test.ts:153; `expect([measureBeside(0), measureBeside(1)]).toEqual([6, 3]);` :158 | PASS |
| D04 | The award follows a knight that arrives, leaves or is chased | `it('is lost where the defender arrives and comes back where it leaves')` at domain/cities/defender-moves.core.test.ts:161; `expect(arrived.awards.longestRoad).toBeNull();`. The chase at :182, the deserter in progress-answers.core.test.ts, the displacement card in progress-politics.core.test.ts | PASS |
| D05 | Each step of a 7 has its own 30 s | `it('gives each seat a seven awaits its own delay, whole again at each step and never pushed back by another')` at domain/rush/rush-handlers.core.test.ts:398; `[{ kind: 'turn-timer', seat: 0, at: secondsLater(80) }]` | PASS |
| D06 | Connected players who ignore a 7 do not hold the table | `it('has bots settle a seven connected rush players ignore, …')` at api/src/play/due-work.core.test.ts:346; `expect([settled.phase, settled.pending]).toStrictEqual(['rush-live', []]);` :356 | PASS |
| D07 | A seat that owes the discard and the robber has 30 s for each | `it('gives a seat that owes the discard and the blocker of a seven a whole delay for each')` at due-work.core.test.ts:362; `{ second: 62, type: 'seat-taken-over' },` :370 | PASS |
| D08 | A player answers an owed decision while other seats play | `it('keeps the picked cards while other seats play and the same decision stays open')` at site/src/components/organisms/DecisionSheets.test.tsx:211; `expect(readPicked()).toBe('4/4');` :216. The progress card at :238, a move on the board at Board.test.tsx:226, a choice at :242 | PASS |
| D09 | The next decision starts with nothing picked | `it('starts the next decision of the same kind with nothing picked')` at DecisionSheets.test.tsx:219; `expect(readPicked()).toBe('0/4');` :223 | PASS |
| D10 | One seat per account when a sign-in overlaps a join | `it('keeps one seat for an account that joins a table while its guest there signs in')` at api/src/accounts/accounts.repository.test.ts:62; `expect(await listGuestSeatPlayers(hosted.code)).toEqual([owner.id]);` :73 | PASS |
| D11 | One seat per account when two guests of a table sign in at once | `'keeps one seat for an account two guests of one table sign in to at once, in a %s game'` at accounts.repository.test.ts:78; `toEqual([owner.id, null]);` :92 | PASS |
| D12 | Coin and rate step aside whole from a piece | `it('steps aside whole from a piece on a corner it serves, never touching the rate')` at site/src/lib/board/port-placing.core.test.ts:174; `expect(measureGap(moved)).toBeCloseTo(measureGap(free), PRECISION);` | PASS |
| D13 | The rate drops its icon where the board is too small | `it('drops the icon before anything else when the object does not fit its sea tile')` at port-placing.core.test.ts:164; `expect([wide.hasGlyph, narrow.hasGlyph]).toEqual([true, false]);` | PASS |
| D14 | A wake shows to each served corner | `'draws the wakes of every port of the %s map over the sea tiles and under the land'` at Board.test.tsx:103; `expect(ranks.lastIndexOf('sea')).toBeLessThan(ranks.indexOf('wakes'));` | PASS |
| D15 | The board opens whole for every seat count and expansion | `it('shows every tile, number and port whole and clear, with no piece')` at site/src/components/organisms/opened-boards.test.ts; `expect(frames.flatMap((frame) => listFaults(scene, frame))).toEqual([]);`. Its tolerance for ports is in Notes | PASS |
| D16 | The proposer reads the cards of a counter-offer | `'reads in %s what a counter-offer gives and takes before concluding it'` at GameBottomRow.test.tsx:206; `).toEqual([['wool', 'cloth'], ['ore']]);`. The opponent's sheet at OpponentStrip.test.tsx:175 | PASS |
| D17 | The own block shows an award while held | `'shows and says in %s the awards the own seat holds'` at GameBottomRow.test.tsx:232; `expect(shown.map((award) => award.dataset.award)).toEqual([` | PASS |
| D18 | Every pair left in a balanced deck can be chosen | `it.each(decks)('reaches each pair left with one press a die, red or yellow first, from any pick: %s')` at site/src/lib/progress-picks.core.test.ts:102. The screen at cities/ProgressCardSheet.test.tsx:154 | PASS |
| D19 | The game says "Chevalier" | **structural:** the word is a fixed text of the locale files, site/src/i18n/fr/game.json:12, and the search of A11 finds no other | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `movePlayerRecords` → `moveSeats` (api/src/accounts/accounts.repository.ts:128) | Check-then-write | Held by the write of each game row before the account's seats are read, `.set({ hostSeat: sql\`${gameTable.hostSeat}\` })` :123. A join writes the same row through `didHoldLobby`, so one of the two waits on Postgres. That Aurora DSQL aborts one instead is inferred from its conflict rule. Concurrent tests at accounts.repository.test.ts:62 and :78, red without the write. The retry after an abort is tested in the same file | PASS |
| E02 | `openOwnSeat` → `openSeatStillHeld` (api/src/games/seat-claim.service.ts:57) | Check-then-write | The first read only decides whether to write. `await didHoldLobby(executor, code);` comes next, then `openSeatOfPlayer` reads the seat again. The concurrent test of a freed seat in games.controller.test.ts passes in C02 | PASS |
| E03 | `openOwnSeat` for a reader with no seat | Needless write that conflicts with players | `it('writes nothing to the game row for a reader who holds no seat')` at games.controller.test.ts:173; `expect(await readGameRowVersion(hosted.code)).toBe(before);` :179 | PASS |
| E04 | Module-level state | Per-process state | The grep on the changed API files finds none | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Limit of B04: files were read through their diff, and whole for the accounts repository, the due work and the rush clock and handlers. Unchanged parts of the long screens were not read again, and no file was compared with its blueprint.
- Limit of D15: the test accepts up to 3.5 px of overlap for a port when a tile unit is 20 to 25 px, and any overlap with land, dots, pieces or another port below 20 px. It never accepts one with a number, a control or the frame. Is that acceptable on the smallest boards, such as six seats with both expansions?
- The spec is incomplete on four things the code now does: nobody builds a colony on a corner where a knight stands, the board opens whole instead of at 44 px a tile, a planning tile is off when the board has no spot for it, and the button of a sent answer is ringed.
- When a 7 falls while a player is picking for another decision, that decision is set aside and its sheet closes. It comes back with nothing picked. Is that wanted?

## Verdict: PASS
