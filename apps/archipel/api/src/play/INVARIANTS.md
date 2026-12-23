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

- In classic, a bot that made an offer plays on only once each player has answered it
  or it has expired. A bot that took a player's seat counts as no player.
Held by: `due-work.core.test.ts` › holds a bot whose offer a player has not answered, until the offer expires

- A bot whose offer runs out acts before the offer closes, so a seat that accepted gets its trade.
Held by: `due-work.core.test.ts` › lets a bot trade with the seat that accepted, before its offer expires on a silent player

## Takeover

- An absent human seat is played by an Amateur bot once the grace delay has run, and stays
  the bot's after its phone connects again, until its player taps to take it back.
Held by: `api/src/realtime/socket.service.test.ts` › lets an Amateur play an absent seat after the grace delay and gives it back on the tap after return

- A phone pushed only the absence of a seat still wakes the server when that seat's grace
  delay runs out.
Held by: `site/src/lib/live-game.hook.test.tsx` › wakes the server when the grace delay of an absent seat runs out, with no new view pushed

- A bot that settles one step for a seat whose delay ran out gives the seat back, and the
  seat has the whole delay of its next step.
Held by: `due-work.core.test.ts` › gives a seat that owes the discard and the blocker of a seven a whole delay for each

- A classic turn whose timer ran out stays the bot's to its end, whatever the other seats owe.
Held by: `due-work.core.test.ts` › leaves a timed out classic turn to the bot to its end, even while others owe a discard

- A taken-over seat is given back on the resume route or by its next action, before the action.
Held by: `play.controller.test.ts` › gives a taken-over seat back on the resume route or on its next action

- A seat given back over HTTP ends its absence in the same transaction, so a seat with no
  socket is not taken over again at the next wake.
Held by: `api/src/realtime/socket.service.test.ts` › ends the absence of a seat resumed over HTTP with no socket, so the next wake keeps it

- A human seat whose action is applied over HTTP ends its absence in the same transaction,
  so a seat that plays with no socket is not taken over at the next wake.
Held by: `api/src/realtime/socket.service.test.ts` › ends the absence of a seat whose human plays over HTTP before the takeover, so the next wake keeps it

## Reaction

- A sender sends at most a fixed number of reactions in a window through one API instance,
  and the rest are dropped. Two instances each admit up to that number.
Held by: `reaction-rate.core.test.ts` › drops a reaction once the limit was sent within the window, and keeps the recent ones

- The limiter forgets a sender quiet for a whole window, so what it keeps does not grow for
  the life of the instance.
Held by: `reaction-rate.core.test.ts` › lists the senders whose every reaction is a whole window old, so the limiter forgets them
