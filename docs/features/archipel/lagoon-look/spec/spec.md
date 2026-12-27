# Archipel looks like its own icon, and every screen says what is happening

## Perspectives confronted

- [x] **Client / business**: the operator played on an iPhone and listed what was wrong, with three screenshots (2026-12-26).
- [x] **Product**: the operator answered the mockups of six seats and of the sea, cities and rush games with « Parfait », and asked for the players' names in the log and for the terrain tiles on the large logo (2026-12-26).
- [x] **Tech-lead**: a prototype of the live sea settled how it is drawn, and three ADRs hold the fonts, the sea and the pictures (2026-12-26).
- [x] **Developer**: the elements of the present game screen were listed against the mockups. Two were missing, the button of the reactions and the latest line of the log, and both now have a place (2026-12-26). The operator then said to go ahead.
- [x] **Designer**: the operator chose Lagoon among three directions, then its fonts, scenery size and probability dots on mockups (2026-12-26).

## Why

Friends play Archipel on their phones. The operator finds the game itself excellent and its look wrong. He also lost a trade, because he pressed the end of his turn while his offer was still a draft, and he met screens where he could not tell what was happening.

- **Output metric:** friends start another game without being asked. It is read in the count of games per week, never by a validation run.
- **Input metrics:**
  - A drafted offer is sent, or cancelled on purpose. The end of the turn cannot be pressed while a draft is open.
  - Every screen of a running game names its state.
  - Every number of the board is drawn whole, in Safari too.
- **Seen in the field** (operator, on an iPhone, 2026-12-26): the wrong logo on the home screen, ugly corner radii and background, a board tilted too far, cropped digits, stretched ports, build buttons that take the bottom of the screen, an ugly robot icon.

## Result

Mockups: <https://claude.ai/artifact/Ptq2vdoPHXj9Pa6vXAzERX>, pages « Lagon », « Lagon, 6 joueurs et modes » and « Lagon, ordinateur ». They are drawn at 390 and 1280 px. The other pages hold the choices that were compared.

**Audience:** every player of archipel.borso.fr. The mockups are private to the operator. The script that rendered the boards and the prototype of the sea are in [`prototypes/`](./prototypes), as references to read and never code to ship.

## Use cases / edge cases

### The look

1. The sea of the app icon is the background of every screen. Panels are plain white and very round. One yellow marks the main action, and red marks a destructive one.
2. The home screen shows the island in the shape of an A, the app's real logo, in large. Each of its tiles is a terrain of the board in relief, with fewer and bigger trees, sheep, bricks, sheaves and mountains so that they read at that size. It stands above the name « Archipel » in Paytone One with a sand-coloured edge.
3. Titles, buttons and every digit are in Paytone One, except the clocks, which are in Oxanium, whose digits share one width. Every other text is in Figtree.
4. A bot is shown by a round robot face in the colour of its seat.

### The board

5. The board stays in relief, seen from a camera tilted 22 degrees instead of 38. It is as large as the width allows. This replaces the angle of behaviour 1 of [table-feel](../../table-feel/spec/spec.md).
6. Trees, sheep, bricks, sheaves and mountains are at 85 % of their first mockup size. Tokens, pieces and the robber keep theirs.
7. A token shows its number whole, with small probability dots in an arc along its lower edge. 6 and 8 are red.
8. A port is a round wooden sign on short piers, with its resource and rate. It is smaller than a number token on the base board. This replaces the ship of behaviour 4 of table-feel.
9. The sea has waves in relief that move slowly and without jerks. With reduced motion asked by the device, it is still.

   A hidden tile of the sea game is a bank of mist in relief that drifts slowly, with no shore under it, so it never tells land from sea. With reduced motion it is still.

### Playing

10. The build pieces leave the bottom of the screen, at every width. A « Construire » button opens a panel with each piece and its price, where a missing card is an empty outline. On the wide table the panel opens over the log, so the board stays whole. In the cities game it also holds the three improvements, which leave the row above the hand. Pressing a buildable spot of the board still builds there.
11. The trade panel holds its own actions: close, the bank with its rate, and « Proposer ». « Finir le tour » is hidden while a draft is open.
12. The seat being played opens with its whole name, or « À toi » on the viewer's turn. The others show their colour, points and cards.
13. Each line of the log names its player, beside their face or their bot's. On the phone the log opens from a button. On the viewer's turn, and in a rush, it is round. Otherwise it fills the row and shows the latest line, name included. A refused action always shows its sentence there, whoever plays. On the wide table the log is always open. The menu stays at the top left of the board and the last dice at its top right. The clock leaves the corner button and stands next to the menu, and the button of the reactions follows it. The clock is red under ten seconds. In a rush on the phone the shared clock stands at the end of the row of seats, because no seat is open.
14. After an absence, a panel says that a robot played. For one turn it lists the dice and the cards received. For several turns it sums up the cards received, the cards stolen, what was built, and the points before and after.

15. In a rush, the button that ends the turn reads « Fini » with the count of votes, and an offer received is a bar above it with a refusal and an acceptance.
16. Every other screen of the app (lobby, creation, join, account, groups, history, rules, settings, victory) takes the same sea, panels, buttons and fonts, with its content and its layout unchanged.
17. Everything the game screen shows or does today that no behaviour above changes stays reachable: the bank, the own seat's sheet, the pause of a rush, the spectators, the plans, the barbarian track, the setup steps and the choice of a target.

### Edge cases

- A nickname of 24 characters fits the open seat on two lines. In a line of the log it is cut with an ellipsis before the cards are.
- Every button of the strip above the board has a touch area of 44 px, even when it is drawn at 38.
- Without WebGL2, or once the graphics context is lost, the sea is a plain gradient and the game plays on.
- The digits of Paytone One have different widths (444 to 679 thousandths of the font size, measured 2026-12-26). A running clock in it would shake, which is why clocks have their own font. A column of counts is aligned on its right edge.
- A robot that played several turns and received nothing shows no empty row.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Direction | Lagoon, sea chart, poster | Lagoon (operator, 2026-12-26) |
| Board | flat, or in relief with less tilt | In relief, 22 degrees (operator, 2026-12-26) |
| Size of the scenery | 100, 85 or 70 % | 85 % (operator, 2026-12-26) |
| Digits | ten fonts compared | Paytone One, for every digit of the app (operator, 2026-12-26) |
| Probability dots | arc, tight line, none | Arc (operator, 2026-12-26) |
| Title of the home screen | eight fonts compared | Paytone One (operator, 2026-12-26) |
| Reach of Paytone One | everywhere, or titles, buttons and digits | Titles, buttons and digits, Figtree elsewhere (operator, 2026-12-26) |
| Build pieces on the wide table | behind « Construire » as on the phone, or always visible | Behind « Construire » at every width (operator, 2026-12-26) |
| Clocks | Paytone One with fixed slots, or a font of their own | Oxanium, among six fonts compared (operator, 2026-12-26) |
| Size of the ports | as first drawn, or smaller | Smaller, 82 % on the base board (operator asked, 2026-12-26) |
| Hidden tiles of the sea game | a question mark, or mist | Mist (operator, 2026-12-26) |
| City improvements | a row always visible, or inside « Construire » | Inside « Construire » (operator, 2026-12-26) |
| Shared clock of a rush | on the board, or in the row of seats where no seat is open | In the row of seats (operator, on the mockups, 2026-12-26) |
| Clock under ten seconds | same colour, or red | Red (operator, on the mockups, 2026-12-26) |
| Button of the reactions | next to the log button, or next to the clock | Next to the clock (author, 2026-12-26), because the row of the log is full at 375 px |
| Latest line of the log on the phone | removed with the bar, or kept | Kept outside the viewer's turn (author, 2026-12-26), so the screen says what is happening |
| Names in the log | faces alone, or faces and names | Names too (operator asked, 2026-12-26) |
| Tiles of the large logo | plain, or the terrains of the board | Terrains (operator asked, 2026-12-26) |
| Summary after several turns away | as in the mockup, or the whole list | As in the mockup (operator, 2026-12-26) |
| How the sea moves | drawn live by the graphics chip, or a looped image | Drawn live, at 30 images per second at most (author, after a prototype, 2026-12-26). Its cost on a phone's battery is not measured. |

**Out of scope:** the rules, the bots, the sounds, music.

## Decided after the go

| Decision | Refused option | Why |
| --- | --- | --- |
| A gold crown stands above the winner's disc on the victory screen | The laurels alone | It says at once who won |
| All closed seats of a row share one layout, picked by the widest | Each seat fits its own counts | Faces and counts stay aligned |
| The answers to an own offer share one height of colour band per row | Each band fits its own name | Their marks line up |
| The cards of the latest log line shrink to the room left | Hide some gains, or let them leave the pill | Every gain stays readable where it was |
| After a reload the latest roll shows its dice without the cards received | Send the gains again | The page works the gains out from the change it saw, as before this feature |
| With six seats, sea and cities at 720 px high, the bank hides while the build panel is open | Shrink the seats or the panel | The bank is one tap away, and the seats are read all the time |

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| ADR-2026-12-26T1212 | Lagoon replaces the brass-rimmed buttons and Fraunces, with Paytone One, Figtree and Oxanium | Tokens, fonts, buttons, credits |
| ADR-2026-12-26T1213 | The sea is drawn live by one shader of our own | Battery, reduced motion, browsers without WebGL2 |
| ADR-2026-12-26T1214 | Tiles, tokens, ports, mist and the large logo are pictures rendered by the scripts of the pieces | Camera angle, atlas, digits as text |

## Changes

### Types / domain model

None known. The summary of an absence is computed from the records `listAwayEntries` already reads.

### Database changes

None.

### Records

No table is created.

### Files to change

The plan lists them. The entry points, under `apps/archipel/`, are:

- `site/src/styles/tokens.css`, `components/atoms/raised-button.variants.ts` and `table-button.variants.ts` for the look, with `brass-rimmed-look.test.ts`, which holds the old one.
- `HomeScreen.tsx` for the large logo.
- `BoardDrawing.tsx`, `PaintedTile.tsx`, `NumberTokenMark.tsx`, `PortPiers.tsx`, `PortShip.tsx`, `HiddenTile.tsx`, `Shoreline.tsx` and `board-tilt.utils.ts` for the board.
- `GameScreen.tsx`, `BoardStage.tsx`, `GameBottomRow.tsx`, `GameDock.tsx`, `LogStrip.tsx`, `LogLine.tsx`, `ImprovementRow.tsx`, `OpponentStrip.tsx` and `TableSideColumn.tsx` for the game screen.
- `game-icons.core.ts` for the robot, and `away-entries.core.ts` for the summary of an absence.
- `art/figures/` for the pictures.

### Test strategy

- **Unit tests** on the summary of an absence, the camera's geometry, the map of the sea and the choice of the round or wide log button.
- **Visual validation** walks behaviours 1 to 17 at 375 px and at 1280 px, in Safari on an iPhone simulator for the digits.
- The browser test of behaviour 14 of table-feel, that nothing resizes the board, still passes.
- A green run proves the input metrics, not that friends play more.

## Production strategy

### Analytics

No event is added. The output metric is read in the count of games started per week, already in the database. The input metrics are held by the tests above, because each one is a property of the screen and not a habit of the player.

### Zero-defect strategy

- A phone that cannot draw the live sea gets the gradient, and the wide event of its game connection names how the sea is drawn (live, still or gradient). The site has no error channel of its own today, and this spec adds none.
- A picture of the board that fails to load leaves the tile in its plain colour with its number, so the game stays playable.
