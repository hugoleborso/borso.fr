# Show the moves to play in my head

Tier 1, one application, no table, no dependency.

## Who it is for and what changes

The operator, in the *Vision* training. Some questions give one to three moves to play in his head, then ask about the position they lead to. He sees at once that there are moves to imagine. He wrote on 2026-12-25, after such a question: « L'app en mode vision me demande où est la reine : bizarre non ? », then « j'avais pas assez clairement vu qu'il y avait un coup à jouer dans sa tête. Il faut qu'il soit plus visible ».

## Evidence

- Read on 2026-12-25 in `i18n/en.json`. The moves and the question are one sentence in one style, « 3... c5 4. Qg4. Where is the white queen? ». Nothing says that the board does not show the moves.
- His screenshot of the answer shows the board from before the moves, beside « After these moves, the queen is on g4 ». The board contradicts the text, and the moves are gone.
- Measured the same day with a script over the 130 cards of this kind. In the 28 questions about the queen, the square is always written in the last queen move. In 5 of the 26 questions about captures, every square to tap is written in the moves too.
- He sent a second one the same day, « 9. Qc2. Where is the white queen? », and wrote: « Autre question débile ».

## Behaviours

1. A question with moves to imagine shows the moves on a line of their own, above the question and larger than it, with a short label that says to play them in his head: *De tête*, *In your head*.
2. The question follows on its own line, without the moves.
3. Until he answers, the board stays on the position before the moves, and nothing on it hints at them.
4. After the answer, right, wrong or shown, the board plays the moves one after the other and stays on the final position. The moves stay written beside the explanation.
5. For the question that asks which move gives check, the board then plays that move too.
6. *Next* works while the moves are being played, and nothing plays on the following card.
7. With the system setting that reduces motion, the board goes straight to the final position.
8. A screen reader reads the label, the moves, then the question.
9. The question about the place of the queen is gone. No question of the training has its whole answer written in the moves it gives, and a test over every card holds it. The questions about captures that did are replaced by the next lines that do not.
10. A card that leaves is never asked again, even when it was due. The answers he gave to it stay in the log, and the points, the flame and the ratings of the days before do not move.
11. The other questions of the training do not change, and no card that stays changes its id, its answer or its rating.
12. The screen keeps the layout of [one-glance-screens](../../one-glance-screens/spec/spec.md), behaviours 6 to 11, at each size listed there, in French and in English, with three moves and four answers. The notation follows the language.

## Data shape

A question gains the optional list of moves to imagine, in UCI for the board and as a localized text for the line. Nothing is stored.

## Out of scope

- Other questions on the final position, and longer sequences.
