# Invariants of skull-king, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/skull-king/`.

## Connection

- The socket carries no command. Anything a phone sends on it is ignored, so
  every change goes through the same checked writes.
Held by: `api/src/games/games.controller.test.ts` › ignores a command a phone sends on the socket, and leaves the stored game as it was
- Every write pushes the game it answers to every phone connected to that
  game.
Held by: `api/src/games/games.controller.test.ts` › pushes the view a write answers to every connection of that game
