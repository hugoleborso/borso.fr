# Take back a move in a deck game

Tier 1, one application, no table, no dependency.

## Who it is for and what changes

The operator, when he plays an opening against the deck and Stockfish. He undoes a move and tries another. He wrote on 2026-12-25: « Quand je joue dans une ouverture en mode play, je veux pouvoir revenir en arrière ».

## Evidence

Read on 2026-12-25 in `site/src/opponent/deck-game-machine.utils.ts`. The game knows how to start, play and leave. A slip can only be undone by *Nouvelle partie*.

## Behaviours

1. The running game has a take-back button, with the undo icon and the name of the one in Explore. *Nouvelle partie* stays.
2. One tap returns to his turn before his last move, so it takes back that move and the opponent's answer. He can tap again, back to his first turn. (agent, reversible: one tap takes back a pair, because the game always waits on his turn.)
3. While the opponent is thinking, a tap takes back only his own move. The answer that was coming never lands.
4. After the end of the game a tap brings it back to his last turn, and the game goes on. This holds for a mate, a draw and a game that stopped because Stockfish could not answer.
5. The button is disabled when he has no move to take back. With Black, the first move of the opponent stays.
6. The game is then the one he would have had without the moves taken back: the position, the opponent's last move, the source of the moves, and the note about the deck's move he missed. A game that had left the deck is back in it, and the opponent plays the deck's moves again.
7. A move waiting to be played early is dropped by a take-back.
8. The screen keeps the layout of [one-glance-screens](../../one-glance-screens/spec/spec.md), behaviours 6 to 11, in French and in English. The button is at least 44 px on both sides.

## Data shape

The game keeps the list of its moves, as today, with the source of each opponent move. Everything the screen shows is read back from the moves left. Nothing is stored.

## Out of scope

- Going forward again after a take-back, and browsing the game without changing it.
