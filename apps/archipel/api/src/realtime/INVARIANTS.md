# Invariants of archipel, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Live message

- After each applied record, every open connection of the game is pushed the view of its
  own seat, or the spectator view, and never a hidden card of another seat.
Held by: `socket.service.test.ts` › pushes each connected viewer its own view after an action, with no hidden card

- A connection is closed with the moment it closed and its row is kept, never deleted.
Held by: `socket.service.test.ts` › closes a connection with a date and keeps its row

## Absence

- An absence opens when the last connection of a seat in a live game closes, and ends when
  the seat connects again.
Held by: `socket.service.test.ts` › opens an absence when the last connection of a seat in a live game closes, and ends it on return
