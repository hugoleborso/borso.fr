# Invariants of archipel, in `api/src/bots`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Bot

- A bot never plays a move the reducer refuses, at any level and in any mode, so a
  game of bots alone always reaches a winner.
Held by: `bot-policy.core.test.ts` › finishes $label with no refused record

- A bot decides from its own seat view, so the hidden cards of the other seats never
  change its move.
Held by: `bot-policy.core.test.ts` › decides the same move whatever the hidden cards of the other seats hold

- A bot answers every decision the game awaits from it with a move the rules list for
  that decision.
Held by: `bot-policy.core.test.ts` › answers a decision with one of the moves the rules list for it

- A bot asked to discard discards exactly the count asked, from its own cards.
Held by: `bot-policy.core.test.ts` › discards exactly the count the game asks, at both levels

- A bot answers every offer made to it before it plays anything else.
Held by: `bot-policy.core.test.ts` › answers every offer made to it before anything else

- A bot proposes at most one offer a turn, just after its roll.
Held by: `bot-trade.core.test.ts` › proposes once a turn, on its own turn or in a live rush

- A Débutant never proposes an offer.
Held by: `bot-policy.core.test.ts` › lets an Amateur propose one offer after rolling, and never a Débutant

- An Amateur never accepts an offer from a seat two points from the target.
Held by: `bot-trade.core.test.ts` › never helps a seat two points from the target

- An Amateur ends its turn once no move is worth more than its position, so its turns
  end.
Held by: `casual-bot.core.test.ts` › ends its turn when no move is worth more than the position

- An Amateur sets its first settlement on a corner of best harvest score.
Held by: `casual-bot.core.test.ts` › sets its first settlement on the corner of best harvest

- An Amateur moves the blocker onto the best tile of the leader, never onto its own.
Held by: `bot-decision.core.test.ts` › moves the blocker onto the leader best tile and off its own

- An Amateur plays a knight before rolling when the blocker stops one of its tiles.
Held by: `casual-bot.core.test.ts` › plays a knight before rolling when the blocker sits on its tile

## Greedy value

- Each victory point is worth ten, more than any production a position adds.
Held by: `greedy-value.core.test.ts` › is worth nothing for an empty seat and ten per point

- The production of the opponents counts against a position as their average, so the
  value reads the same at two seats and at six.
Held by: `greedy-value.core.test.ts` › subtracts the average production of the opponents
