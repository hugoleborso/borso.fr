# The meander line and its cards stay inside their borders

Hugo saw rows and the meander line spill over the borders of their cards, on the Todo screen and in its « Par sujet » view: « Tu as des problèmes de bordures sur des composants qui dépassent de leur border sur la liste des sujets et la todo. Aussi l'espèce de fil d'ariane sur les items de todo devrait être au dessus du séparateur sur les items. » The « fil d'ariane » is the meander line of `DESIGN.md`.

Who it is for: Hugo, on his phone, reading his todos and his week. What changes for him: every card keeps its rounded border whole, the line stops at the last station, and the line runs unbroken over the separators between rows.

Measured on 2026-12-14 at 375 × 812, device scale 3, light theme, on the local dev server, `/todos` « Par moment » and « Par sujet »:

- the square background of a card's first and last rows covers the card's rounded corners, so the border is cut at the top left and bottom left of every card that holds rows; a card without rows (« Rien d'ouvert ») keeps its border whole;
- on the last row, the line runs down to the row's bottom edge and meets the card's bottom border;
- the 1 px separator between two rows is drawn across the line, so the line is cut at every junction.

## Behaviours

Every card below holds rows on the meander line: « Tes N todos du jour » and « Semaine » on « Jour », each group of « Par moment » and each topic of « Par sujet » on `/todos`. Each behaviour holds at 375 × 812, in the light and the dark theme.

- B1 The card's border is whole all around, its four corners rounded. No row's background, line or station paints outside it.
- B2 On the last row of a card, the line ends at that row's station. Below the last station, nothing of the line shows. A card with one row shows its station and no line.
- B3 On every other row, the line runs from the top of the row to its bottom, as before. Between two rows, its right-angle turn lies on the separator itself, covering it, not just under it (Hugo, 2026-12-14: « Met la bordure juste sur le délimiteur de lignes »).
- B4 Between two rows, the separator is drawn under the line: the line is continuous through the junction, and the separator shows on both sides of it, from the card's left edge to its right edge.
- B5 The last row of a card has no separator under it, as before.
- B6 Swiping a todo row right or left still reveals its action colour inside the row, and nothing of it shows outside the card.
- B7 In « Par sujet », the line runs through a topic's todos and then its awaited commitments (dashed stations) as one line, and B2 applies to the last of them, whether a todo or a commitment.

## Out of scope

- The lanes of the line, its colours and the rings of the stations do not change.
- The meander mark under the active tab is not a rail and does not change.
