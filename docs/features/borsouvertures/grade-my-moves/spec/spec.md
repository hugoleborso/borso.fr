# Grade the moves of a game, and tell a miss from a blunder

Tier 1, one application, no table, no dependency. It is built on the result of [replay-blunders-blind](../../replay-blunders-blind/spec/spec.md) and [leave-the-book](../../leave-the-book/spec/spec.md).

## Who it is for and what changes

The operator, when he reads one of his games. Each move carries a grade, as in the Game Review of Chess.com, so he sees his good moves too. A chance he let go is called a miss and no longer a blunder. He wrote on 2026-12-25: « Met moi les coups brillants etc comme dans Chesscom aussi. Enfin, un miss n'est pas un blunder; on peut le rejouer aussi mais c'est pas la même chose ».

## Evidence

- Read on 2026-12-25 in `games/blunder.core.ts`. Any drop of 15 points of winning chances is a blunder, whether he spoiled his own position or only failed to punish an error.
- Read the same day in `games/game-analyser.utils.ts`. Stockfish already evaluates every position of a game, both sides, then the app keeps only the blunders.
- Chess.com, from search results on 2026-12-25. Its help page could not be opened (HTTP 403), so the wording is second hand. Brilliant is a good piece sacrifice. Great is the only good move. Best is the engine's move. The losses of expected points are up to 0.02 for excellent, 0.05 for good, 0.10 for an inaccuracy, 0.20 for a mistake, and more for a blunder. A miss is a failure to profit from the opponent's error, which often leaves the game equal.

## Behaviours

### The grades

1. In an analysed game, every move of both sides has one grade, the first that fits in this order: book, miss, blunder, mistake, inaccuracy, brilliant, great, best, excellent, good.
2. A move is *book* while the game is in the book of [leave-the-book](../../leave-the-book/spec/spec.md).
3. The loss is the drop in winning chances of the side that moves, in points out of 100. Up to 2 is excellent, up to 5 good, up to 10 an inaccuracy, under 15 a mistake. (agent, reversible: 15 stays the start of a blunder, as in the coach spec, where Chess.com has 20.)
4. A *miss* loses 15 points or more right after an error of the opponent that gave him 10 points or more, and leaves him no more than 5 points under what he had before that error. If it leaves him lower than that, he also spoiled his own position, and it is a blunder.
5. *Brilliant* is a best or excellent move that gives up a knight, a bishop, a rook or a queen for less than its value, in a position not already won with any other move, and that does not leave him worse. An exchange of equal value is not a sacrifice.
6. *Great* is the best move when every other legal move loses 10 points or more. A forced move, the only legal one, is *best* and never brilliant or great.
7. A loss in a position already lost, under 20 points, is never a miss or a blunder, as today.

### On the page of a game

8. The move on the board shows its grade as a small badge on the square it reaches, and its name in the panel. The badge has a sign of its own for each grade, so colour is never the only difference.
9. The page counts his brilliant and great moves, his misses and his blunders. A tap on one goes to the next move with that grade. A grade with no move takes no room.
10. The two buttons that jump from blunder to blunder stop at misses too, and their names say so.

### Replaying

11. A miss is replayed like a blunder: the position before it, a better move to find, hidden until he answers. The question and the explanation say that a chance was there, name the error of the opponent, and never use the word blunder.
12. A miss pays the same points as a blunder, 10 before the difficulty bonus. (agent, reversible)
13. The list of games counts the misses and the blunders apart. A game is replayed when both are. The mission that said *Rejoue tes gaffes* covers both and is named *Rejoue tes parties*, *Replay your games*.
14. No text of the app calls a miss a blunder, in French or in English. In French a miss is *Occasion manquée*.

### Games analysed before

15. A game analysed before this change keeps its blunders, its answers, its points and their due dates. It shows no grades until it is analysed again, and the page offers that in one tap. The analysis of the next games takes them after the games never analysed. Once it is graded, a blunder the book holds leaves the moves to replay, unless he answered it.
16. Analysing a game again never removes a card he already answered. A card that turns out to be a miss changes its words and keeps its id.

### Everywhere

17. The analysis of a game does not become more than one and a half times as long as today, measured on the same games before and after. If it does, the implementer reports the numbers and stops there.
18. The page keeps the layout of [one-glance-screens](../../one-glance-screens/spec/spec.md), behaviours 6 to 11 and 14, at each size listed there, in French and in English.

## Data shape

- The stored analysis of a game gains an optional list with one entry per move, `{ grade, loss }`, and each replayable move gains `kind: 'blunder' | 'miss'`, read as `blunder` when absent.
- The card kind stays `blunder:` in the log, because a card id is permanent (ADR-2026-12-22T0107). The words come from the analysis.
- *Grade* and *miss* enter `VOCABULARY.md`.

## Out of scope

- An accuracy percentage and an estimated rating for the game.
- Grades in the analysis after an endgame, a tactic or a deck game.
- Matching Chess.com move for move. Its engine, its depth and its adjustment to the player's rating are not public in full.
