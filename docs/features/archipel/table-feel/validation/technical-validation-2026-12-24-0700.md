# Technical validation — Archipel feels like a table: one perspective, a pace you can follow, and a board you act on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/wonderful-keller-ooqrm9
- Base: d011c159dc7596bdd6089b76f130405c1621071c
- Run at: 2026-12-24T07:30:00Z
- Round: 1
- Reviewed: 1870fd5da148c58329597b7e502f84d20fac0fa0
- Touched workspaces: @borso-app/archipel

6 use cases routed to /visual-validation; out of scope for this report. They are the D rows whose verdict says so.

The one merge commit of the range (`ec7e6a63c`) has the base as its second parent, so the diff from the base carries only this feature.

Paths are relative to `apps/archipel/`. `organisms/`, `molecules/` and `atoms/` stand for `site/src/components/<name>/`, and `lib/` for `site/src/lib/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | The board is tilted 38 degrees and the ground is foreshortened by one factor | lib/board/board-tilt.utils.ts:3, :8 | `const CAMERA_TILT_DEGREES = 38;` `export const SEEN_DEPTH = Math.cos(CAMERA_TILT);` | PASS |
| A02 | 2 | Tiles and tokens have a thickness, lit from the upper left | lib/board/board-drawing.utils.ts, `formatWalls`; atoms/GroundChip.tsx | `return { left: wall(left, front), right: wall(front, right) };` | PASS |
| A03 | 3 | The robber stands in the middle of its tile, the pirate is unchanged | organisms/board-figures.core.ts, `placeBlocker` | `return { x: tile.centre.x, y: tile.centre.y + HEX_RADIUS * MARK.blocker.down };` `placePirate` existed before the branch, which only projects its offset with `projectGround` | PASS |
| A04 | 4 | A port is a moored ship with the rate on its sail and two piers | organisms/BoardDrawing.tsx:101, :153 | `<PortPiers key={port.tile} port={port} />` and `<PortShip`. `PortCoin.tsx`, `PortWakes.tsx` and `PortCornerDots.tsx` are deleted | PASS |
| A05 | 5 | 1.5 s after a move, 2.5 s after a roll, 2.5 s between turns, as named constants | api/src/play/bot-pace.core.ts:5-7 | `BOT_REST_MILLISECONDS = 1500` `BOT_REST_AFTER_ROLL_MILLISECONDS = 2500` `BOT_REST_BETWEEN_TURNS_MILLISECONDS = 2500` | PASS |
| A06 | 6 | Bots that owe the same answer answer together | api/src/play/bot-pace.core.ts, `isOwingTheSameAnswer` | The rest is 0 when the last record is a bot's answer to the same question | PASS |
| A07 | 7 | Every roll tumbles for about a second, then rests in the corner | organisms/BoardStage.tsx:157; site/src/styles/tokens.css:205 | `<TumblingDice` and `--animate-die-tumble: die-tumble 1000ms`. The tumble is `motion-reduce:hidden` | PASS |
| A08 | 8 | Recorded sounds from a bank, CC0, credited, served by the app | lib/table-sound.adapter.ts:3; CREDITS.md:33-51 | `import blockerUrl from '@site/assets/sounds/blocker.mp3?no-inline';` 13 files of 1.3 to 11.5 kB. The 7 bank pages named answer HTTP 200 and state CC0 (measured) | PASS |
| A09 | 9 | Discreet marks for what can be paid, and a bubble next to the spot | organisms/board-marks.core.ts:116; molecules/BoardChoice.tsx:40-41 | `if (areHints) { hints.push({ ...mark, at: locateAddress(layout, address) });` `useEscapeKey(onDismiss, 'layer'); useOutsidePress(BOARD_SURFACE, onDismiss);` | PASS |
| A10 | 10 | Every placement goes through the bubble, and the confirm bar stays for what has no spot | lib/board/board-targets.core.ts:267 | `isAlone && (manner === 'plan' \|\| !PLACEMENT_TYPES.has(only.type))` | PASS |
| A11 | 11 | The bubble stays whole inside the board | organisms/board-bubble.core.ts, `keepWithin` | `return Math.max(margin, Math.min(start, room - margin - length));` | PASS |
| A12 | 12, 13 | The tray, the confirm bar and a rush offer float over the board | organisms/GameFloats.tsx:19 | `pointer-events-none absolute inset-0 z-10 flex flex-col` | PASS |
| A13 | 14 | A real-browser test measures the board | browser/board-size.browser.test.ts:102; `.github/workflows/ci.yml` | `describe.each(VIEWPORTS)(…)`, run by the new `archipel-table` job | PASS |
| A14 | 15 | The bank is in the right column when wide, in the own sheet on a phone | organisms/TableSideColumn.tsx:49; organisms/GameScreenSheets.tsx:55 | `{isWide ? <BankRow view={view} /> : null}` `bank={props.isBankShown ? <BankRow view={view} /> : null}` | PASS |
| A15 | 16 | A price is a coloured icon on a white card | atoms/PriceCard.tsx:24 | `rounded-chip bg-white ring-1` | PASS |
| A16 | 17 | From 1024 px, dice of 52 px, main button of 88 px, build icons of 32 px | organisms/BoardStage.tsx:81-82; molecules/CornerButton.tsx:38; molecules/BuildTile.tsx:46 | `WIDE_CORNER_DIE_SIZE = 52` `h-16 w-16 … lg:h-22 lg:w-22` `size={22} className="lg:size-8"` | PASS |
| A17 | 22 | The frame takes the colour of the seat that plays, and glows on the own turn | lib/turn-light.core.ts:19; atoms/TurnFrame.tsx:13-14 | `animate-turn-arrive … border-6` `isOwn ? 'turn-glow-inner' : 'turn-edge'` | PASS |
| A18 | 18 | A refused offer leaves the screen at once and stays away | lib/open-trades.core.ts:9 | `if (!isPending \|\| action?.type !== 'answer-trade') return null;` hides it while the answer travels, and the view then leaves it out | PASS |
| A19 | 19 | A bot remembers a refusal for two rounds | api/src/bots/bot-trade.core.ts:28, :168 | `DECLINED_TERMS_MEMORY_ROUNDS = 2` `Number(now) - declined.turn <= DECLINED_TERMS_MEMORY_ROUNDS * turnsPerRound` | PASS |
| A20 | 20 | Editing an open offer withdraws it and reopens it as a draft | lib/trade-desk.hook.ts:51-54 | `if (!isPending) withdraw(); setHeld(change(readEditedTerms(openOffer, draft)));` | PASS |
| A21 | 21 | A steal with one victim is made at once, also in a game already waiting | api/src/play/play.service.ts:99-107, :125; api/src/play/due-work.core.ts:120-124 | `const steal = chooseForcedSteal(committed.loaded.state);` `[{ kind: 'forced-steal', seat: steal.seat, at: last.at }]` | PASS |
| A22 | 23 | Every level sees the worth of extra cards | api/src/bots/bot-trade.core.ts:29, :76 | `EXTRA_CARD_VALUE = 0.5` | PASS |
| A23 | 24 | An Amateur refuses two or more for one when the card asked breaks a purchase other than a road it can make now | api/src/bots/casual-trade.core.ts:24, :46-48 | `const NEXT_PURCHASES: readonly Purchase[] = ['city', 'settlement', 'development-card'];` plus the improvements. The city wall, the defender and the ship are missing. Failing cases, each run against `decideBotAction` with a `casual`, `cautious` bot: (1) cities, hand 1 wool and 1 ore, `build-defender` legal on its own turn, offered 2 wood for 1 ore → `accept`. (2) cities, hand 2 brick, `build-city-wall` legal, offered 2 wood for 1 brick → `accept`. (3) sea, hand 1 wood and 1 wool, `place-ship` legal, offered 2 ore for 1 wool → `accept`. The spec wants `refuse` in all three | FAIL (blocking) |
| A24 | 24 | It refuses when the partner could win in one turn | api/src/bots/bot-policy.core.ts, `answerAwaitingOffer` | `canPartnerWinAfter` is asked before the answer | PASS |
| A25 | 24 | It accepts at least 80 % of three for one and 65 % of two for one | api/src/bots/casual-trade.core.ts:91 | Measured here over 40 simulated games, one offer per seat and roll: 6797 of 8131 (83.6 %) and 6759 of 8131 (83.1 %). A23's fix will lower both | PASS |
| A26 | 25 | Good corners, a robber that does not hunt the leader, a missed move from time to time | api/src/bots/casual-bot.core.ts:25-27 | `GOOD_CORNER_SHARE = 0.65` `MISSED_MOVE_CHANCE = 0.3` `EVEN_LEADER_SHARE = 1` | PASS |
| A27 | 25 | The Amateur of before wins 40 to 50 % against three new ones | same | Measured here over 240 games a mode: plain 42.9 %, sea 42.1 %, rush 47.9 %, cities 40.0 %. The ADR's larger sea sample gives 39.2 %, with a standard error of 2.0 | PASS |
| A28 | 26 | Each level still beats the one below | api/scripts/bot-tournament.ts | `bot-tournament.ts 120 4 val`: Débutant 0 to 120 Amateur, Amateur 28 to 92 Confirmé, Confirmé 48 to 72 Expert | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep over the changed files | Only words in test titles, `expect.any` and an import alias | PASS |
| B03 | Standards checklist, 01: "a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" | read in full | `An Amateur accepts two cards or more for one, unless the card asked breaks a purchase it can pay now.` at `api/src/bots/INVARIANTS.md`, false for the wall, the defender and the ship as A23 shows. Introduced: this branch. Fix size: none once A23 is fixed | FAIL (non-blocking) |
| B04 | Standards checklist, 10: a `.hook.ts` a pull request changes survives mutation "through its sibling `.hook.test.ts(x)`" | `ls` of the siblings | `lib/held-roll.hook.ts` and `lib/trade-desk.hook.ts` have none. The tests that reach them are in `organisms/table-feel.test.tsx`, which `vitest.mutation.config.ts` does not include. Introduced: this branch. Fix size: two new test files. The gate it breaks is C04 | FAIL (blocking) |
| B05 | Every other `reviewer` bullet | read in full | No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed d011c159dc7596bdd6089b76f130405c1621071c --coverage --reporter=verbose` | 0. 217 files, 2506 tests, coverage 100 %. It ran `table-feel.test.tsx`, `bot-pace.core.test.ts` and `casual-trade.core.test.ts` | PASS |
| C02 | @borso-app/archipel | `… run test:e2e --changed <base> --reporter=verbose` | 0. 14 files, 150 tests. It ran `forced-steal.test.ts` and `play.controller.test.ts` | PASS |
| C03 | @borso-app/archipel | `… run test:browser --reporter=verbose` | 0. 51 tests in `board-size.browser.test.ts` | PASS |
| C04 | @borso-app/archipel | `scripts/mutate-changed.sh d011c159dc7596bdd6089b76f130405c1621071c apps/archipel` | 1. Score 97.37 %: 5209 killed, 11 timed out, 77 survived, 64 not covered. The CI `mutation` job runs the same script and the threshold is 100. The list is below | FAIL (blocking) |
| C05 | @borso-app/archipel | Every `*.utils.ts` has a sibling test | None missing | PASS |

Mutants of C04, by file and line. `git blame` puts 137 of the 141 on lines this branch wrote. The other 4 are in `due-work.core.ts` (3) and `board-opening.core.ts` (1), two files it changed.

| File | Mutants | Lines |
|---|---|---|
| lib/trade-desk.hook.ts | 49, not covered | whole file, score 0 % |
| lib/board/port-placing.core.ts | 32 | 127, 128, 130, 135, 136, 142, 147, 148, 153, 164, 174, 175, 184, 187, 188, 199, 203, 204, 210 |
| lib/held-roll.hook.ts | 13, not covered | whole file, score 0 % |
| api/src/bots/casual-trade.core.ts | 5 | 33, 36, 51, 67 |
| lib/table-sound.adapter.ts | 5 | 53, 54, 58, 66 |
| api/src/bots/casual-bot.core.ts | 4 | 127, 148, 154 |
| api/src/bots/hidden-estimate.core.ts | 4 | 64, 65, 71, 72 |
| organisms/board-bubble.core.ts | 4 | 33, 34, 41 |
| lib/live-game.hook.ts | 4 | 70, 74, 148 |
| organisms/board-marks.core.ts | 3, 2 of them not covered | 116, 117 |
| api/src/play/due-work.core.ts | 3 | 84, 85, 90 |
| lib/board/board-drawing.utils.ts | 2 | 83 |
| lib/board/board-shape.utils.ts | 2 | 151 |
| lib/board/board-targets.core.ts | 2 | 262, 266 |
| lib/held-roll.core.ts | 2 | 11 |
| lib/open-trades.core.ts | 2 | 9, 23 |
| api/src/bots/bot-trade.core.ts | 1 | 163 |
| organisms/board-opening.core.ts | 1 | 114 |
| lib/board/board-layout.core.ts | 1 | 124 |
| lib/board/port-strain.core.ts | 1 | 65 |
| lib/outside-press.hook.ts | 1 | 17 |

Twelve survivors were applied by hand, one at a time, and the file's own test stayed green each time. A control mutant of `port-placing.core.ts:130` went red. Three that name a real gap:

- `held-roll.core.ts:11`, `candidate.seat === seat.seat` turned into `!==`. A panel would hold the card count of another seat during a tumble, and no test sees it.
- `port-placing.core.ts:130`, `coast.y + away.y` turned into `coast.y - away.y`. A ship would moor on the wrong side of its coast.
- `board-marks.core.ts:116`, `if (areHints)` turned into `if (false)`. The hints of behaviour 9 would disappear, and only the component test sees it.

Some survivors may be equivalent, such as `port-strain.core.ts:65` (`>=` against `>`). Each of those needs a `Stryker disable` with its reason, as the file already does elsewhere.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. The camera is the one of the pieces, and the ground shares its factor | `is the one the pieces are rendered from, tilted by thirty-eight degrees` at lib/board/board-tilt.utils.test.ts:16; `lays tiles, coast, numbers and piers on the ground the camera of the pieces sees` at organisms/Board.test.tsx:150, `expect(plane).toContain(`scale(1 ${Number(SEEN_DEPTH.toFixed(4))})`)` | PASS |
| D02 | 1. Roads follow the edges and join at the corners | A look only a browser shows | routed to /visual-validation |
| D03 | 2. Tiles and tokens have a lit thickness | `gives every tile a wall to the left lighter than its wall to the right, and every number a side` at organisms/Board.test.tsx:166, `expect(readShade(left)).toBeLessThan(readShade(right))` | PASS |
| D04 | 3. The robber stands in the middle, on the token | `stands in the middle of its tile, on the number token when there is one` at organisms/board-figures.core.test.ts:170, `expect(x).toBe(tile.centre.x)` | PASS |
| D05 | 3. It covers no piece and none covers it | `covers no piece on a corner or an edge of its tile, and none covers it` at organisms/board-figures.core.test.ts:178, `expect(pieces.map((outline) => measureClash(robber, outline))).toEqual(pieces.map(() => 0))` | PASS |
| D06 | 4. One ship a port, with its rate, and its resource unless it is 3:1 | `moors one ship per port, whose sail carries its rate, and its resource when it has one` at organisms/Board.test.tsx:137, `.toBe(isGeneric ? '3:1' : '2:1')` | PASS |
| D07 | 4. Piers lead to the two corners | `lays two piers from the ship of every port of the %s map over the land, under its numbers` at organisms/Board.test.tsx:118, `expect(piers.getAttribute('d')?.match(/M/gu)).toHaveLength(2)` | PASS |
| D08 | 4. The rate is readable at 375 px | `is twelve pixels at any scale` at lib/board/board-legibility.core.test.ts:19 holds the size. The look is a browser's | routed to /visual-validation |
| D09 | 5. Rests of 1.5 s, 2.5 s and 2.5 s | `rests after the last move, whoever made it, longer after a roll and between two turns` at api/src/play/bot-pace.core.test.ts:59, assertions at :63 and :69 | PASS |
| D10 | 5. Each bot move arrives on its own | `plays one bot move per wake, however late the wake, and dates the next one a rest later` at api/src/play/play.controller.test.ts:459, `.toStrictEqual(['bot'])` and `expect(again.view.revision).toBe(woken.view.revision)` | PASS |
| D11 | 6. Bots answer one offer together | `has two bots answer one offer in the same wake` at api/src/play/play.controller.test.ts:488, `toMatchObject` on both `answer-trade` records | PASS |
| D12 | 6. Bots discard together | `lets bots discard together on a seven, but not one that owes another decision` at api/src/play/bot-pace.core.test.ts:98, `.toBe(0)` at :101 | PASS |
| D13 | 7. Any roll tumbles on its faces, then the corner keeps it | `tumbles a new roll of anyone over the board on its faces, then lets the corner keep it` at organisms/BoardStage.test.tsx:227, `expect(fronts).toStrictEqual(['die.2', 'die.5', 'track.trade'])` | PASS |
| D14 | 7. It lasts about a second and looks right, and reduced motion shows the faces at once | The class `motion-reduce:hidden` is asserted at organisms/BoardStage.test.tsx:232. The motion is a browser's | routed to /visual-validation |
| D15 | 8. Each move has its sound, plus cards, offer, turn and win | `gives each kind of move its sound, once` at lib/table-sound.core.test.ts:68, `.toStrictEqual([sound])`; `sounds the cards the viewer receives after the move, but not those of a trade` at :96; :105 and :120 | PASS |
| D16 | 8. A refused action sounds | `shows a refusal live, then clears it once its time runs out, and keeps it in the list` at lib/refused-send.hook.test.tsx:69, `toStrictEqual([[['refused']]])` at :76 | PASS |
| D17 | 8. The sounds follow the setting | `stays silent while the phone suspends its audio, or once the player turned the sound off` in lib/table-sound.adapter.test.ts, `playTableSounds(['win'], false)` then `expect(calls).toStrictEqual([])` | PASS |
| D18 | 8. The sounds are distinct to the ear | Needs the running page | routed to /visual-validation |
| D19 | 8. Bank recordings, CC0, credited, served by the app | **structural:** `CREDITS.md:37-51` names the 13 files with source, author and link, and `lib/table-sound.adapter.ts:3` imports them from the app | PASS |
| D20 | 9. Every payable spot has a mark on the own turn, and none on another's | `marks every payable spot on the own turn, without dimming the board, and none on another` at organisms/table-feel.test.tsx:117, `toHaveLength(spots.size)` at :128 and `toHaveLength(0)` at :131 | PASS |
| D21 | 9. The bubble builds at once | `builds from the bubble of the pressed spot, at once` at organisms/table-feel.test.tsx:134, `expect(listSent()).toEqual([expect.objectContaining({ type: 'place-road' })])` at :140 | PASS |
| D22 | 9. Escape or a press elsewhere closes it | `closes the bubble on Escape and on a press elsewhere` at organisms/table-feel.test.tsx:145, `expect(findBubble()).toBeNull()` at :150 and :153 | PASS |
| D23 | 10. A tile narrows the marks to its kind | `narrows the marks to the kind of the pressed tile` at organisms/table-feel.test.tsx:157, `toHaveLength(roads.length)` | PASS |
| D24 | 10. A setup placement has no confirm bar | `sends the placement picked in the bubble with no other confirmation, and shows the refusal the server sends back` at organisms/GameScreen.test.tsx:137, `expect(document.querySelector('[data-testid=confirm-bar]')).toBeNull()` | PASS |
| D25 | 10. A card keeps the confirm bar | `floats every offer, draft and purchase over the board, and keeps the log strip under it` at organisms/table-feel.test.tsx:166, `floats.contains(screen.getByTestId('confirm-bar'))` | PASS |
| D26 | 11. The bubble is whole inside the board, at 375 px too | `keeps the bubble of every spot whole inside the board` at browser/board-size.browser.test.ts:238, four bounds asserted for every spot | PASS |
| D27 | 12, 14. An incoming offer moves nothing | `stays still through an incoming offer in a %s game` at browser/board-size.browser.test.ts:121, `toEqual(before)` during and after | PASS |
| D28 | 12, 14. An own draft and an own offer move nothing | `stays still through an own draft and an own offer in a %s game` at browser/board-size.browser.test.ts:134, `toEqual(before)` | PASS |
| D29 | 12, 14. The end of the setup and a pending purchase move nothing | browser/board-size.browser.test.ts:161 and :150, `toEqual(before)` | PASS |
| D30 | 13. The hand, the tiles, the panels and the log keep their place | The same tests: `measureTable` measures them with the board. Also `holds the cards of a new roll for a second, and moves nothing when they land` at :184 | PASS |
| D31 | 15. The bank is a row when wide, in the own sheet on a phone | `shows the bank in the right column of a wide table, and in the own sheet of a phone` at organisms/table-feel.test.tsx:180, `toHaveLength(6)` and `toHaveLength(1)` | PASS |
| D32 | 15. Commodities in a cities game | `counts each commodity in a cities game, which has no development deck` at lib/bank.core.test.ts:20 | PASS |
| D33 | 16. A price is an icon on a white card | `writes a price in coloured icons on white cards` at organisms/table-feel.test.tsx:197, `expect(card.className).toContain('bg-white')` | PASS |
| D34 | 17. Dice of 52 px, unchanged below 1024 px | `shows the last roll at 52 px on a wide table and at 30 px on a phone` at organisms/BoardStage.test.tsx:253, `.toBe('52')` | PASS |
| D35 | 17. Main button of 88 px | `measures 88 px from the wide table up and 64 px below, with a larger mark on the wide one` at molecules/CornerButton.test.tsx:7, `toMatch(/h-16 w-16 .*lg:h-22 lg:w-22/)` | PASS |
| D36 | 17. Build icons of 32 px | `draws build icons of 32 px or more on a wide table` at browser/board-size.browser.test.ts:224, `expect(Math.min(...widths) >= WIDE_ICON_SIZE).toBe(isWide)` | PASS |
| D37 | 17. The hand and the round buttons are larger | A look only a browser shows | routed to /visual-validation |
| D38 | 22. The frame, the panel and the own tile follow the turn, and a rush is neutral | `lights the frame, the panel and the own tile of the seat that plays, and nobody in a rush` at organisms/table-feel.test.tsx:298, `expect(listMarked()).toEqual(['own'])` and `expect(findFrame()).toBeNull()` | PASS |
| D39 | 22. An awaited seat has a mark of its own | `marks a seat that owes an answer out of its turn apart from the seat that plays` at organisms/table-feel.test.tsx:314, `expect(iconsOf(2)).toContain('marker.clock')` | PASS |
| D40 | 22. The own glow and the change animated once | A look and a motion | routed to /visual-validation |
| D41 | 18. One press refuses, and the offer does not come back | `refuses an offer in one press, which hides it before the server answers and for good` at organisms/table-feel.test.tsx:208, `expect(screen.queryByTestId('trade-tray')).toBeNull()` twice | PASS |
| D42 | 18. An accepted or countered offer stays, marked | `leaves out an offer the viewer refused, and keeps one it accepted` at lib/game-screen.core.test.ts:345; `marks the button of a sent acceptance` at organisms/GameDock.test.tsx:215 | PASS |
| D43 | 19. Two rounds of memory, and the others still hear the offer | `is not proposed to them for two rounds, while the others still hear it` at api/src/bots/bot-trade.core.test.ts:405, `toEqual([2, 3])` then `toEqual([1, 2, 3])` one turn later | PASS |
| D44 | 20. A press on a card reopens the offer as a draft, withdrawn at once, and sending replaces it | `opens the own offer again as a draft on $name, withdrawn at once` at organisms/table-feel.test.tsx:239, `expect(listSent()).toEqual([withdraw])` | PASS |
| D45 | 20. Cancelling leaves no offer open | `withdraws again before sending when the first withdrawal was lost, and on cancel` at organisms/table-feel.test.tsx:256 | PASS |
| D46 | 21. The steal is made at once, for the robber and the pirate | `is made at once after a knight moved the blocker, as its own record` at api/src/play/forced-steal.test.ts:108, `toMatchObject([{ action: { type: 'move-blocker' … } }, STOLEN])`; the pirate at :127 | PASS |
| D47 | 21. Two victims leave the choice to the player | `is left to the player when two can be robbed` at api/src/play/forced-steal.test.ts:155 | PASS |
| D48 | 21. No sheet and no press | `shows nothing of a steal the server settles alone, and sends nothing` at organisms/table-feel.test.tsx:283, `expect(screen.queryByRole('dialog')).toBeNull()` | PASS |
| D49 | 21. A game already waiting goes on | `is made by the first wake of a game that was already waiting for it, and its deadline asks for that wake` at api/src/play/forced-steal.test.ts:167 | PASS |
| D50 | 23. Every level sees extra cards | `accepts at $level three cards that complete no purchase for one` at api/src/bots/bot-policy.core.test.ts:164, `answer: { kind: 'accept' }` | PASS |
| D51 | 24. Two or more for one is accepted | `accepts two cards or more for one, even with a full hand and cards past the fourth` at api/src/bots/casual-trade.core.test.ts:32 | PASS |
| D52 | 24. Except when it breaks a purchase other than a road | `refuses extra cards when the card asked breaks a purchase it can make now` at api/src/bots/casual-trade.core.test.ts:39 sets up a city and a development card, and :56 an improvement. No test sets up a wall, a defender or a ship, the three cases A23 gets wrong | FAIL (blocking) |
| D53 | 24. Except when the partner could win | `refuses at $level an offer that would let a partner three points from the target win the turn` at api/src/bots/bot-policy.core.test.ts:207, `answer: { kind: 'refuse' }` | PASS |
| D54 | 24. One for one when it serves the next purchase | `accepts one for one when it serves its next purchase and the card asked does not` at api/src/bots/casual-trade.core.test.ts:68 | PASS |
| D55 | 24. At least 80 % and 65 % accepted | No test and no committed script. If `GENEROUS_RATE` or `EXTRA_CARD_VALUE` moves and the rate drops to 50 %, nothing fails. A25 measured it by hand | FAIL (non-blocking) |
| D56 | 25. Good corners, not always the best | `sets its first corners on one of the good ones, not always on the best` at api/src/bots/casual-bot.core.test.ts:188 | PASS |
| D57 | 25. The robber does not hunt the leader | `hunts the leader with the blocker of a Confirmé and an Expert, never of an Amateur` at api/src/bots/bot-policy.core.test.ts:188, `toEqual([WHEAT_SIX, ORE_FIVE, ORE_FIVE])` | PASS |
| D58 | 25. It misses its best move, never a senseless one | `misses its best move from time to time for its second idea` at api/src/bots/casual-bot.core.test.ts:237, and :245, :251 | PASS |
| D59 | 25. The Amateur of before wins 40 to 50 % | No test and no committed script. If `MISSED_MOVE_CHANCE` goes back to 0, no measure fails. A27 measured it by hand | FAIL (non-blocking) |
| D60 | 26. The order of the levels holds | No test asserts it. `api/scripts/bot-tournament.ts` measures it on demand, as A28 did | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `playAction`, `startGame`, `advanceGame` → `didAppendRecord` (api/src/games/games.repository.ts:281) | Check-then-write | Held by one conditional update, `.where(and(eq(gameTable.code, claim.code), eq(gameTable.revision, claim.from))).returning(…)`, where `if (claimed.length === 0) return false` is the refusal. Concurrent test `applies a due deadline once when three clients wake the server at the same moment` at api/src/play/play.controller.test.ts:300, `Promise.all`, then `expect(await countRecords(game.code)).toBe(2)` | PASS |
| E02 | `appendForcedSteal` (api/src/play/play.service.ts:99, called at :125) | Second record in the same request | Runs in the transaction of the move, inside `runGameTransaction`, and claims its own revision through the same update. A lost claim rolls back both records and `retryGameWrite` replays | PASS |
| E03 | One bot move per wake | Two phones wake the server at once | The second wake loses the revision claim, reads the new record and finds the rest not over (api/src/play/due-work.core.ts:205). E01's test holds the claim | PASS |
| E04 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` over the changed `api/` and `domain/` files | One match, in a test file. `declinedTerms` is in the game's stored state, not in memory | PASS |

## Blocking findings

- A23 — An Amateur gives away the card of a city wall, a defender or a ship it can build now. The spec excepts only the road.
- D52 — No test sets up a wall, a defender or a ship, so A23 passed every gate.
- C04 — Mutation fails with 77 survivors and 64 uncovered mutants, 137 of them on lines of this branch. CI runs the same script.
- B04 — `held-roll.hook.ts` and `trade-desk.hook.ts` have no sibling hook test, so the mutation gate scores them 0 %.

## Non-blocking findings

- B03 — An invariant of `api/src/bots/INVARIANTS.md` is false for the wall, the defender and the ship. Fixing A23 makes it true.
- D55 — Nothing automated holds the acceptance rates of behaviour 24.
- D59 — Nothing automated holds the win rate of behaviour 25.
- D60 — Nothing automated holds the order of the levels of behaviour 26.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Which weighting does behaviour 24 mean? The ADR amendment gives 81.9 % for three for one with one offer per seat and position, and 76.6 % when every pair of cards counts. Both include offers whose partner could win, which the behaviour excepts. Without them the ADR gives 94.7 %.
- Should an offer edited in the instant another send is still pending be withdrawn too? `trade-desk.hook.ts:53` skips the withdrawal then, and `sendDraft` makes it later. No trade can complete on the old terms without the proposer's own confirmation.
- Do the shipped sounds come from the files `CREDITS.md` names? The seven bank pages, their licence and the authors read on them match. The cut and encoded files were not compared with their sources.
- The hints test of D20 covers a base game. Is a ship, a wall or a defender hint worth a case, since those are the kinds A23 forgot?

## Verdict: FAIL
