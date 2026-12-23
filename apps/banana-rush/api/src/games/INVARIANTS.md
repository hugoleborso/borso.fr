# Invariants of banana-rush, in `api/src/games`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/banana-rush/`.

## Game

- A finished game announces one rematch table, however often and however
  fast the host taps.
Held by: `games.controller.test.ts` › opens one table when the host taps twice at the same instant
- A game is never deleted. A finished game stays after its code goes to
  another game.
Held by: `games.controller.test.ts` › keeps a finished game once its code goes to the next game that draws it

## Player

- A game never seats more players than its table holds, and no two players
  share a seat, even when they arrive at the same moment.
Held by: `games.controller.test.ts` › seats exactly as many players as the table holds when they all arrive at once
- No two players share a monkey, even when they pick it at the same moment.
Held by: `games.controller.test.ts` › seats one of two players who pick the same monkey at the same moment
- Nobody is seated in a game that has started, even when the arrival and the
  host's start happen at the same moment.
Held by: `games.controller.test.ts` › never seats a player whose arrival overlaps the host starting the game
- A player's secret token is never stored. Only a digest of it is kept.
Held by: `games.controller.test.ts` › stores only a digest of each player token, never the token itself

## Round

- A round resolves once, even when its last two bids arrive at the same
  moment. The resolution that comes second writes nothing.
Held by: `games.controller.test.ts` › resolves a round once when its two last bids arrive at the same moment

## Join code

- No two unfinished games hold the same code, even when they are created at
  the same instant.
Held by: `games.controller.test.ts` › gives two games created at the same instant two different codes
