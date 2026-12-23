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
Held by: `bot-policy.core.test.ts` › discards exactly the count the game asks, at every level

- A bot answers every offer made to it before it plays anything else.
Held by: `bot-policy.core.test.ts` › answers every offer made to it before anything else

- A bot proposes at most one offer a turn, just after its roll.
Held by: `bot-trade.core.test.ts` › proposes once a turn, on its own turn or in a live rush

- A Débutant never proposes an offer.
Held by: `bot-policy.core.test.ts` › lets an Amateur, a Confirmé and an Expert propose one offer after rolling, and never a Débutant

- A bot of any level never accepts an offer from a seat two points from the target, so
  no trade it gives lets its partner win.
Held by: `bot-policy.core.test.ts` › refuses at every level an offer from a seat two points from the target, so no trade lets the partner win

- A bot never confirms its own offer with a seat two points from the target.
Held by: `bot-trade.core.test.ts` › is never the one its own offer is confirmed with

- A bot addresses no offer to a seat two points from the target.
Held by: `bot-trade.core.test.ts` › is left out of the offer, and no offer goes out when every seat is that close

- A bot confirms a counter-offer only when it would have accepted the same terms as an
  offer, so a bad counter is never taken because it was answered first.
Held by: `bot-trade.core.test.ts` › withdraws rather than confirm a counter-offer that breaks its city

- An Amateur ends its turn once no move is worth more than its position, so its turns
  end.
Held by: `casual-bot.core.test.ts` › ends its turn when no move is worth more than the position

- An Amateur always places a piece the setup awaits, even when no choice raises its
  position, because setup has no move that ends the turn.
Held by: `casual-bot.core.test.ts` › lays a setup road even when no road raises its position

- An Amateur sets its first settlement on a corner of best harvest score.
Held by: `casual-bot.core.test.ts` › sets its first settlement on the corner of best harvest

- An Amateur moves the blocker onto the best tile of the leader, never onto its own.
Held by: `bot-decision.core.test.ts` › moves the blocker onto the leader best tile and off its own

- An Amateur gives away the cards it values least and takes the ones it values most.
Held by: `bot-decision.core.test.ts` › gives away the cards it values least and takes the ones it values most

- An Amateur lets its weakest defender change sides.
Held by: `bot-decision.core.test.ts` › lets its weakest defender change sides

- A Confirmé counts the two points of the longest road when a road or a ship takes it.
Held by: `solid-bot.core.test.ts` › takes the longest road rather than settle one more corner

- A Confirmé counts the extra point of its first settlement on another island.
Held by: `point-gain.core.test.ts` › counts the point of the first settlement on another island

- A Confirmé never removes its own road with a progress card.
Held by: `expansion-value.core.test.ts` › removes the road of a rival, never its own

- A Confirmé aims a card that names a victim at the leader.
Held by: `expansion-value.core.test.ts` › aims a card at the leader rather than at another seat

- A Confirmé places the merchant for its point, on the tile it harvests most, and moves
  one it holds only to a better tile.
Held by: `expansion-value.core.test.ts` › places the merchant for its point, on the tile that harvests it most

- A Confirmé opens cheap trades only on a card it holds four of.
Held by: `expansion-value.core.test.ts` › opens cheap trades only on a card it holds four of

- An Expert keeps its commodities when it must discard and holds other cards.
Held by: `bot-policy.core.test.ts` › saves its commodities at an Expert when it must discard, where a Confirmé throws them first

- An Expert chases the blocker off its own tile with an active defender.
Held by: `expert-search.core.test.ts` › chases the blocker off its own tile with an active defender

- A Confirmé chooses the dice its own cities harvest and the token swap that brings
  them a better number.
Held by: `expansion-value.core.test.ts` › chooses the dice its own cities harvest, and the swap that brings them a better number

- An Amateur fixes the dice before rolling only on a total its own buildings harvest
  twice or more.
Held by: `expansion-value.core.test.ts` › fixes the dice before the roll only on a total its own buildings harvest twice

- An Amateur plays a knight before rolling when the blocker stops one of its tiles.
Held by: `casual-bot.core.test.ts` › plays a knight before rolling when the blocker sits on its tile

- A Confirmé plays a monopoly only on the card the other seats received from the last
  roll, and only once they received three or more.
Held by: `solid-timing.core.test.ts` › plays a monopoly on the card the table just received

- An Expert plays the development card a Confirmé would time before it searches.
Held by: `expert-search.core.test.ts` › plays its timed card before it searches

- An Expert values a move that opens a decision or reveals a hidden tile by its
  projection, since its search cannot play past what the view hides or awaits.
Held by: `expert-search.core.test.ts` › values a knight by its projection, since the blocker move it opens lies past the line

- An Expert plays the move that starts a winning line of its own turn when one exists.
Held by: `expert-search.core.test.ts` › finds the two roads that take the longest road and win this turn

- An Expert plays the Confirmé move unless its search finds a line that wins this turn,
  or its commodities or a chase of the blocker change what it values most.
Held by: `expert-search.core.test.ts` › plays the Confirmé move over a better line that wins nothing this turn

## Opening

- A Confirmé opens on the corner of best weighted harvest, where wheat and ore weigh
  more than wood and brick, and wool less.
Held by: `solid-bot.core.test.ts` › opens on wheat and ore where an Amateur counts only the pips

- An Expert sets its second settlement on the resources its first one lacks.
Held by: `opening.core.test.ts` › sets its second settlement on the resources its first one lacks

- An Expert points its setup road at the richest corner it can settle next.
Held by: `opening.core.test.ts` › points its setup road at the richest free corner within three roads, not at the nearest

## Build plan

- A Confirmé makes a build that needs up to two bank or port trades when no single
  move is worth more.
Held by: `solid-bot.core.test.ts` › makes the two-trade city an Amateur misses

- A Confirmé starts a build plan only with a trade the rules list, so it plans nothing
  the bank cannot pay.
Held by: `build-plan.core.test.ts` › starts with the very trade the rules list, and plans nothing the bank cannot pay

## Node budget

- An Expert stops expanding once it has valued its node budget, so its thinking time
  is bounded by a count and the same view gives the same move.
Held by: `expert-search.core.test.ts` › stops at its node budget and skips a move its rebuilt state refuses

- An Expert searches its turn only once the target is within the points one turn can
  bring, so an early turn costs it no thinking time.
Held by: `expert-search.core.test.ts` › searches only within the points one turn can bring

- A bot follows a road network once for all the moves that leave it as it is, so a card
  that lists hundreds of moves costs no more thinking time than one that lists a few.
Held by: `greedy-value.core.test.ts` › follows one network once, however many moves leave it as it is

- An Expert thinks with a smaller node budget in a live rush.
Held by: `expert-search.core.test.ts` › thinks with a smaller node budget in a live rush

## Rebuilt state

- The state an Expert rebuilds from its seat view lists the same moves as that view.
Held by: `rebuilt-state.core.test.ts` › lists the moves its view lists, in $label

- The rebuilt state keeps the card count of every other seat, so a search never
  spends cards a seat does not hold.
Held by: `rebuilt-state.core.test.ts` › keeps its own cards and the card count of every other seat

## Greedy value

- Each victory point is worth ten, more than any production a position adds.
Held by: `greedy-value.core.test.ts` › is worth nothing for an empty seat and ten per point

- The production of the opponents counts against a position as their average, so the
  value reads the same at two seats and at six.
Held by: `greedy-value.core.test.ts` › subtracts the average production of the opponents
