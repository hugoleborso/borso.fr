# Invariants of archipel, in `api/src/history`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## History

- A reader sees only the games they sat in, so the history of one player never lists
  a game of another.
Held by: `history.controller.test.ts` › shows a player none of the games they did not sit in

- A reader without a session sat at no table, so their history is empty rather than refused,
  and a guest's session is enough to list the games of that guest.
Held by: `history.controller.test.ts` › answers an empty history to a reader without a session, who sat at no table

- A history lists games newest first by the moment its rows show, the end of a finished
  game and the opening of any other, so a game that ends after a newer one opened comes
  first.
Held by: `history.controller.test.ts` › puts a game first once it finishes after a newer game was opened

- A history lists a game once, whatever number of its seats carry the player.
Held by: `history.controller.test.ts` › lists a game once for a player an older game seated twice, at their first seat

- A page ends where the next one starts, so paging never repeats or skips a game.
Held by: `history.controller.test.ts` › pages a long history with a cursor until the last game

- A cursor the API did not write is refused, never read as the first page.
Held by: `history.controller.test.ts` › refuses a cursor it did not write

## Statistics

- Statistics come from the log folded by the reducer, never from a second copy, so a log
  the reducer refuses yields no statistics.
Held by: `game-statistics.core.test.ts` › refuses a log the reducer refuses, because statistics never invent a game

- Statistics exist once a game is finished, never while it is played.
Held by: `history.controller.test.ts` › refuses the statistics of a game still being played and of a code no game carries
