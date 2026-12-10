# Invariants of borsouvertures, in `site/src/opponent`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borsouvertures/`.

## Auto opponent

- The opponent plays deck moves while the game follows a deck line, then
  Stockfish for the rest of the game.

Held by: `site/src/opponent/deck-game-machine.utils.test.ts` › hands the move to Stockfish when the pick names no deck move
Held by: `site/src/opponent/deck-game-machine.utils.test.ts` › asks Stockfish for the move at the stored strength when the line ends
Held by: `site/src/opponent/deck-game-machine.utils.test.ts` › records that the opponent left the deck once when the reader leaves it early

- A deck move is picked in proportion to the lines that go through it.

Held by: `site/src/opponent/deck-game-machine.utils.test.ts` › weighs the book pick by the lines through each move: 2. c4 in 7 of the 13 Albin lines

- When the reader's move leaves the deck, the deck move he missed stays named
  for the rest of the game.

Held by: `site/src/opponent/deck-game-machine.utils.test.ts` › names the deck move the reader missed, and keeps it for the rest of the game

- Stockfish plays at the strength the reader picked, 2000 by default.

Held by: `site/src/opponent/deck-game-machine.utils.test.ts` › asks Stockfish for the move at the stored strength when the line ends
Held by: `site/src/opponent/opponent-strength.core.test.ts` › defaults to the 2000 step

- A strength step sets either a skill level or a rating, never both.

Held by: `site/src/opponent/opponent-strength.core.test.ts` › sends one option family per step, never both

- Stockfish starts only once a game starts, and stops when the reader leaves.

Held by: `site/src/opponent/stockfish.adapter.test.ts` › starts no worker until a game warms it up
Held by: `site/src/components/organisms/DeckGame.test.tsx` › stops the worker and offers a new game when the reader leaves

- When Stockfish cannot load, the game ends where the deck ends.

Held by: `site/src/opponent/deck-game-machine.utils.test.ts` › ends the game where the deck ends when the worker cannot load

- A game on a deck page is not a review and stores none.

Held by: `site/src/components/organisms/DeckGame.test.tsx` › stores no review, so the counts on Today stay as they were

## Evaluation bar

- The bar evaluates at full strength, whatever the opponent's strength, 14
  plies deep and for half a second at most.

Held by: `site/src/opponent/stockfish-evaluation.core.test.ts` › lifts every strength limit, then searches 14 plies deep for 500 ms at most

- The bar shares the game's Stockfish and waits its turn, and a position left
  stops its search.

Held by: `site/src/opponent/stockfish.adapter.test.ts` › waits for the move search ahead of it, on the same worker
Held by: `site/src/opponent/stockfish.adapter.test.ts` › stops a running search when its position is left, and hands back nothing
Held by: `site/src/components/organisms/DeckGame.test.tsx` › evaluates each position of the game on the same worker, and draws the bar beside the board

- The bar shows only while the reader keeps it on.

Held by: `site/src/opponent/stockfish-evaluation.core.test.ts` › draws the bar only when the reader keeps it shown

- When Stockfish cannot load, the bar disappears quietly and nothing is
  reported.

Held by: `site/src/components/organisms/DeckGame.test.tsx` › hides the bar quietly, with no report, when the worker cannot load
