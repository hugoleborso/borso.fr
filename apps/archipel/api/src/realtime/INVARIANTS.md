# Invariants of archipel, in `api/src/realtime`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Live message

- After each applied record, every open connection is pushed its own seat view, or the
  spectator view, with that record as its reader may see it and no hidden card.
Held by: `socket.service.test.ts` › pushes each connected viewer its own view and the record it adds after an action, with no hidden card

- A connection is closed with the moment it closed and its row is kept, never deleted.
Held by: `socket.service.test.ts` › closes a connection with a date and keeps its row

- A connection the gateway reports gone is closed like a disconnect, so it opens the absence
  of its seat.
Held by: `socket.service.test.ts` › closes a connection the gateway reports gone and opens the absence of its seat

- A quick reaction from a seat or a spectator is pushed to every connection and never stored.
Held by: `socket.service.test.ts` › pushes a quick reaction from a seat or a spectator to the table, and drops a flood

- The host keeps its role through a dropped connection, and passes to the connected human
  who claimed a seat first only when a bot takes the host's seat over for absence.
Held by: `socket.service.test.ts` › keeps the host through a short drop and hands it to the oldest connected human once its seat is taken over

- When the host and its heir are both away, the host passes to a human still connected,
  never to a seat that has left.
Held by: `socket.service.test.ts` › hands the host of a taken-over seat to a human still connected, never to a seat that has left

- The host returns to the game's creator, the human who claimed a seat first, when the
  creator resumes its taken-over seat, so the creator opens the rematch.
Held by: `socket.service.test.ts` › gives the host back to the creator when it resumes its taken-over seat, so it can open the rematch

## Absence

- An absence opens when the last connection of a seat in a live game closes, and ends when
  the seat connects again.
Held by: `socket.service.test.ts` › opens an absence when the last connection of a seat in a live game closes, and ends it on return

- A disconnect that overlaps the same seat's reconnect never leaves the connected seat absent.
Held by: `socket.service.test.ts` › keeps a seat present when its old socket closes while its new one opens

- A seat counts as absent only while it has no open connection, so a connected seat is never
  taken over.
Held by: `socket.service.test.ts` › never takes over a connected seat, whatever absence is still open for it
