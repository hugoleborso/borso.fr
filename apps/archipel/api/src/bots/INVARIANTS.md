# Invariants of archipel, in `api/src/bots`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Bot

- A Débutant never plays a move the reducer refuses, in any mode, so a game of bots
  alone always reaches a winner.
Held by: `bot-policy.beginner-games.core.test.ts` › finishes $label with no refused record

- An Amateur never plays a move the reducer refuses, in any mode, so a game of bots
  alone always reaches a winner.
Held by: `bot-policy.casual-games.core.test.ts` › finishes $label with no refused record

- A Confirmé and an Expert never play a move the reducer refuses, in any mode, so a
  game of bots alone always reaches a winner.
Held by: `bot-policy.seasoned-games.core.test.ts` › finishes $label with no refused record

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

- For two rounds after a player declines an exchange, no bot offers that player the same
  cards for the same cards, whatever the counts. The other seats still hear it.
Held by: `bot-trade.core.test.ts` › is not proposed to them for two rounds, while the others still hear it

- In a rush, a bot counts the rounds since a declined exchange by the rolls.
Held by: `bot-trade.core.test.ts` › counts the rounds of a rush by its rolls

- A Débutant never proposes an offer.
Held by: `bot-policy.core.test.ts` › lets an Amateur, a Confirmé and an Expert propose one offer after rolling, and never a Débutant

- A bot of any level never accepts an offer from a partner who could reach the target in
  one turn with the cards it holds after the trade.
Held by: `bot-policy.core.test.ts` › refuses at $level an offer that would let a partner three points from the target win the turn

- A bot never refuses a partner for its points while the target is out of the reach of
  its turn, so bots go on trading.
Held by: `bot-policy.core.test.ts` › accepts at $level the same offer from the same partner while the target is out of its reach

- A bot never confirms its own offer with a partner who could win in one turn.
Held by: `bot-trade.core.test.ts` › is never the one its own offer is confirmed with

- A bot addresses no offer to a partner who could win in one turn.
Held by: `bot-trade.core.test.ts` › is left out of the offer, and no offer goes out when every seat could win

- A bot of any level counts the worth of extra cards in an offer, even past the fourth of a
  kind and when they complete no purchase.
Held by: `bot-trade.core.test.ts` › sees the worth of extra cards that complete no purchase, even past the fourth of a kind

- An Amateur accepts two cards or more for one, unless the card asked breaks a purchase
  other than a road or a ship it can make now.
Held by: `casual-trade.core.test.ts` › refuses extra cards when the card asked breaks a purchase it can make now

- In a game with the city expansion, an Amateur keeps the card of a defender it can build now.
Held by: `casual-trade.core.test.ts` › refuses extra cards for the card of a defender it can build now

- In a game with the city expansion, an Amateur keeps the card of a city wall it can build now.
Held by: `casual-trade.core.test.ts` › refuses extra cards for the card of a city wall it can build now

- An Amateur gives away a card that pays for a road.
Held by: `casual-trade.core.test.ts` › gives away a card that pays for a road

- An Amateur gives away a card that pays for a ship.
Held by: `casual-trade.core.test.ts` › gives away a card that pays for a ship it can place now

- An Amateur accepts at least 80 % of the three-for-one offers and 65 % of the two-for-one
  offers it can honour, from partners who could not win that turn.
Held by: `bot-policy.core.test.ts` › accepts at least 80 % of three cards for one and 65 % of two for one in $label

- An Amateur gives a card that breaks a purchase only when the trade completes a better one.
Held by: `casual-trade.core.test.ts` › breaks a purchase only for a better one the trade completes

- An Amateur accepts one card for one when the card received serves its next purchase and
  the card asked does not.
Held by: `casual-trade.core.test.ts` › accepts one for one when it serves its next purchase and the card asked does not

- A bot confirms a counter-offer only when it would have accepted the same terms as an
  offer, so a bad counter is never taken because it was answered first.
Held by: `bot-trade.core.test.ts` › withdraws rather than confirm a counter-offer that breaks its city

- An Amateur ends its turn once no move is worth more than its position, so its turns
  end.
Held by: `casual-bot.core.test.ts` › ends its turn when no move is worth more than the position

- An Amateur always places a piece the setup awaits, even when no choice raises its
  position, because setup has no move that ends the turn.
Held by: `casual-bot.core.test.ts` › lays a setup road even when no road raises its position

- An Amateur sets its first corners on one drawn among those of at least
  65 % of the best harvest score, so they are good and not always the best.
Held by: `casual-bot.core.test.ts` › sets its first corners on one of the good ones, not always on the best

- An Amateur moves the blocker where it stops the most harvest, whoever leads, and off its
  own tiles.
Held by: `casual-bot.core.test.ts` › moves the blocker where it stops the most, whoever leads, and never onto its own tile

- An Amateur steals from the fullest hand, not from the leader.
Held by: `casual-bot.core.test.ts` › steals from the fullest hand rather than from the leader

- A Confirmé and an Expert move the blocker onto the best tile of the leader, never onto
  their own.
Held by: `bot-policy.core.test.ts` › hunts the leader with the blocker of a Confirmé and an Expert, never of an Amateur

- An Amateur misses its best move from time to time, and then plays its best move of
  another kind, which is still worth more than its position.
Held by: `casual-bot.core.test.ts` › misses its best move from time to time for its second idea

- An Amateur never misses the move that wins the game.
Held by: `casual-bot.core.test.ts` › never misses the move that wins the game

- An Amateur draws its corners and its misses from the bot's own draw, so the same draw
  gives the same game.
Held by: `bot-policy.core.test.ts` › replays the same Amateur game from the same seed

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

- An Expert looks for a line that wins this turn before it plays the development card a
  Confirmé would time.
Held by: `expert-search.core.test.ts` › starts a line that wins the turn before it plays its timed card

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

- An Expert searches its turn only once its turn gain reaches the target, so an early
  turn costs it little thinking time.
Held by: `expert-search.core.test.ts` › searches nothing while no line of the turn can reach the target

- A bot follows a road network once for all the moves that leave it as it is, so a card
  that lists hundreds of moves costs no more thinking time than one that lists a few.
Held by: `greedy-value.core.test.ts` › follows one network once, however many moves leave it as it is

- An Expert thinks with a smaller node budget in a live rush.
Held by: `expert-search.core.test.ts` › thinks with a smaller node budget in a live rush

## Turn gain

- A turn gain counts the pieces a seat may still place and pay, with any card of its
  hand standing for any other, since the hand is hidden.
Held by: `turn-gain.core.test.ts` › counts the city its hand can pay, once per settlement and per city left

- A turn gain counts the longest road when the hand can pay the links still missing, and
  leaves out a rival road that a corner in the seat's reach can cut.
Held by: `turn-gain.core.test.ts` › needs one road more than the longest rival road, unless a corner in its reach can cut it

- A turn gain counts each held development card as a victory point, and one of them as
  the knight that takes the largest army when that brings more.
Held by: `turn-gain.core.test.ts` › counts the largest army a held card can take

- A turn gain counts one held development card as two free roads or two cards when that
  brings more.
Held by: `turn-gain.core.test.ts` › counts the two roads or the two cards a held card can bring

- A turn gain never counts the pile a monopoly could take, because it would refuse
  partners far from the target.
Held by: `turn-gain.core.test.ts` › leaves out the pile a monopoly could take

- A turn gain counts the bonus of the first settlement on another island.
Held by: `turn-gain.core.test.ts` › counts the bonus of the first settlement on another island

- A turn gain counts the metropolis the levels lead to, and takes one from a rival.
Held by: `turn-gain.core.test.ts` › takes the metropolis of a rival with one level more, never from the top level

- A turn gain counts the merchant once the seat can hold his card.
Held by: `turn-gain.core.test.ts` › counts the merchant once it can hold his card

## Rebuilt state

- The state an Expert rebuilds from its seat view lists the same moves as that view.
Held by: `rebuilt-state.core.test.ts` › lists the moves its view lists, in $label

- The rebuilt state keeps the card count of every other seat, so a search never
  spends cards a seat does not hold.
Held by: `rebuilt-state.core.test.ts` › keeps its own cards and the card count of every other seat

- The rebuilt state gives a seat the cards it pledged by its answer to an offer, so the
  confirmation the view lists stays legal in it.
Held by: `hidden-estimate.core.test.ts` › holds the cards a seat pledged by its answer to an offer it can still honour

## Greedy value

- Each victory point is worth ten, more than any production a position adds.
Held by: `greedy-value.core.test.ts` › is worth nothing for an empty seat and ten per point

- The production of the opponents counts against a position as their average, so the
  value reads the same at two seats and at six.
Held by: `greedy-value.core.test.ts` › subtracts the average production of the opponents
