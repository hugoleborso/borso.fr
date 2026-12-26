# Analyse my moves after a problem

One application, no table, no dependency. It is new behaviour, and the operator settled the three open product calls on 2026-12-25, so it runs as a Tier 1.

## Who it is for and what changes

The operator, when he trains his endgames on his phone. A piece he moves goes to its square and nothing else happens. After his answer he opens an analysis, where he sees the moves he played, the solution, and what Stockfish thinks of each position. He wrote: « quand je joue les finales, pas d'animation cheloue sur le move des pièces, et la possibilité de passer en mode analyse, ou je vois mes moves et j'ai une eval bar ».

## Evidence

Measured on 2026-12-25 in the local app, in Chromium at 375×812, by recording every animation an endgame card starts.

- Each move that slides starts three animations on the piece. A slide of 200 ms, a lift to 125% of its size, then `w-land`, a hop of 420 ms with a spring. The piece is still moving 600 ms after the tap.
- A wrong move also starts `w-sway` on the whole board, 520 ms. A screenshot taken during it shows the board tilted.
- Every board that plays moves is the same `BoardView`, so the hop is on every one of them.
- After an answer, the verdict shows the solution. The wrong move he played is written nowhere, and no evaluation is shown.

## Operator decisions, 2026-12-25

| Question | Answer |
| --- | --- |
| In the analysis, does he only step through the moves, or also move pieces? | Both. He steps through his moves and the solution, and moves the pieces of both sides to try an idea. The bar follows each position. |
| Where do the hop and the tilt go away? | On every board. |
| After which cards is *Analyser* offered? | Every problem where he plays moves: endgames, tactics and his replayed blunders. |

## Behaviours

### The moves

1. A piece that moves on any board slides straight to its square. It does not grow, hop or bounce, during or after the slide. A piece he drops with the finger does not animate, as today. The lift of a piece held under the finger stays.
2. No board tilts or shakes after a wrong answer. The mark on the square and the verdict tell him. A wrong choice button keeps its own shake.

### Opening the analysis

3. Once a card that asked for moves is answered, its verdict offers *Analyser* (*Analyse*), after a right answer, a wrong one or *Montrer*. A card that asked for no move does not offer it. Nothing offers it before the answer, because the bar would give the answer away.
4. The analysis is a board screen, under behaviours 6 to 11 of [one-glance-screens](../../one-glance-screens/spec/spec.md), at each size listed there, in French and in English. Its way out is at the top left.
5. Leaving the analysis brings back the same verdict, and *Suivant* goes on with the session. The points are not celebrated a second time. Nothing done in the analysis changes the card's outcome, the points, the combo or the review log.

### What it shows

6. Two tabs choose a line, *Mes coups* (*My moves*) and *Solution*. *Mes coups* holds every move of the card from the question on, his own and the replies to them, the wrong one included. *Solution* holds the card's whole solution.
7. When he played no move, or played exactly the solution, there is one line to show and no tabs.
8. It opens on *Mes coups*, on the position after his last move, so a mistake shows its evaluation at once. With no move of his, it opens on the solution, on the question's position.
9. The moves of the line are written under the board in the notation of his language, with the current one marked. A tap on a move goes to it. Each move is at least 44 px high.
10. Two buttons step to the previous and the next move. Each is disabled at its end of the line. The two squares of the move that led to the position are highlighted, on the first position the screen shows too.

### Trying an idea

11. He moves the pieces of either side, when it is that side's turn. A move that is the next one of the line steps to it. Any other move replaces what followed in the line, and the line goes on from there.
12. A button puts back the line of the selected tab as it was, on the question's position. It is disabled while the line is unchanged. Choosing a tab does the same with its own line.
13. A line he makes long shows the moves around the current one and never scrolls. A solution as the card wrote it is always shown whole.

### The evaluation bar

14. The bar is the one of Explore, on the left of the board. It rates the position on the board, after each step and each move he tries. It obeys the setting *Barre d'évaluation* and fails as it does in Explore, invisible and in its place, while the rest of the analysis works. (agent, reversible: one setting rules every bar.)
15. No bar appears on the question or on the verdict.
16. The bar is 12 px wide on every board that has one, instead of 24 px, and the board takes the room it gives back. It still writes the evaluation at the same end, in 9 px, turned to read along the bar, so `-M12` fits uncut. He wrote on 2026-12-25: « L'éval bar est trop large ». (agent, reversible: the 12 px and the turned text.)

## Data shape

- The training snapshot gains the moves played on the card since the question, in UCI: his moves and the replies, in order. A revealed answer is not one of them. A new card empties it.
- The analysis is a pure value: the line's moves in UCI, and how many of them are played on the board. It starts from the question's position. It lives as long as the screen and is never stored.

## Documents

`apps/borsouvertures/DESIGN.md` says where the bar stands and what the board's motion is, and `VOCABULARY.md` names the terms. Both follow this spec. *Game analysis* already names the search for blunders in a played game, so this screen has a name of its own there.

## Out of scope

- The best move of Stockfish written or drawn in the analysis.
- An analysis of a card that asks for no move, and one opened from the summary at the end of a session.
- Any change to the games page or the deck review, apart from the motion of the pieces.

## Mockup

The operator chose version A, two tabs *Mes coups* and *Solution*, on 2026-12-26, over both lines on one screen: [Écran d'analyse](https://claude.ai/artifact/PyhLs6QiCFW1WPnkcmpUrF).
