# Invariants of banana-rush, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/banana-rush/`.

## Connection

- Every write pushes the game it answers to every phone connected to that
  game.
Held by: `api/src/games/games.controller.test.ts` › pushes the game a write answers to every phone connected to that game
