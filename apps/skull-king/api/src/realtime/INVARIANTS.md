# Invariants of skull-king, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/skull-king/`.

## Connection

- A phone connects to a game with its code alone, and only when that game
  exists. A phone is not a player, so no token is asked.

Held by: `api/src/games/games.controller.test.ts` › opens a connection for a game that exists and refuses an unknown code

- The socket carries no command. Anything a phone sends on it is ignored, so
  every change goes through the same checked writes.

Held by: `socket-route.core.test.ts` › ignores any other route, because the socket carries no commands

- Every write pushes the game it answers to every phone connected to that
  game.

Held by: `api/src/games/games.controller.test.ts` › pushes the view a write answers to every connection of that game

- A phone that has gone away is reported as gone rather than failing the
  send, so one lost phone never breaks a broadcast.

Held by: `broadcast.adapter.test.ts` › reports a connection that has gone away rather than throwing
