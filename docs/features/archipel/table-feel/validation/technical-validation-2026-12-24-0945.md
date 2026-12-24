# Technical validation — Archipel feels like a table: one perspective, a pace you can follow, and a board you act on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/wonderful-keller-ooqrm9
- Base: d011c159dc7596bdd6089b76f130405c1621071c
- Run at: 2026-12-24T10:00:17Z
- Round: 2
- Reviewed: a6597662d49b4cc4ccecfd3785bffae60e57a141
- Touched workspaces: @borso-app/archipel, and the root `lint-rules/`

This round reads the commits made since `1870fd5da148c58329597b7e502f84d20fac0fa0`, the SHA of the [first round](./technical-validation-2026-12-24-0700.md). The other rows stand there.

The commits carry new scope. The operator asked for no side stripes, a thin turn frame and the game's own pieces as icons, so the spec rewrote behaviour 22 and added 27 and 28. Those three get rows in A and D. Behaviour 24 was also amended.

`a6597662d` merges `main`. The feature's files come from the four first-parent commits before it. What the merge brought to `mois-des-darons` is not reviewed here.

3 use cases routed to /visual-validation; out of scope for this report. They are the D rows whose verdict says so.

Paths are relative to `apps/archipel/`. `organisms/`, `molecules/` and `atoms/` stand for `site/src/components/<name>/`, and `lib/` for `site/src/lib/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 22 | At most a hairline of 2 px in the colour of the seat that plays, on the wooden frame, with no glow over the board | atoms/TurnFrame.tsx, `TurnFrame`; organisms/Board.tsx, `Board` | `absolute inset-1 z-1 border-2` inside `bg-frame-wood … p-1.5`, so the line sits between 4 and 6 px of a 6 px frame. `turn-edge` and `turn-glow-inner` are deleted | PASS |
| A02 | 22 | On the viewer's own turn, the own tile and the hand are lit as no opponent's panel is | molecules/OwnTile.tsx:37; organisms/HandRow.tsx:35 | `isActive ? 'turn-glow' : 'shadow-button'` and `{ 'turn-warmth': isLit }`. An opponent's panel gets `outline-gold outline-3` | PASS |
| A03 | 22 | In a rush, no seat is lit | organisms/Board.tsx, `Board`; organisms/GameScreen.tsx, `isLit` | `light === null ? null : <TurnFrame` and `isLit={ownPanel?.isActive === true}`, the same flag the own tile reads | PASS |
| A04 | 27 | No card, tray, row or notice has a coloured stripe on one side | TradeTray, RushOfferBar, StealSheet, CreateSeatsScreen, BotSeatRow, OwnTile, AccountNotice, ProgressCardSheet | All eight stripes are gone. A grep of `site/src` for one-sided borders finds only the 2 px dashed line of `DiceHistogram.tsx` | PASS |
| A05 | 27 | The proposer is told by the name chip, a seat in a list by a swatch or a piece | organisms/GameDock.tsx, `offer-proposer`; molecules/BotSeatRow.tsx, `ColourDisc` | `ring-1 ring-piece-outline/50` on the chip; `<ColourDisc fill={paint.body} ink={paint.ink} size={40} isDashed>` | PASS |
| A06 | 27 | A lint rule refuses the stripe | lint-rules/no-one-sided-stripe.js; .oxlintrc.json | `"borso/no-one-sided-stripe": "error"`. It is off for `mois-des-darons`, whose `TextField.tsx` and `CopyField.tsx` do carry `border-b-3`, as the commit says. B03 gives its gap | PASS |
| A07 | 28 | The six pieces are shown by the rendered figures | atoms/figure-icons.core.ts:5-19; molecules/ConceptIcon.tsx | `'action.place-road': 'road-rising'` and the rest, drawn by `<FigureBody`. `IconConcept = Exclude<ShownConcept, FigureConcept>` makes a drawn icon for them a type error | PASS |
| A08 | 28 | On the tiles, the bubble, the main button, the setup steps, the log and the seat panels | molecules/BuildTile.tsx, BoardChoice.tsx, CornerButton.tsx, LogLine.tsx, SeatDetail.tsx; organisms/GameBottomRow.tsx, `SetupSteps` | Each renders `<ConceptIcon`, or `<IconButton … figureColour={colour}` for the bubble | PASS |
| A09 | 28 | In the colour of the player concerned, the viewer's own where the choice is theirs | molecules/LogLine.tsx, `renderPart`; lib/panel-status.core.ts, `selectOwnColour` | `colour={actor?.colour ?? null}` in the log, `selectOwnColour(view, seatColours)` for the bubble and the button | PASS |
| A10 | 28 | A piece that cannot be built now is quieter | molecules/BuildTile.tsx, `ConceptIcon` | `{ 'opacity-55': !isAvailable }` | PASS |
| A11 | 24, amended | The exception covers every purchase but a road or a ship | api/src/bots/casual-trade.core.ts, `listCityCosts` | `return [...improvements, defender, wall].filter(({ isOpen }) => isOpen)` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A23 | `6ec5a8b89`. api/src/bots/casual-trade.core.ts adds `DEFENDER_COSTS.build` and `WALL_COST`, each open only when the seat has a legal spot. The defender and wall hands of round 1 now give `refuse`. The ship case was settled by amending the spec, see Notes | PASS |
| R02 | D52 | `6ec5a8b89`. api/src/bots/casual-trade.core.test.ts:57 `refuses extra cards for the card of a defender it can build now`, `expect(sellOre(settled)).toBe('refuse')`; :69 for the wall, `expect(sellBrick(city)).toBe('refuse')`; :88 `gives away a card that pays for a ship it can place now` | PASS |
| R03 | C04 | `73f67554f` and `6ec5a8b89`. C06 scores 100 %, and each of the 21 files listed in round 1 is at 100 % | PASS |
| R04 | B04 | `73f67554f`. lib/held-roll.hook.test.tsx and lib/trade-desk.hook.test.tsx exist, and both hooks score 100 % | PASS |
| R05 | B03, non-blocking | `6ec5a8b89`. `unless the card asked breaks a purchase other than a road or a ship it can make now` at api/src/bots/INVARIANTS.md matches the code | PASS |
| R06 | D55, non-blocking | `6ec5a8b89` says a seeded test holds the acceptance. api/src/bots/bot-policy.core.test.ts:486, `expect(three).toBeGreaterThanOrEqual(0.8)` and `expect(two).toBeGreaterThanOrEqual(0.65)`, in the base game and in cities | PASS |

D59 and D60 of round 1 were neither fixed nor dismissed. They stay open and non-blocking.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>`, then the same over `apps lint-rules` | exit 0 both times | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | read in the diff | None added | PASS |
| B03 | Standards 08: `rejects a stripe over 2 px wide on one side of a box, as a class … or an inline borderLeft` | probe file linted, then deleted | The rule reads pixels only. `className="border-l-[0.5rem]"`, `style={{ borderLeft: '0.5rem solid red' }}` and `className="border-l-4!"` all pass, though each paints more than 2 px. `border-l-4` is refused. No file uses the three forms today. Introduced: this branch. Fix size: one file, lint-rules/no-one-sided-stripe.js:7 | FAIL (non-blocking) |
| B04 | Standards checklist, 01: "a definition in a `VOCABULARY.md` … still true" | read | `on the frame of the board, with a glow on the player's own turn` at VOCABULARY.md, *Turn light*. The frame has no glow any more, and the own tile and hand carry the light. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |
| B05 | Every other `reviewer` bullet, on the files round 1 never read and on the changed parts of the others | read | No finding. The new `Stryker disable` reasons in port-placing.core.ts and bot-trade.core.ts:163 are true | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel run test:core --changed 1870fd5da148c58329597b7e502f84d20fac0fa0 --coverage --reporter=verbose` | 0. 128 files, 1731 tests, coverage 100 %. It ran `table-feel.test.tsx`, `figure-icons.core.test.ts` and `casual-trade.core.test.ts` | PASS |
| C02 | @borso-app/archipel | `… run test:e2e --changed <reviewed-sha> --reporter=verbose` | 0. 12 files, 147 tests. It ran `forced-steal.test.ts` and `play.controller.test.ts` | PASS |
| C03 | @borso-app/archipel | `… run test:browser --reporter=verbose` | 0. 54 tests in `board-size.browser.test.ts` | PASS |
| C04 | root | `pnpm exec vitest run lint-rules/no-one-sided-stripe.test.js scripts/ci-runtime-budget.test.ts --reporter=verbose` | 0. 2 files, 35 tests | PASS |
| C05 | @borso-app/archipel | `… run typecheck` | 0 | PASS |
| C06 | @borso-app/archipel | `scripts/mutate-changed.sh 1870fd5da148c58329597b7e502f84d20fac0fa0 <each gated file of the feature's commits>` | 0. Score 100 %: 2722 killed, 1 timed out, 0 survived, 0 not covered | PASS |
| C07 | @borso-app/archipel | Every `*.utils.ts` has a sibling test | No `*.utils.ts` was added | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 22. A hairline at most, and no glow, whoever plays | `frames the board with a hairline at most, and no glow, whoever plays` at organisms/table-feel.test.tsx:361, `expect(classes).toContain('border-2')` and `expect(classes.filter((name) => /shadow\|glow\|ring\|outline/u.test(name))).toEqual([])` | PASS |
| D02 | 22. The frame takes the colour of the seat that plays | `takes the colour of the seat whose turn it is` in lib/turn-light.core.test.ts, `fill: paintPlayerColour('blue').fill` | PASS |
| D03 | 22. The panel is marked by an icon, and the others are quieter | `lights the panel of the seat that plays, or the own tile and hand, and nobody in a rush` at organisms/table-feel.test.tsx:345, `expect(listMarked()).toEqual(['1'])` and `expect(listQuiet()).toEqual(['2', '3'])` | PASS |
| D04 | 22. The hand is lit on the own turn only | Same test, `expect(isHandLit()).toBe('false')` at :348 and `.toBe('true')` at :352 | PASS |
| D05 | 22. The own tile is lit on the own turn only | `keeps the own tile first in the band of the %s, lit and marked on the own turn only` in organisms/GameBottomRow.test.tsx:280, `expect(playing?.className).toContain('turn-glow')`, and `not.toContain` at :284 | PASS |
| D06 | 22. Nobody is lit in a rush | organisms/table-feel.test.tsx:345, `expect(findFrame()).toBeNull()` and `expect(listMarked()).toEqual([])` after `phase: 'rush-live'` | PASS |
| D07 | 22. The change of player is animated once, and at once with reduced motion | A motion only a browser shows | routed to /visual-validation |
| D08 | 27. A lint rule refuses the stripe | lint-rules/no-one-sided-stripe.test.js, `invalid` cases such as `border-l-4`, `errors: stripes(1)` | PASS |
| D09 | 27. A seat in a list is told by a swatch | organisms/CreateSeatsScreen.test.tsx:162, `expect(swatches).toStrictEqual([…])`; organisms/LobbyScreen.test.tsx:145 for the bots | PASS |
| D10 | 27. No stripe is left on any screen | **structural:** the rule runs as an error over the whole site, and B01 is clean | PASS |
| D11 | 28. The build tiles and the own tile show the pieces, in the viewer's colour | `shows the builds of a $name game by their pieces, in the colour of the viewer` at organisms/table-feel.test.tsx:379, `toEqual(figures.map((figure) => `red ${figure}`))`, in a base, a sea and a cities game | PASS |
| D12 | 28. The setup steps and the main button | `shows the setup by its pieces, on the steps and on the main button` at organisms/table-feel.test.tsx:388, `expect(listFigures('[data-corner]')).toEqual(['red road-rising'])` | PASS |
| D13 | 28. The bubble in the viewer's colour, a seat panel in its own | `shows the pieces of the bubble in the colour of the viewer, and those of a seat in its own` at organisms/table-feel.test.tsx:399, `'blue settlement'` | PASS |
| D14 | 28. The log, in the colour of who built | `shows a build by its piece, in the colour of who built, and its filter in the own colour` at organisms/LogSheet.test.tsx:158, `toEqual(['blue road-rising'])` | PASS |
| D15 | 28. No drawn icon stays for a piece | `leaves no drawn icon behind for a concept a piece shows` in atoms/figure-icons.core.test.ts, `expect(Object.keys(ICON_OF_CONCEPT).filter(isFigureConcept)).toEqual([])` | PASS |
| D16 | 28. A piece that cannot be built is quieter but recognisable | A look only a browser shows | routed to /visual-validation |
| D17 | 28. Each piece reads at its size, 18 px in the log included | A look only a browser shows | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None changed since round 1 | Did a write path or a per-process state move? | The API files changed are `bot-trade.core.ts`, `casual-bot.core.ts`, `casual-trade.core.ts` and `due-work.core.ts`. They are pure, with no `insert(`, `update(`, `delete(` and no module-level state: their only module-level sets are read-only constants, such as `RESTING_PHASES`. `fitToOwnOffer` in `due-work.core.ts` keeps its result, because only a bot's offer has an expiry and `canOffer` allows a bot one open offer | PASS |

## Blocking findings

None.

## Non-blocking findings

- B03 — The stripe rule misses a width in `rem` and the `border-l-4!` form.
- B04 — The *Turn light* entry of `VOCABULARY.md` still puts a glow on the frame.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Does the operator agree that an Amateur gives away the card of a ship it can build now? Round 1 reported it as a defect. `6ec5a8b89` fixed the defender and the wall, and changed the spec to except the ship as it does the road. The commit message does not say so.
- Should `CREDITS.md` drop `house` and `visored-helm`? The registry it describes no longer bundles them.
- Do the new win rates of the ADR hold, such as 42.3 % over 1200 cities games? They were not measured again here. The acceptance floors are, by the seeded test of R06.

## Verdict: PASS
