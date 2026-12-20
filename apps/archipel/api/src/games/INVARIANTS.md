# Invariants of archipel, in `api/src/games`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Game

- Two games never share an invite code, because the code is the game's
  primary key and the insert itself claims it.
Held by: `games.schema.test.ts` › keys a game on its invite code, so the insert itself claims a free code

## Seat

- One seat of a game is claimed once, because the game and the seat number
  form the primary key.
Held by: `games.schema.test.ts` › keys a seat on its game and its index, so two players cannot claim one seat

## Record

- Two records of a game never take the same revision, so the first of two
  writes at once wins and the second is retried on the new state.
Held by: `games.schema.test.ts` › keys a record on its game and its revision, so two writes cannot take one revision
