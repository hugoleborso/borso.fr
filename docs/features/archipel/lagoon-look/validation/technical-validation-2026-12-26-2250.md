# Technical validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/wonderful-ride-qsvrhg
- Base: 2999ec6e9469036d02f5b631999db4a7717d5aba
- Run at: 2026-12-26T23:09:00Z
- Round: 1
- Reviewed: 2e89322f167712013aab94047e72c7916ac54870
- Touched workspaces: `@borso-app/archipel`

9 use cases routed to /visual-validation; out of scope for this report. Four are whole (D05, D10, D16, D33) and five in part (D01, D03, D12, D49, D50). The spec's *Test strategy* sends behaviours 1 to 17 there at 375 and 1280 px. Category D keeps the part of each behaviour that a test without a browser can show, and says `routed to /visual-validation` for the rest. The browser suite was run too, because some rows below cite it.

The rows of *Out of scope* (rules, bots, sounds, music) are deferrals and get no row. `git diff --name-only <base>...HEAD -- apps/archipel/domain/rules apps/archipel/api/src/bots apps/archipel/api/src/database` prints nothing.

Paths are under `apps/archipel/`. `C` stands for `site/src/components` and `L` for `site/src/lib`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Q Direction, behaviour 1 | Lagoon: white round panels, one yellow, one red | site/src/styles/tokens.css:20, :23, :103 | `--color-sun: #ffc93c;` `--color-destructive: #c93a20;` `--radius-panel: 22px;` | PASS |
| A02 | Behaviour 1 | The sea is the background of every screen | C/organisms/AppShell.tsx:19 | `<LagoonSea />`, one canvas under every route. The rules are the exception, see A24 | PASS |
| A03 | Q Title of the home screen, behaviour 2 | Large logo above « Archipel » in Paytone One with a sand edge | C/organisms/HomeScreen.tsx:72-73 | `<LogoIsland ref={setLogo} />` `<h1 className="font-display title-sand text-logo shrink-0">` | PASS |
| A04 | Q Tiles of the large logo | Terrains of the board, fewer and bigger things | art/figures/tiles.py:128 | `LOGO_SCENERY=dict(wood=logo_wood,wool=logo_wool,brick=logo_brick,wheat=logo_wheat,ore=logo_ore)`, with sheep at 2.1 against 1.12 on the board | PASS |
| A05 | Q Digits, Q Reach of Paytone One, behaviour 3 | Titles, buttons and digits in Paytone One, Figtree elsewhere | site/src/styles/tokens.css:98 | `--font-display: 'Paytone One', 'Figtree', …`. `--font-sans` starts with `'Paytone Digits'`, limited to `U+30-3A` | PASS |
| A06 | Q Clocks, behaviour 3 | Oxanium for the clocks | site/src/styles/tokens.css:99 | `--font-clock: 'Oxanium', 'Figtree', …`, written by `RunningClock.tsx` alone | PASS |
| A07 | Behaviour 4 | A round robot face in the seat's colour | C/molecules/SeatFace.tsx:18 | `if (isBot) return <RobotFace colour={colour} size={size} className="shrink-0" />;`. `git grep "marker.bot\|vintage-robot"` prints nothing | PASS |
| A08 | Q Board, behaviour 5 | 22 degrees instead of 38 | L/board/board-tilt.utils.ts:3, art/figures/lib.py:4 | `const CAMERA_TILT_DEGREES = 22;` `TILT = math.radians(22)` | PASS |
| A09 | Q Size of the scenery, behaviour 6 | 85 %, tokens and pieces keep their size | art/figures/tiles.py:6 | `SCENERY=.85`, applied in `tree`, `sheep`, `bricks`, `sheaf`, `peak` and `cactus`, and not in `token()` | PASS |
| A10 | Q Probability dots, behaviour 7 | Dots on an arc, 6 and 8 red | L/board/board-token.utils.ts:17, :20 | `return isHotToken(token) ? 'var(--color-token-red)' : 'var(--color-token-ink)';` `listPipCentres(radius, token)` | PASS |
| A11 | Q Size of the ports, behaviour 8 | Round sign on piers, smaller than a token on the base board | L/board/board-proportions.utils.ts:8, :16-17 | token `radius: 0.3845`, port `radius: 0.3759`, `scale: { base: 1, large: 1.2, sea: 1.45 }`. `PortShip.tsx` is deleted | PASS |
| A12 | Q How the sea moves, behaviour 9 | Drawn live at 30 images a second at most, still under reduced motion | L/sea/sea-mode.core.ts:17, :35 | `const LEAST_MILLISECONDS_PER_FRAME = 32;` `return mode === 'live' && sinceLastFrame >= LEAST_MILLISECONDS_PER_FRAME;` | PASS |
| A13 | Q Hidden tiles, behaviour 9 | Mist that drifts, with no shore under it | C/molecules/HiddenTile.tsx:21, L/board/board-layout.core.ts:192 | `className="motion-safe:animate-mist-drift"` `shoreCentres: tiles.filter(isPaintedTile).map(…)` | PASS |
| A14 | Q Build pieces on the wide table, behaviour 10 | Behind « Construire », over the log on the wide table | C/organisms/BuildPanel.tsx:69-74 | `if (isWide) {` … `absolute inset-x-0 bottom-0 z-10` in the side column | PASS |
| A15 | Behaviour 10 | A missing card is an empty outline | C/molecules/BuildRow.tsx:67-68 | `{price.map(({ card, isHeld }, index) => (<PriceCard key={index} card={card} isHeld={isHeld}>` | PASS |
| A16 | Q City improvements | Inside « Construire » | C/organisms/BuildPanel.tsx:45 | `{tracks.length === 0 ? null : <ImprovementRow …/>}`. `GameScreen.tsx` no longer names `ImprovementRow` | PASS |
| A17 | Behaviour 11 | Close, bank with its rate, « Proposer », and no end of turn during a draft | C/organisms/TradeActions.tsx:32, :40, :62; C/organisms/GameActionRow.tsx:53 | `function DraftBand({ log }) { return log === null ? null : <LogButton {...log} />; }` | PASS |
| A18 | Behaviour 12 | The seat that plays opens with its name or « À toi » | C/organisms/SeatStrip.tsx:62 | `return isOpen ? t('panel.yourTurn') : t('panel.me');` | PASS |
| A19 | Q Names in the log, Q Latest line of the log, behaviour 13 | Names beside faces. Round on the own turn and in a rush, wide otherwise, a refusal always | L/log-button.core.ts:9, :13 | `if (live !== null) return 'refusal';` `return isRushLive \|\| selectActiveSeat(view) === own ? 'round' : 'wide';` | PASS |
| A20 | Q Button of the reactions, Q Clock under ten seconds, behaviour 13 | Menu, clock, reactions, then the dice. Red under ten seconds | C/organisms/BoardTopStrip.tsx:53, L/turn-clock.core.ts:20 | `{deadline === null ? null : <TurnClock deadline={deadline} place="strip" />}` `return seconds !== null && seconds < URGENT_SECONDS;` | PASS |
| A21 | Q Shared clock of a rush | At the end of the row of seats on the phone | C/organisms/GameScreen.tsx:160 | `sharedClock={isClockShared ? { deadline } : null}` | PASS |
| A22 | Q Summary after several turns away, behaviour 14 | Dice and cards for one turn, a sum for several | domain/views/absence-summary.core.ts:104, C/organisms/AbsenceSheet.tsx | `received: ROLL_PROCEEDS.has(type) ? addCards(tally.received, …) : tally.received`, null unless the reader is the seat | PASS |
| A23 | Behaviour 15 | « Fini » with the count, and the offer in a bar with a refusal and an acceptance | site/src/i18n/fr/game.json, C/organisms/GameScreen.tsx:247 | `"vote-done": "Fini"` `<RushOfferBar` | PASS |
| A24 | Behaviour 16 | The rules take the same sea | C/organisms/RulesViewer.tsx:29 | `className="bg-lagoon pt-safe px-safe fixed inset-0 h-full …"`. Open « Réglages », then the rules: the screen shows an opaque flat gradient over the canvas, where every other screen shows the waves | FAIL (non-blocking) |
| A25 | Behaviour 16 | The join screen keeps its content | C/organisms/JoinScreen.tsx:70-75 | Open the invitation of a lobby with one bot « Expert » and one « Débutant ». The base drew ``<GameIcon concept={`bot-level.${seated.bot.level}`} size={14} />`` in each disc. The branch draws `<SeatFace … isBot={seated.bot !== null} size={28} />`, so both bots look alike and the level is nowhere on the screen. Behaviour 16 says « with its content and its layout unchanged ». `LobbySeatRow.tsx:51` kept the level icon beside the face. `runs/2026-12-26-1218-lagoon-look/agents/implementation-05.md:32` records the loss: « The invitation no longer shows the level of a robot » | FAIL (blocking) |
| A26 | Behaviour 16 | Lobby, creation, account, groups, history, settings, victory keep their content | C/molecules/LobbySeatRow.tsx:51, C/organisms/VictoryScreen.tsx, C/organisms/account, groups, history | The diff of these files changes classes, faces and fonts only. The removed key `account.noMethod` was read by no component of the base | PASS |
| A27 | Behaviour 17 | What the game screen does today stays reachable | C/organisms/GameSheets.tsx:118 and the plan's table *Where each present control goes* | `{props.canOpenBuild ? (` opens the pieces from the own seat while the log fills the row. Each control of that table was found in the code | PASS |
| A28 | Edge cases | Gradient without WebGL2 or after a lost context | L/sea/sea-canvas.adapter.ts:80 | `'webglcontextlost',` sets the mode `gradient` and stops the loop | PASS |
| A29 | Zero-defect | The wide event names how the sea is drawn | domain/table-entry.core.ts:11, api/src/realtime/socket.service.ts:36 | `sea: z.enum(SEA_MODES).nullable().catch(null),` `addWideEventFields({ 'sea.mode': route.sea });` | PASS |
| A30 | Zero-defect | A picture that fails leaves the plain colour and the number | C/molecules/PaintedTile.tsx, C/molecules/PictureOnBoard.tsx | The plain hexagon is drawn until `figure-images.store.ts` says the sheet is decoded | PASS |
| A31 | Files to change | Look: `tokens.css`, the two variants files, `brass-rimmed-look.test.ts` | site/src/styles/tokens.css, C/atoms/raised-button.variants.ts, C/atoms/table-button.variants.ts | All changed. `brass-rimmed-look.test.ts` became `lagoon-look.test.ts`. `git grep -E "brass\|oak-\|parchment\|gold-light"` prints nothing | PASS |
| A32 | Files to change | Board, game screen, robot icon, summary and `art/figures/` | the files the spec lists | All changed, or replaced as the plan says: `SeatStrip`, `GameActionRow`, `LogButton`, `PortSign`, `absence-summary.core.ts`, `tiles.py` | PASS |
| A33 | Changes, database and records | None | api/src/database | `git diff --name-only` prints nothing | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <323 changed files>` | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any <changed files>` and a grep of ` as ` | `any` stands only in prose, in `expect.any(String)` and in the string `'any'` of `RobotFace.tsx:22`. No other assertion | PASS |
| B03 | Standards checklist | Every changed source file read against the `reviewer` bullets | No broken bullet found in the code. The two wording findings are B04 and B05 | PASS |
| B04 | One statement per fact in the documents | `docs/features/archipel/core-game/spec/spec.md:114` | The line now says « every seat stands in one row, whatever the number of players » and still says « spectators see the panels in a 2 x 2 grid ». The code draws a spectator the one row. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Readable glossary | `VOCABULARY.md:887`, and the entry « Row of actions » | `yellow, sets a yellow round on an empty corner and a yellow disc under a figure. The lamp treatment dims` runs past the wrap of its paragraph. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 2999ec6e9469036d02f5b631999db4a7717d5aba --coverage --reporter=verbose` | 0. 258 files, 3132 tests, coverage 100 % on the four measures | PASS |
| C02 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:e2e --changed 2999ec6e9469036d02f5b631999db4a7717d5aba --reporter=verbose` | 0. 12 files, 150 tests, `api/src/realtime/socket.service.test.ts` among them | PASS |
| C03 | @borso-app/archipel, because `pnpm-lock.yaml` changed | `pnpm --filter @borso-app/archipel exec vitest run --project core` | 0. 353 files, 3742 tests | PASS |
| C04 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:browser`, not in the usual list, run for the rows that cite it | 0. 5 files, 239 tests | PASS |
| C05 | @borso-app/archipel | Each `*.utils.ts` has its `*.utils.test.ts` | 23 files, none without a test | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. One sea behind every screen | `it('keeps one sea, the same canvas, through five changes of screen')` at C/organisms/AppShell.test.tsx:28; `toEqual([sea])` at :35. Its look: routed to /visual-validation | PASS |
| D02 | 1. One yellow for the main action, red for a destructive one | `it('fills one tone in yellow, the main action, and one in red, the destructive one')`; `toStrictEqual(['go'])` at C/lagoon-look.test.ts:48 | PASS |
| D03 | 1. Very round panels and buttons | `it('rounds every button and field a component draws by itself')` in C/lagoon-look.test.ts; `expect(square).toStrictEqual([])`. The panels: routed to /visual-validation | PASS |
| D04 | 2. The logo stands above the name, as the land of the sea | `it('shows the large logo as the only land of the sea, …')` at C/organisms/HomeScreen.test.tsx:192; `expect(readSeaScene().land).toEqual(LOGO_LAND)` at :197 | PASS |
| D05 | 2. Its terrains read at that size, sand-coloured edge | routed to /visual-validation | routed to /visual-validation |
| D06 | 3. Titles, buttons and digits in Paytone One, the rest in Figtree | `it('writes the title of every screen in Paytone One')` at C/lagoon-look.test.ts:111 and `--font-sans: 'Paytone Digits', 'Figtree'` at :115 | PASS |
| D07 | 3. Clocks in Oxanium | `it('gives digits of one width to the clocks alone, in Oxanium')`; `toStrictEqual(['atoms/RunningClock.tsx'])` at C/lagoon-look.test.ts:127 | PASS |
| D08 | 4. Robot face in the colour of its seat | `it.each(PLAYER_COLOURS)('paints its head in the colour of the %s seat')` at C/atoms/RobotFace.test.tsx:16; `.dataset.robotFace).toBe(colour)` at :22 | PASS |
| D09 | 5. Camera at 22 degrees | `it('is the one the pieces are rendered from, tilted by twenty-two degrees')` at L/board/board-tilt.utils.test.ts:22; `expect(RENDERED_DEGREES).toBe(22)` at :23 | PASS |
| D10 | 5. As large as the width allows | routed to /visual-validation | routed to /visual-validation |
| D11 | 6. Scenery at 85 %, tokens and pieces unchanged | **structural:** `SCENERY=.85` at art/figures/tiles.py:6 multiplies each piece of scenery, and `token()` never reads it | PASS |
| D12 | 7. The number whole, the dots on an arc below it | `it.each(NUMBER_TOKENS)('keeps every pip of the %i on its token and below its digits')` at L/board/board-token.utils.test.ts:35; `toBeGreaterThan(baseline)` at :40. Safari: routed to /visual-validation | PASS |
| D13 | 7. 6 and 8 are red | `it('marks only the six and the eight as hot, and writes them in red')` at L/board/board-token.utils.test.ts:13; `toEqual([6, 8])` at :15 | PASS |
| D14 | 8. A sign with its resource and rate | `it('moors one sign per port, which carries its rate, and its resource when it has one')` at C/organisms/Board.test.tsx:135 | PASS |
| D15 | 8. Smaller than a token on the base board | `it('draws a port smaller than a number token on the base board')` at L/board/board-proportions.utils.test.ts:31; `toBeLessThan(…)` at :33 | PASS |
| D16 | 9. Waves in relief, slow and without jerks | routed to /visual-validation | routed to /visual-validation |
| D17 | 9. Still under reduced motion | `it('draws one still sea under reduced motion, …')` at L/sea/sea-canvas.adapter.test.ts:135; `dataset.sea).toBe('still')` at :138, `frames.size).toBe(0)` at :141 | PASS |
| D18 | 9. Mist with no shore, that never tells land from sea | `it('draws a shore around the land that is found, and none that tells what mist hides')` at L/board/board-layout.core.test.ts:120; `not.toContainEqual(centre)` at :126 | PASS |
| D19 | 9. The mist is still under reduced motion | `it('starts the drift of each mist at a moment of its own')` at C/molecules/PictureOnBoard.test.tsx:127; `toBe('motion-safe:animate-mist-drift')` at :130 | PASS |
| D20 | 10. A panel with each piece and its price, a missing card as an outline | `it('counts one empty outline per card the hand misses')` in C/organisms/BuildPanel.test.tsx; `toEqual([5, 2])` at :72 | PASS |
| D21 | 10. Over the log on the wide table | `it('opens the pieces over the log from « Construire », …')` at C/organisms/wide-table.test.tsx:295; `contains(panel)).toBe(true)` at :310. The board stays whole: `'stays still under the pieces, whole in the window, in a %s game'` at browser/board-size.browser.test.ts:217 | PASS |
| D22 | 10. The three improvements are in the panel | `it('offers the improvements of a cities game over its pieces, with the next cost')` in C/organisms/BuildPanel.test.tsx; the costs `'2'`, `'1'` at :129 | PASS |
| D23 | 10. Pressing a spot of the board still builds | `it('builds from the bubble of the pressed spot, at once')` at C/organisms/table-feel.test.tsx:185; `expect(listSent()).toEqual([expect.objectContaining({ type: 'place-road' })])` | PASS |
| D24 | 11. Close, bank with its rate, « Proposer » | `it('closes the draft, takes it to the bank at the rate it writes, or offers it, in that order')` in C/organisms/TradeActions.test.tsx; `toEqual([translate('cancel'), bank, translate('trade.send')])` at :94 | PASS |
| D25 | 11. « Finir le tour » is hidden while a draft is open | `it.each([PHONE, WIDE])('takes the end of the turn away while a draft is open, …')` at C/organisms/table-feel.test.tsx:261; `expect(findEnd()).toBeNull()` at :269 | PASS |
| D26 | 12. The seat being played opens with its whole name | `it('opens the seat that plays with its name, and leaves the others at their points and cards')` in C/organisms/SeatStrip.test.tsx; `toEqual(['Hugo'])` at :128 | PASS |
| D27 | 12. « À toi » on the viewer's turn | `it('names the own seat by the turn while it plays, …')` in C/organisms/SeatStrip.test.tsx; `toEqual(['À toi'])` at :139 | PASS |
| D28 | 13. Each line names its player | `it('writes the whole name of a player on a line of the log')` at C/organisms/GameSheets.test.tsx:119; `textContent).toContain(name)` | PASS |
| D29 | 13. Round on the own turn and in a rush, otherwise the latest line | `describe('selectLogButtonShape')`; `toBe('round')` at L/log-button.core.test.ts:25 and :30; the name at C/organisms/LogButton.test.tsx:163 | PASS |
| D30 | 13. A refusal shows its sentence, whoever plays | `it('shows the sentence of a refusal on any turn and in a rush')`; `toBe('refusal')` at L/log-button.core.test.ts:37 | PASS |
| D31 | 13. Always open on the wide table | `it('keeps the log open with its filters and its reactions tab, and no way to close it')` at C/organisms/wide-table.test.tsx:239 | PASS |
| D32 | 13. The clock next to the menu, then the reactions | `it('sets the clock between the menu and the reactions, …')` at C/organisms/BoardTopStrip.test.tsx:45; `nextElementSibling…toBe(translate('reaction.open'))` at :51 | PASS |
| D33 | 13. Menu at the top left, dice at the top right | routed to /visual-validation | routed to /visual-validation |
| D34 | 13. Red under ten seconds | `it('turns red for the last seconds, and only then')` at C/atoms/RunningClock.test.tsx:26; `toBe('font-clock text-no')` at :31 | PASS |
| D35 | 13. The shared clock ends the row of seats in a rush | `it('ends the row with the clock everyone shares, …')` in C/organisms/SeatStrip.test.tsx; `getAttribute('role')).toBe('timer')` at :165 | PASS |
| D36 | 14. One turn: the dice and the cards received | `it('tells the dice of the only turn, the cards it gave and why a bot played')` at domain/views/absence-summary.core.test.ts:120; `dice: FOREST_ROLL.dice, received: { wood: 1 }` | PASS |
| D37 | 14. Several turns: received, stolen, built, points before and after | `it('sums up several turns: …')` at domain/views/absence-summary.core.test.ts:143; `stolen: { wood: 1 }`, `points: { before: 1, after: 2 }` | PASS |
| D38 | 14. No other reader gets the summary | `it('says nothing to another seat, a spectator or a replay reader')` at domain/views/absence-summary.core.test.ts:394; `toBeNull()` at :395-397 | PASS |
| D39 | 15. « Fini » with the count of votes | `it.each(…)('writes « $label » on the one yellow button, which plays it')`; `label: 'Fini1/3'` at C/organisms/GameActionRow.test.tsx:106 | PASS |
| D40 | 15. The offer bar has a refusal and an acceptance | `it('answers with its two buttons, …')` in C/organisms/rush/RushOfferBar.test.tsx; `toEqual([['refuse'], ['accept']])` at :57 | PASS |
| D41 | 16. The other screens keep their content | No test holds the level of a bot on the join screen. `C/organisms/JoinScreen.test.tsx:158` asserts the face alone, so it passes with the loss of A25. A test with two bots of two levels would fail | FAIL (blocking) |
| D42 | 17. Bank and own seat's sheet | `it('shows the bank in the right column of a wide table, and in the own sheet of a phone')` at C/organisms/table-feel.test.tsx:233; `toHaveLength(6)` at :238 | PASS |
| D43 | 17. Pause of a rush | `it('shows the event die beside the dice and the rush pause')` at C/organisms/BoardStage.test.tsx:202; `findLabelled(translate('pause'))).not.toBeNull()` at :213 | PASS |
| D44 | 17. Spectators | `it('counts the spectators for the players, …')` at C/organisms/BoardStage.test.tsx:265; `textContent).toBe('3')` at :267 | PASS |
| D45 | 17. Plans | `it('plans a road during another turn and draws it as a ghost, sending nothing')` at C/organisms/GameScreen.test.tsx:171; `toHaveLength(1)` at :182 | PASS |
| D46 | 17. Barbarian track | `it('sets the barbarian track of a cities game between the panels and the log')` at C/organisms/wide-table.test.tsx:285 | PASS |
| D47 | 17. Setup steps | `it('shows the setup steps during the opening placement')` in C/organisms/GameActionRow.test.tsx; `children).toHaveLength(4)` | PASS |
| D48 | 17. Choice of a target | `it.each(…)('sends the answer pressed on the board during the turn of another seat, for $kind')` at C/organisms/GameScreen.test.tsx:413 | PASS |
| D49 | Edge: 24 letters in the open seat | `it.each(…)('wraps and is never cut %s')`; `toContain('wrap-anywhere')` at C/molecules/whole-names.test.tsx:65, with 24 letters. The two lines: routed to /visual-validation | PASS |
| D50 | Edge: 24 letters in a line of the log, the cards stay whole | `it('lets the gains and the reason of a refusal go under a whole name')` at C/organisms/GameSheets.test.tsx:129 with a name of 24 characters; ``toBe(`${name}1111`)``. The drawn ellipsis: routed to /visual-validation | PASS |
| D51 | Edge: touch area of 44 px in the strip | `it('gives each button of the strip above the board a touch area of 44 px')` at browser/board-size.browser.test.ts:267; `expect(missed).toEqual([])` at :289 | PASS |
| D52 | Edge: no WebGL2, or a lost context | `it('leaves the gradient once the graphics context is lost, …')` and `it('leaves the gradient without WebGL2, …')`; `toBe('gradient')` at L/sea/sea-canvas.adapter.test.ts:165 and :175 | PASS |
| D53 | Edge: a column of counts is aligned on its right edge | **structural:** `@utility digits { … text-align: right; }` at site/src/styles/tokens.css:494, used by `SeatCountsTable.tsx` and `LeaderboardItem.tsx` | PASS |
| D54 | Edge: no empty row after several turns that brought nothing | `it('shows no empty row after several turns that brought nothing')`; `toEqual([null, null, null])` at L/absence-sheet.core.test.ts:33 | PASS |
| D55 | Zero-defect: the wide event says live, still or gradient | `it.each(…)('says %s for the sea in the wide event of an entry carrying %s')` at api/src/realtime/socket.service.test.ts:152; `['sea.mode']).toBe(mode)` at :162 | PASS |
| D56 | Zero-defect: a picture that fails | `it('keep their plain colours when the pictures cannot be loaded')`; `toEqual(PLAIN)` at C/molecules/PaintedTile.test.tsx:81. The number: C/molecules/PictureOnBoard.test.tsx:95 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | New write paths | Is one added or changed? | None. `git diff <base>...HEAD -- 'apps/archipel/api/**'` filtered on `insert(`, `update(`, `delete(`, `onConflict` and `transaction(` prints nothing | PASS |
| E02 | `didEnterConnection` (api/src/realtime/realtime.service.ts:116), touched by the new field of the entry frame | Check-then-write | Held at write time by `.insert(socketConnectionTable).values(connection).onConflictDoNothing()` in `didRememberConnection`. Concurrent test `it('enters once when the same entry arrives several times at once')` at api/src/realtime/socket.service.test.ts:177, four entries in a `Promise.all`, then one row | PASS |
| E03 | `broadcastGame` and `readAbsence` | Decision on rows read earlier | Reads only. The summary is folded from the records of the same load, and nothing is written from it | PASS |
| E04 | Module-level state of the API | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the changed API files finds only `writableConnections` in `socket.service.test.ts:71`, a test double | PASS |

## Blocking findings

- A25 — the join screen no longer shows the level of a bot, while behaviour 16 keeps the content of that screen.
- D41 — no test holds that content, so the loss passes the suite.

## Non-blocking findings

- A24 — the rules open on a flat gradient instead of the live sea.
- B04 — the core spec says both « one row » and « a 2 x 2 grid » for the seats a spectator sees.
- B05 — two entries of `VOCABULARY.md` are wrapped badly.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A25 can be read another way. Behaviour 4 changes how a bot is shown, and the level icon stood inside the disc it replaces. If the operator wants the level gone from the invitation, the spec should say so, and both blocking rows fall.
- On a wide table a refusal is pinned at the top of the log. Can an open « Construire » panel cover it? For /visual-validation.
- While a refusal is live on the phone, « Construire » leaves the row and is reached from the own seat. Is that wanted for these seconds? The spec does not say.
- The « Construire » panel stays asked while a draft or an owed decision hides it, so it opens again afterwards. Is that wanted? The spec does not say.
- The least time between two frames is 32 ms, which allows 31.25 images a second on a screen whose period divides 32 ms, such as 125 Hz. Does « 30 at most » need to be that exact?
- The cost of the sea on a phone's battery is not measured. The spec accepts it.

## Verdict: FAIL
