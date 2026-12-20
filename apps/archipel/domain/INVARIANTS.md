# Invariants of archipel, in `domain`

The rules the terms of [the vocabulary](../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Action

- The actions a seat may send form one closed list, so a new kind of move
  cannot reach the reducer, the input schema or the screen unhandled.
Held by: `action.types.test.ts` › form one closed list, so the reducer, the input schema and the screen each handle every case
- An action never names the seat that acts, so a phone cannot act for
  another seat.
Held by: `action.types.test.ts` › never name the seat that acts, which the server reads from the seat token
- A phone cannot send an event only the server writes, such as the start of
  the game or a takeover.
Held by: `action.types.test.ts` › share no type with the events only the server writes
- An action carries no random draw, so no phone chooses its own dice or card.
Held by: `action.types.test.ts` › carry no random draw, which the server makes and stores beside the action
