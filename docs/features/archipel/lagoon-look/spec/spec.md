# Archipel looks like its own icon, and every screen says what is happening

> ⚠️ Missing Product discussion: the mockups of six seats and of the sea, cities and rush games wait for the operator's answer.
> ⚠️ Missing Tech-lead discussion: the live sea has no prototype yet.
> ⚠️ Missing Developer discussion.

## Perspectives confronted

- [x] **Client / business**: the operator played on an iPhone and listed what was wrong, with three screenshots (2026-12-26).
- [ ] **Product**: open, see the flag above.
- [ ] **Tech-lead**: open, see the flag above.
- [ ] **Developer**: open.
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

**Audience:** every player of archipel.borso.fr. The mockups are private to the operator.

## Use cases / edge cases

### The look

1. The sea of the app icon is the background of every screen. Panels are plain white and very round. One yellow marks the main action, and red marks a destructive one.
2. The home screen shows the island in the shape of an A, the app's real logo, above the name « Archipel » in Paytone One with a sand-coloured edge.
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

10. The build pieces leave the bottom of the screen, at every width. A « Construire » button opens a panel with each piece and its price, where a missing card is an empty outline. On the wide table the panel opens over the log, so the board stays whole. Pressing a buildable spot of the board still works as today.
11. The trade panel holds its own actions: close, the bank with its rate, and « Proposer ». « Finir le tour » is hidden while a draft is open.
12. The seat being played opens with its whole name, or « À toi » on the viewer's turn. The others show their colour, points and cards.
13. The log opens from a round button. The menu stays at the top left of the board and the last dice at its top right. The clock leaves the corner button and stands next to the menu.
14. After an absence, a panel says that a robot played. For one turn it lists the dice, the cards received and the end of the turn. For several turns it sums up the cards received, the cards stolen, what was built, and the points before and after.

### Edge cases

- A nickname of 24 characters fits the open seat on two lines.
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
| City improvements | a row always visible as today, or inside « Construire » | Open, drawn inside « Construire » |
| Shared clock of a rush | on the board, or in the row of seats where no seat is open | Open, drawn in the row of seats |
| Clock under ten seconds | same colour, or red | Open, drawn in red |
| Button of the reactions | next to the log button, or elsewhere | Open, no mockup shows it yet |
| Summary after several turns away | as in the mockup, or the whole list | Open |
| How the sea moves | drawn live by the graphics chip, or a looped image | Open, after a prototype measured on a phone |

**Out of scope:** the rules, the bots, the sounds, music.

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| To write | Lagoon replaces the brass-rimmed buttons and Fraunces of ADR-2026-12-23T1815 | Tokens, fonts, buttons |
| To write, after the prototype | How the sea is drawn | Battery, reduced motion, phones without the needed graphics support |

## Changes

### Types / domain model

None known. The summary of an absence is computed from the records `listAwayEntries` already reads.

### Database changes

None.

### Records

No table is created.

### Files to change

To write with the plan. The known entry points are `HomeScreen.tsx`, `GameDock.tsx`, `NumberTokenMark.tsx`, `PortShip.tsx`, `board-tilt.utils.ts`, `game-icons.core.ts`, `site/src/styles/` and the `TILT` of `apps/archipel/art/figures/lib.py`.

### Test strategy

- **Unit tests** on the summary of an absence and on the camera's geometry.
- **Visual validation** walks behaviours 1 to 14 at 375 px and at 1280 px, in Safari on an iPhone simulator for the digits.
- The browser test of behaviour 14 of table-feel, that nothing resizes the board, still passes.
- A green run proves the input metrics, not that friends play more.

## Production strategy

### Analytics

To write once the open questions are answered.

### Zero-defect strategy

- A phone that cannot draw the live sea gets a still one, and the event of the request names it.
