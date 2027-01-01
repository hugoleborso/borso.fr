# Invariants of skull-king, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/skull-king/`.

## Connection

- The socket carries no command. Anything a phone sends on it is ignored, so
  every change goes through the same checked writes.
Held by: `api/src/games/games.controller.test.ts` › ignores a command a phone sends on the socket, and leaves the stored game as it was
- Every write pushes the game it answers to every phone connected to that
  game, unless that game is too large for one socket frame.
Held by: `api/src/games/games.controller.test.ts` › pushes the view a write answers to every connection of that game

## Change notice

- A write to a game too large for one socket frame pushes the notice of its
  change to every phone connected to that game.
Held by: `api/src/games/games.controller.test.ts` › pushes the notice of a change when the game is too large for one socket frame
- A phone that holds an older revision than the notice reads the game again.
Held by: `site/src/lib/game-socket.hook.test.tsx` › reads the game again once on the notice of a change, then shows the new count
