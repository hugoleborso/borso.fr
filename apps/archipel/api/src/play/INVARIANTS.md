# Invariants of archipel, in `api/src/play`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Deadline

- A due deadline is applied once, however many clients wake the server at the same moment.
Held by: `play.controller.test.ts` › applies a due deadline once when three clients wake the server at the same moment

- A game with no connected seat and no seated caller does not advance.
Held by: `play.controller.test.ts` › freezes a game nobody seated wakes, and lets the bot play a timed-out turn then hand it back

- A bot plays one think time after the last record, and bots chain within one request up to
  a bound.
Held by: `due-work.core.test.ts` › lets a bot play once its think time has passed, or at once while bots are chaining

- A bot answers an offer made to it.
Held by: `play.controller.test.ts` › has a bot answer a trade offered to it

## Takeover

- An absent human seat is played by an Amateur bot once the grace delay has run, and is given
  back when its phone connects again.
Held by: `api/src/realtime/socket.service.test.ts` › lets an Amateur play an absent seat after the grace delay and gives the seat back on return

- A taken-over seat is given back on the resume route or by its next action, before the action.
Held by: `play.controller.test.ts` › gives a taken-over seat back on the resume route or on its next action

## Reaction

- A sender sends at most a fixed number of reactions in a window, and the rest are dropped.
Held by: `reaction-rate.core.test.ts` › drops a reaction once the limit was sent within the window, and keeps the recent ones
