# Invariants of archipel, in `domain/board`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder.

## Map

- The same map seed lays the same board, so the server, every phone and a
  replay draw one board from one seed.
Held by: `board-generation.core.test.ts` › gives the same board for the same seed
- Two different map seeds lay two different boards.
Held by: `board-generation.core.test.ts` › gives different boards for different seeds
- The standard map is the same in every game, whatever the game's seed.
Held by: `board-generation.core.test.ts` › ignores the game seed, so every standard game shares it

## Tile

- A tile, a vertex and an edge are each numbered by their position on the
  board, so a number read in a record finds the same piece on every phone.
Held by: `board-generation.core.test.ts` › numbers tiles, vertices and edges by their position in the board

## Number token

- A 6 or an 8 never sits beside another 6 or 8.
Held by: `board-generation.core.test.ts` › never sets a 6 beside an 8, nor two of either side by side
- Every tile that produces carries a token, and a desert or the sea never does.
Held by: `board-generation.core.test.ts` › gives a token to every producing tile and none to a desert or the sea

## Vertex

- A vertex ends two or three edges, and each edge it ends names it back.
Held by: `board-generation.core.test.ts` › gives every vertex two or three edges, and every edge two distinct ends that list it back

## Edge

- In a classic game no vertex or edge lies in open sea, so no piece can be
  placed away from land.
Held by: `board-generation.core.test.ts` › draws no vertex or edge in open sea in a classic game

## Port

- A port stands on a sea tile and serves two coastal vertices beside it that
  no other port serves.
Held by: `board-generation.core.test.ts` › opens each port on a sea tile, serving two coastal vertices beside it, and no vertex twice

## Harvest score

- The score of a corner adds, for each tile around it, the number of dice
  rolls out of 36 that make that tile produce.
Held by: `harvest-score.core.test.ts` › adds the pips of every tile around the corner
- The best spots are the three highest scores, a tie going to the lower vertex.
Held by: `harvest-score.core.test.ts` › breaks a tie on the lower vertex identifier

## Coast

- A hidden tile counts as neither land nor sea, so a corner it hides is not
  coastal until the tile is revealed.
Held by: `coast.core.test.ts` › does not call a corner coastal while the tiles beside it are hidden
