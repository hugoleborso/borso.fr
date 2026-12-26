# See where a game left the book

Tier 1, one application, no table, no dependency.

## Who it is for and what changes

The operator, when he reads one of his games on its page. He sees the move that left the opening book and what stayed in it. He wrote on 2026-12-25: « J'aimerais aussi savoir quand je suis sorti du livre des ouvertures et ce qu'il fallait jouer pour y rester dans l'analyse ».

"L'analyse" is read as the page of a game, because an endgame or a tactic has no opening (agent, reversible).

## Evidence

Measured on 2026-12-25 with a script over `openings.json` and `untrained-openings.json`, 3,832 lines and 5,509 positions with a known next move.

- Vienna, 1. e4 e5 2. Nc3 Nf6 3. f4 d5 4. fxe5 Nxe4 5. Qf3 Nc6. Black leaves with 5... Nc6, and the book has 5... f5.
- Grand Prix, 1. e4 c5 2. Nc3 Nc6 3. f4 g6 4. Nf3 Bg7 5. Bb5. White leaves with 5. Bb5, and the book has 5. Bc4.
- Caro-Kann, 1. e4 c6 2. d4 d5 3. e5 Bf5 4. Nf3 e6. No line goes further than 4. Nf3, so the book ends there and nobody played wrong.
- Albin, 5. a3 is not in the Lichess lists, and it is the name of a line of his own deck. The lists alone would call it a mistake against his deck.
- The first three games were measured on the two lists alone. His Vienna deck holds 5. Qf3 Nc6, so on his screen that game is still in the book at that move.

## Behaviours

1. The book of this screen is every line of the two Lichess lists the app ships, plus the lines of his decks, those he added from Explore included. A position reached in another order of moves is the same position.
2. The page of a game says the first move that left the book, with its number, and who played it, him or his opponent.
3. A button on that text goes to the position before that move. The board then draws the book moves of that position with the arrows of the app, and the panel names them, three at most.
4. When one of his decks has a move there for his side, it comes first. The others follow, the move held by the most lines first.
5. When no line goes further, the page says that the book ends at that move, and names no move to play instead. It never says that he left it.
6. A game that stays in the book to its last move says nothing about it. So does a game that does not start from the usual position.
7. A blunder that waits to be replayed keeps its answer hidden, as [replay-blunders-blind](../../replay-blunders-blind/spec/spec.md) asks. If the move that left the book is such a blunder, the page says where he left the book and shows no book move until he has answered it.
8. On a position that is both a blunder already answered and the exit from the book, the arrow is the better move of the blunder, and the book moves stay in the text.
9. The answer needs no network and does not wait for the analysis by Stockfish. When the longer list cannot load, the page works with the lines it has, as the names of openings do today.
10. The page keeps the layout of [one-glance-screens](../../one-glance-screens/spec/spec.md), behaviours 6 to 11 and 14, at each size listed there, in French and in English. The notation follows the language.

## Data shape

- The book is a map from a position to its next moves, each with the number of lines that play it and whether a deck of his side holds it. It is built once, when a game page first asks.
- The exit from the book is `{ ply, by: 'reader' | 'opponent' | 'book-end', moves }`, computed from the moves of the game. Nothing is stored.

## Documents

`VOCABULARY.md` calls the openings dataset *the book*. The entry says what this screen adds to it.

## Out of scope

- An opinion on the moves. A move out of the book can be a good one, and the text never calls it a mistake.
- The list of games, and a card made from an exit from the book.
