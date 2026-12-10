# Invariants of borsouvertures, in `site/src/opponent`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Auto opponent

- The opponent plays deck moves while the game follows a deck line, then
  Stockfish for the rest of the game.

Held by: `deck-game-machine.utils.test.ts` › asks Stockfish for the move at the stored strength when the line ends

- A deck move is picked in proportion to the lines that go through it.

Held by: `deck-game-machine.utils.test.ts` › weighs the book pick by the lines through each move: 2. c4 in 7 of the 13 Albin lines

- When the reader's move leaves the deck, the deck move he missed stays named
  for the rest of the game.

Held by: `deck-game-machine.utils.test.ts` › names the deck move the reader missed, and keeps it for the rest of the game

- Stockfish plays at the strength the reader picked, 2000 by default.

Held by: `deck-game-machine.utils.test.ts` › asks Stockfish for the move at the stored strength when the line ends

- A strength step sets either a skill level or a rating, never both.

Held by: `opponent-strength.core.test.ts` › sends one option family per step, never both

- Stockfish starts only once a game starts, and stops when the reader leaves.

Held by: `stockfish.adapter.test.ts` › starts no worker until a game warms it up

- When Stockfish cannot load, the game ends where the deck ends.

Held by: `deck-game-machine.utils.test.ts` › ends the game where the deck ends when the worker cannot load

- A game on a deck page is not a review and stores none.

Held by: `site/src/components/organisms/DeckGame.test.tsx` › stores no review, so the counts on Today stay as they were

## Evaluation bar

- The bar evaluates at full strength, whatever the opponent's strength, 14
  plies deep and for half a second at most.

Held by: `stockfish-evaluation.core.test.ts` › lifts every strength limit, then searches 14 plies deep for 500 ms at most

- The bar shares the game's Stockfish and waits its turn, and a position left
  stops its search.

Held by: `stockfish.adapter.test.ts` › stops a running search when its position is left, and hands back nothing

- The bar shows only while the reader keeps it on.

Held by: `stockfish-evaluation.core.test.ts` › draws the bar only when the reader keeps it shown

- When Stockfish cannot load, the bar disappears quietly and nothing is
  reported.

Held by: `site/src/components/organisms/DeckGame.test.tsx` › hides the bar quietly, with no report, when the worker cannot load
