# Replay the moves of an opening before naming it

Tier 1, one application, no table, no dependency.

## Who it is for and what changes

The operator, when he trains *Ouvertures* on his phone. He can go back through the moves that led to the position, then name it. He wrote on 2026-12-25: « dans les ouvertures je veux pouvoir faire le replay des coups, là c'est trop dur à reconnaître pour l'instant ! ».

## Evidence

Seen on 2026-12-25 in the local app at 375×812. A Sicilian Dragon card shows the position after ten plies and only its last move, g7 to g6. The three wrong names include two other Sicilians, and nothing on the screen tells how the position arose. The moves are written only after the answer.

## Operator decision, 2026-12-25

He chose two arrows, ‹ and ›, one move per tap, over a button that plays the moves alone and over a replay that starts by itself.

## Behaviours

1. A question that asks for the name of an opening shows two arrow buttons, one move back and one move forward. No other question shows them.
2. The card opens on its position, as today, with its last move sliding in. The arrows work once that move has landed.
3. Going back reaches the starting position of the game, one move per tap. Going forward stops on the card's position. Each arrow is disabled at its end.
4. At each step the board highlights the two squares of the move that led there, and the piece slides plainly.
5. He can answer, or tap *Montrer*, from any step. The board then shows the card's position, and the verdict is the one of today. The arrows are gone once he has answered.
6. Stepping changes neither the outcome, the points, the combo nor the review log. A card asked again starts on its position.
7. The screen keeps the layout of [one-glance-screens](../../one-glance-screens/spec/spec.md), behaviours 6 to 11, at each size listed there, in French and in English. The board keeps its size, the four names stay visible, and each arrow is at least 44 px on both sides.
8. The arrows have the accessible names of the games page, in both languages. No text is added to the screen.

## Data shape

- The board of an opening card gains the moves of its line from the start of a game, in UCI, its last move included. Cards of other skills have none.
- The training snapshot gains nothing the review log reads. The step he looks at lives as long as the question.

## Out of scope

- The moves written on the screen before the answer.
- The names asked by a deck's daily review, which is another screen.
- Which openings are asked, and the wrong names offered beside the right one.
