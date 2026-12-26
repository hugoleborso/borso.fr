# Plan of the lagoon look

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

Paths are relative to `apps/archipel/`. `site/` stands for `site/src/`. A name in brackets after a new file is the blueprint it follows. A new `.core.ts` or `.utils.ts` ships with its `test-pure-unit` test, a new component with its `test-component-render` test.

The goal is the look of the mockups on every screen, and a game screen that always says what is happening. The smallest change that meets it keeps the rules, the port search, the camera gestures and the order of the hand, and replaces what is drawn.

## Slices

Each one leaves the app whole. The old look's names stay in place until the last one removes them.

1. **Turn the camera to 22 degrees and render the pieces again.** `lib.TILT`, every master, `pack.py`, the numbers of `figure-atlas.core.ts`, `CAMERA_TILT_DEGREES`.
2. **Draw the terrains and their sand from rendered pictures.** The tile atlas, its loading fallback, the scenery at 85 %.
3. **Draw the tokens, the ports and the mist of hidden tiles.** Dots in an arc, round wooden signs, short piers, drifting mist.
4. **Draw the live sea behind every screen.** One canvas, its three modes, its field in the wide event.
5. **Give the shared parts the Lagoon look.** Tokens, the two fonts, buttons, panels, sheets, cards, robot face.
6. **Put the large logo on the home screen and bring the other screens to the look.** Lobby, creation, join, account, groups, history, rules, settings, victory, replay, browser colours.
7. **Rebuild the row of seats and the strip above the board.** The seat being played opens, the menu, the clock, the reactions, the dice.
8. **Rebuild the row of actions and the log.** One yellow button, the log button round or wide, names in its lines, « Fini » and the offer bar of a rush.
9. **Open the pieces from « Construire ».** Prices with empty outlines, improvements, plans, over the log on the wide table.
10. **Give the trade panel its own actions.** Close, bank with its rate, « Proposer », and no end of turn while a draft is open.
11. **Sum up an absence.** The summary computed by the API, and its panel.
12. **Remove what the new look replaced.** Tokens, tests, Fraunces, the ship of a port, the drawn shore and slabs, unused components and labels, vocabulary, credits.

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Q Direction, behaviour 1, ADR-2026-12-26T1212 | Lagoon | `site/styles/tokens.css` gains the Lagoon tokens (ink `#0d3340`, soft ink `#48656e`, yellow `#ffc93c` with edge `#d99a10`, pale `#e6f4f3`, destructive `#c93a20`, dashed `#bdd3d5`, sea fallback `#0f7f8c`, radii 14, 22 and full, the two raised shadows). `raised-button.variants.ts`, `table-button.variants.ts`, `segment.variants.ts`, `card-face.variants.ts`, `SheetPanel`, `TableCard`, `IconButton`, `TextField` and `BottomNavigation` read them. The seat colours stay the app's own | New `site/components/lagoon-look.test.ts` [`test-source-invariant`]: one yellow tone, red only on `stop`, every drawn button round |
| Q Board, behaviour 5, ADR-2026-12-26T1214 | Relief at 22 degrees | `art/figures/lib.py` (`TILT`), `site/lib/board/board-tilt.utils.ts` (`CAMERA_TILT_DEGREES`), every master rendered again, offsets copied to `figure-atlas.core.ts` | `board-tilt.utils.test.ts` reads `TILT` from `lib.py` and expects the same number |
| Behaviour 5 | As large as the width allows | `board-opening.core.ts`: `CONTROL_KEEP_OUT_PIXELS` loses `action`, and `menu` widens to hold the clock and the reactions. `Board.tsx` loses the wood frame | `browser/board-size.browser.test.ts` still passes, and measures a board as wide as the window at 375 px |
| Q Size of the scenery, behaviour 6 | 85 % | New `art/figures/tiles.py`, one constant `SCENERY = .85`, a fixed seed per terrain. `render.py tiles` and `pack.py` write the new `site/assets/board-tiles.webp`. New `site/lib/board/tile-atlas.core.ts` [`core-lookup-table`] places each picture | `tile-atlas.core.test.ts`: every terrain and every overlay has a sprite inside the sheet |
| Behaviour 6 | One sand, no seam | `BoardDrawing.tsx` draws the sand of every land tile first, then the terrains, then the tokens. `PaintedTile.tsx` places the picture | `BoardDrawing.test.tsx` checks the order of the layers |
| Q Digits, Q Reach of Paytone One, behaviour 3 | Paytone One for titles, buttons and digits, Figtree elsewhere | `package.json` gains `@fontsource/paytone-one` and `@fontsource/oxanium`. `tokens.css`: `--font-display`, `--font-clock`, `--font-sans`. A new utility `digits` sets Paytone One and right alignment for a count. `text-room.utils.ts` holds the widths of Paytone One | `lagoon-look.test.ts` lists the font files imported, and refuses `tabular-nums` outside `font-clock` |
| Q Clocks, behaviour 3 | Oxanium | `atoms/RunningClock.tsx` sets `font-clock` itself, so no caller can forget it | `RunningClock.test.tsx` |
| Q Probability dots, behaviour 7 | Arc | `board-token.utils.ts`: `listPipCentres` places the dots on an arc. `NumberTokenMark.tsx` draws digits and dots over the rendered token, 6 and 8 in `#b93222` | `board-token.utils.test.ts`: every dot is inside the token and below the digits |
| Behaviour 7, input metric of whole digits | No cropped digit in Safari | `NumberTokenMark.tsx` and the port sign write their text at a font size of 20 units or more inside a scaled group, never below one unit | Gate 9 |
| Q Title of the home screen, behaviour 2 | Paytone One with a sand edge | `organisms/HomeScreen.tsx`, utility `title-sand` in `tokens.css` | Gate 8 against `lagon-accueil` |
| Q Tiles of the large logo, behaviour 2 | The terrains of the board | `art/figures/tiles.py` renders `logo` with fewer and bigger scenery and packs `site/assets/logo-island.webp`. New `atoms/LogoIsland.tsx` [`atom-plain`]. New `site/lib/sea/logo-land.utils.ts` [`utils-geometry`] gives the sea the same tiles as land | `logo-land.utils.test.ts` compares its tiles with the rows of `tiles.py` |
| Behaviour 4 | Round robot face in the seat's colour | New `atoms/RobotFace.tsx` [`atom-generated-illustration`]. `atoms/history/SeatDisc.tsx`, `BotSeatRow`, `LobbySeatRow`, `LogLine`, the seats and `HomeScreen` use it. `marker.bot` leaves the icon registry | `git grep -n "marker.bot\|vintage-robot"` prints nothing after slice 12, credits included |
| Q Size of the ports, behaviour 8 | 82 % of the first drawing | `art/figures/tiles.py` renders the sign and the pier. `port-placing.core.ts` keeps its search and moors a round sign: `traceSail` and `traceHull` become one `traceSign`. `board-port.utils.ts`, `board-proportions.utils.ts` hold the radius `.217` and the scales of the large and sea boards. New `molecules/PortSign.tsx` [`molecule-presentational`] replaces `PortShip.tsx` | `port-placing.core.test.ts`: the sign is smaller than the token on the base board, and covers no token, piece or control on any fixture |
| Q Hidden tiles, behaviour 9 | Mist | `HiddenTile.tsx` draws the rendered mist with a slow CSS drift. `board-layout.core.ts` gains `shoreCentres`, the revealed land only. `landCentres` keeps its present list, which the frame and the ports need | `board-layout.core.test.ts`: `shoreCentres` holds no hidden tile, and is the same whatever terrain the tile hides |
| Q How the sea moves, behaviours 1 and 9, ADR-2026-12-26T1213 | Drawn live | One canvas in `AppShell.tsx`, never one per screen. Under `site/lib/sea/`: `sea-map.utils.ts` [`utils-geometry`] (distance to the land), `sea-noise.utils.ts` [`utils-seeded-generator`], `sea-shader.utils.ts` [`utils-pure-module`], `sea-mode.core.ts` [`core-decision`] (`live`, `still`, `gradient`, and whether a frame is due), `sea-scene.store.ts` [`external-store-module`] (land and view on screen), `sea-canvas.adapter.ts` [`ref-callback-browser-api`]. New `organisms/LagoonSea.tsx` [`organism-imperative-bridge`] | `sea-mode.core.test.ts`: at most 30 frames a second, none while the page is hidden, one under reduced motion |
| Behaviour 9 | The shore follows the board | New `organisms/sea-shore.hook.ts` [`hook-stateful-helper`] publishes land and view to the store from `Board.tsx` and `HomeScreen.tsx`, and clears them on leaving | Gate 8 pans and zooms the board, and the foam stays on the shore |
| Q Build pieces on the wide table, behaviour 10 | Behind « Construire » at every width | New `organisms/BuildPanel.tsx` [`organism-presentational`] takes the choices of `build-choices.core.ts`. `BuildTile.tsx` becomes its row. New `site/lib/missing-cards.core.ts` [`core-projection`] says which cards of a price are held. On the wide table it covers the log of `TableSideColumn.tsx` | `missing-cards.core.test.ts`, and `BuildPanel.test.tsx` counts the outlines |
| Q City improvements, behaviour 10 | Inside « Construire » | `cities/ImprovementRow.tsx` moves into `BuildPanel.tsx`. Its row above the hand goes | `git grep -n "ImprovementRow" -- site/src/components/organisms/GameScreen.tsx` prints nothing |
| Behaviour 10 | Pressing a spot still works | `BoardStage.tsx` and `board-targets.core.ts` keep their path | `Board.test.tsx` unchanged and green |
| Behaviour 11 | The trade panel holds its actions | `TradeTray.tsx`: close, the bank with `trade.bankAtRate`, « Proposer ». `GameActionRow` keeps the slot of « Finir le tour » empty while a draft is open, so the board keeps its size | `GameScreen.test.tsx`: with a draft open no button is named « Finir le tour » |
| Behaviour 12 | The seat being played opens | New `organisms/SeatStrip.tsx` [`organism-presentational`] and `molecules/SeatTile.tsx` [`molecule-sized-to-the-fullest-table`] replace `OpponentStrip`, `OpponentPanel` and `OwnTile`. New `site/lib/seat-strip.core.ts` [`core-view-projection`] lists every seat, the viewer's included, and which one is open. The height of the row is constant | `seat-strip.core.test.ts`, and the browser test sees no change of the board across a turn |
| Q Names in the log, behaviour 13 | Names beside faces | `log-entries.core.ts` keeps the seat, `LogLine.tsx` writes the name, « Moi » for the viewer | `LogLine.test.tsx` with a name of 24 characters |
| Q Latest line of the log on the phone, behaviour 13 | Kept outside the viewer's turn | New `site/lib/log-button.core.ts` [`core-decision`]: `round`, `wide` or `refusal`. New `organisms/GameActionRow.tsx` [`organism-one-band-answering-the-moment`] replaces `GameBottomRow` and `CornerButton`, and maps every kind of `selectCornerAction` to the one yellow button | `log-button.core.test.ts`: a refusal shows its sentence on the viewer's turn and in a rush too |
| Q Button of the reactions, Q Clock under ten seconds, behaviour 13 | Beside the clock, red under ten seconds | New `organisms/BoardTopStrip.tsx` [`organism-presentational`] holds the menu, the clock, the reactions and the dice. `turn-clock.core.ts` gains `isClockUrgent` | `turn-clock.core.test.ts` at 9, 10 and 11 seconds. The browser test measures the touch area of each button of the strip, 44 px or more |
| Q Shared clock of a rush, behaviours 13 and 15 | End of the row of seats on the phone | `SeatStrip.tsx` takes the clock as its last cell in a rush. `rush-screen.core.ts` gives « Fini » and its count. `rush/RushOfferBar.tsx` floats above the row of actions | `SeatStrip.test.tsx`, and the browser test « stays still through two offers of a rush » |
| Q Summary after several turns away, behaviour 14 | As in the mockup | New `domain/views/absence-summary.core.ts` [`core-view-hiding-what-only-one-reader-may-see`] and its type in `live-message.types.ts`. New `organisms/AbsenceSheet.tsx` [`organism-presentational`] replaces the resume block of `GameSheets.tsx` | `absence-summary.core.test.ts`: one turn, several turns, nothing received, a spectator, another seat |
| Behaviour 16 | Same look on every other screen | `PageShell.tsx` and the shared atoms. No screen changes its content | Gate 6, and `scripts/browser/screens.ts` on each screen |
| Behaviour 17 | Everything stays reachable | The table under *Where each present control goes* | Gate 8 walks that table |
| Edge case, long nickname | Two lines in the open seat | `SeatTile.tsx`, `whole-names.test.tsx` | The browser test keeps its measure of whole names |
| Edge case, lost context | Gradient | `sea-canvas.adapter.ts` listens to `webglcontextlost` and stops. The gradient is the CSS background under the canvas | `sea-canvas.adapter.test.ts` [`test-node-adapter`] fires the event |
| Zero-defect, sea in the wide event | live, still or gradient | `domain/table-entry.core.ts` gains an optional `sea`. `api/src/realtime/socket.service.ts` writes `sea.mode`. A frame without it, or with an unknown value, still enters | `table-entry.core.test.ts` with an old frame and an unknown value, `socket.service.test.ts` |
| Zero-defect, picture that fails | Plain colour with the number | `figure-images.store.ts` also loads the tile sheet. `PaintedTile.tsx` draws a hexagon in the terrain's colour until it is ready | `PaintedTile.test.tsx` with a failed image |
| Changes, types | Records of the absence | **The spec says the records suffice. They do not alone.** A roll's record holds its dice and no card received (read in `action.types.ts`). The API folds the same records again and reads the hand before and after each one. No table, no column | A whole finished game folds in 9 to 18 ms (measured, 504 to 804 records) |
| Changes, database and records | None | None | `git diff --name-only origin/main -- apps/archipel/api/src/database` prints nothing |
| Files to change, `brass-rimmed-look.test.ts` | Held the old look | Deleted in slice 5, when `lagoon-look.test.ts` takes its rules that still hold | Gate 6 |
| Test strategy | iPhone simulator for the digits | Gate 9 | Gate 9 |
| Pattern coherence | Nothing is drawn or decided twice | `SeatStrip` absorbs three components, `GameActionRow` two. The canvas absorbs `LitSea` and `Shoreline`, the pictures `TileSlab`. `ogl`, which borso-fr uses, is not added: ADR-2026-12-26T1213 chose one shader of our own. No state library is added | Slice 12's greps |
| Out of scope | Rules, bots, sounds, music | (out of scope) | `git diff --name-only origin/main -- apps/archipel/domain/rules apps/archipel/api/src/bots` prints nothing |

### Where each present control goes

| Today | Phone | Wide table |
|---|---|---|
| Corner button: roll, end, pass, vote, setup, paused, wait | Yellow button of the row of actions. `wait` draws none | Bottom right of the board |
| Own tile and its sheet | Own seat in the row, which opens the same sheet | Own seat in the side column |
| Build tiles | « Construire » | « Construire », over the log |
| Plans, on another's turn | « Construire » inside the own seat's sheet, because the log fills the row | « Construire » stays beside the board |
| Bank | Its present sheet | Side column, as today |
| Pause of a rush, spectators, barbarian track | Their present places over the board | Same |
| Setup steps, choice of a target, confirmation | Row of actions, same mode logic | Same |

### The summary of an absence

```ts
interface AbsenceSummary {
  readonly reason: TakeoverReason;
  readonly turns: number;
  readonly dice: DicePair | null;
  readonly received: HandCardCounts;
  readonly stolen: HandCardCounts;
  readonly built: readonly { readonly piece: BuiltPiece; readonly count: number }[];
  readonly points: { readonly before: number; readonly after: number };
}
```

- It starts at the seat's last `seat-taken-over` record. A turn is a roll by the seat, or a shared roll in a rush.
- `received` is what a roll added to the hand. `stolen` is what another seat's record took without a trade. A discard and a trade are neither.
- `GameAnswer` and the `view` message carry `absence: AbsenceSummary | null`. It is null for every reader but the seat a robot holds. The message carries it because a player can be taken over with the page open.
- `domain/views/INVARIANTS.md` gains the rule that only that seat reads its summary.

## Mount-time contract

| State | External system | Call | History mode | When |
|---|---|---|---|---|
| Land and view of the board, or of the logo | WebGL canvas | `publishSeaScene(scene)` | N/A | first paint of the screen, then each change of view |
| Sea mode | Game socket | `sea` in the entry frame | N/A | when the socket opens, after the mode is known |
| Reduced motion, visible page | Canvas loop | `matchMedia` and `visibilitychange` | N/A | mount, then on change |

`index.html` and `manifest.webmanifest` also change their colour from `#4F3019` to `#0f7f8c`. They are static files, not a mirror of state.

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| The sea drains the battery or stutters. Its cost on a phone is not measured | high | 30 images a second at most, 1.5 pixels per point, map at a quarter, loop stopped when hidden | `sea-mode.core.test.ts`, then `sea.mode` in the wide event tells who draws it live |
| Several canvases exhaust the graphics contexts of iOS | high | One canvas for the whole app | `AppShell.test.tsx` counts one canvas after five changes of screen. `sea.mode = gradient` rises in the wide events |
| The foam draws a shore under the mist and tells where land is | high | The sea reads `shoreCentres` only | The test of `shoreCentres`, and gate 8 on the sea board |
| Digits still cropped in Safari. The cause, a font size below one unit, is inferred | high | Text drawn large inside a scaled group | Gate 9, before the merge |
| The summary shows a card the seat could not know, or shows it to another | high | Null for any other reader. A theft names the card only to its victim, as the log does | `absence-summary.core.test.ts` and `seat-view` tests |
| The board changes size when a seat opens or a draft hides the end of the turn | high | Constant heights, reserved slots | `browser/board-size.browser.test.ts` |
| An old page open during the deploy sends a frame without `sea`, or gets an unknown `absence` | medium | Both optional in their schemas | `table-entry.core.test.ts`, `game-cache.core.test.ts` |
| The new pictures weigh too much on a phone network. One sheet of two tiles at 480 px a unit weighs 48 kB at quality 75 (measured) | medium | One picture per terrain, webp, loaded once | Gate 2 prints each asset. The agent of slice 2 writes the weight in its report |
| Blender draws a piece differently from another version | medium | `bpy` 5.3.1, as the art README asks (measured in the ready environment) | The offsets `pack.py` prints differ for a piece nobody changed |
| `GameScreen.tsx` passes the limit of 300 lines | low | The strip, the row of actions and the panel are organisms of their own | `max-lines` at commit |
| Sideways or 320 px screens lose a control | medium | One layout tied to the room, no rule for one height | `scripts/browser/screens.ts` on the game, the home and the build panel |

## Pre-flight gates

Outputs are from this tree on 2026-12-26, before any code.

1. `pnpm --filter @borso-app/archipel run test:core`.
   Base: `Test Files 322 passed (322)`, `Tests 3470 passed (3470)`.
2. `pnpm --filter @borso-app/archipel build`.
   Base: passes. `figure-bodies` 176.98 kB, `figure-shadows` 34.71 kB, Fraunces 18.10 kB, script 1,014.68 kB.
3. `pnpm --filter @borso-app/archipel run test:browser`. Slices 1, 3, 7, 8, 9 and 10 run it.
   Base: `Test Files 2 passed (2)`, `Tests 130 passed (130)`.
4. The pictures can be rendered: `DEC=.85 /tmp/claude-0/s/596737756571/scratchpad/ds/venv/bin/python board.py lagon <out>.png 5.2 24 tiles`, from a copy of `spec/prototypes/`.
   Base: saved, 1175 by 644 px, two tiles with their sand, scenery and token. `bpy` is 5.3.1.
5. `pnpm --filter @borso-app/archipel run test:e2e api/src/realtime/socket.service.test.ts api/src/games`, for slices 4 and 11.
   Base: `Test Files 2 passed (2)`, `Tests 57 passed (57)`.
6. After slice 12, from the root, `git grep -lE "brass|\boak-|parchment|gold-light" -- apps/archipel/site`, then the same with `Fraunces|fontsource/fraunces` and with `PortShip|port-ship|harbour`, each on `apps/archipel`. The first two print nothing. The third may print the harbour words of `VOCABULARY.md` and `api/src/bots/casual-trade.core.test.ts`, which are not the picture.
   Base: 68 files for the first, 4 for the second.
7. `/technical-validation docs/features/archipel/lagoon-look/spec/spec.md`.
8. `/visual-validation docs/features/archipel/lagoon-look/spec/spec.md`, at 375 and 1280 px, against the mockups.
9. `scripts/iphone.sh <steps file> <output folder>` on the preview of the pull request, because the simulator opens public addresses only. It opens a board with a 6, an 8, a 10 and a 12 and shoots it whole and zoomed. It runs after `/open-pr` and before the merge.
10. `human:` compare those pictures with the operator's screenshots of cropped digits. The session does it, not the operator.

## Open questions / unknowns

None blocks the implementation. Three choices were made here and belong in the pull request:

- On the phone, a plan made on another's turn starts from the own seat's sheet, because the mockup gives the whole row to the log.
- The summary of an absence is computed by the API, not by the page, because the records alone do not name the cards received.
- The sea's cost on a real battery stays unknown. The spec already accepts it.

## Missing technical skills

- Blender pictures: how to render, pack and copy the offsets lives in `art/figures/README.md` and in no skill.
- WebGL: nothing tells an agent how to check a shader on a real phone's chip. The simulator does not have one.
