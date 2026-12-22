# Invariants of archipel, in `domain/cities`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder.

## Improvement

- A level costs as many of its track's commodity as the level bought.
Held by: `improvement.core.test.ts` › buys the next level of a track for as many of its commodity as that level
- A seat needs a city to improve, and a track stops at its fifth level.
Held by: `improvement.core.test.ts` › refuses a maxed track, a seat with no city and a seat short of the commodity
- From the third trade level a seat trades commodities with the bank at two
  for one.
Held by: `domain/rules/trade-rate.core.test.ts` › trades commodities two for one from the third trade level, and at the base rate below it
- A city on forest, pasture or mountains yields one resource and one
  commodity, and a settlement never yields a commodity.
Held by: `city-yield.core.test.ts` › gives a city its commodity beside its resource, and a settlement no commodity

## Metropolis

- The first seat to reach the fourth level of a track gets its metropolis on
  a city that holds none.
Held by: `improvement.core.test.ts` › gives the first seat to reach the fourth level a metropolis on a free city
- A metropolis stays with its holder until another seat climbs above the
  holder's level.
Held by: `improvement.core.test.ts` › keeps the metropolis with its holder until another seat climbs above it
- A metropolis is worth two more points, and progress and defender points
  count as public points.
Held by: `city-points.core.test.ts` › adds two points per metropolis, the progress points and the defender points
- The barbarians never take a metropolis.
Held by: `barbarian.core.test.ts` › spares a metropolis and a seat with no settlement piece to put back

## City wall

- A wall stands only around an own city, one per city, three per seat.
Held by: `city-wall.core.test.ts` › refuses a spot that is not an own city, a walled city and a fourth wall
- Each wall lets its owner keep two more cards on a 7.
Held by: `city-points.core.test.ts` › raises the hand limit on a 7 by two cards per wall
- A city the barbarians take loses its wall.
Held by: `pillage.core.test.ts` › reduces the chosen city to a settlement, drops its wall and gives the piece back

## Defender

- A defender stands only on land, never at open sea at the end of a ship.
Held by: `defender.core.test.ts` › stands a defender only on land, never at open sea at the end of a ship
- A defender stands only on a free vertex of its owner's road network.
Held by: `defender.core.test.ts` › refuses a taken vertex, a vertex off the network, a third basic defender and a short hand
- No seat builds a settlement on a vertex where a defender stands, its own
  included.
Held by: `defender.core.test.ts` › keeps every seat from building a settlement on the vertex a defender holds: seat %i
- A rival's defender, active or not, stops a road and a ship at its vertex as a
  rival's settlement does. A seat's own defender never stops it.
Held by: `defender.core.test.ts` › stops a road at a rival defender, active %s, unless the route reaches the edge from its other end
- A rival's defender, active or not, cuts the longest road as a rival's
  settlement does.
Held by: `defender.core.test.ts` › cuts the longest road of a rival like a settlement, active %s, and never its own
- The longest road is counted again each time a defender comes onto a vertex or
  leaves one, once per action.
Held by: `defender-moves.core.test.ts` › stays with its holder on a tie when one defender chases another off the corner
- A defender reaches the mighty level only from the third politics level.
Held by: `defender.core.test.ts` › makes a mighty defender only from the third politics level
- A defender acts only while active, once a turn, and acting leaves it
  inactive.
Held by: `defender-moves.core.test.ts` › refuses a defender that is not ready and a destination that is taken or off the network
- A defender pushes off only a strictly weaker rival, whose owner then
  relocates it.
Held by: `defender-moves.core.test.ts` › refuses an empty or own target, a target as strong and a target off the network
- A defender pushed off never goes back to the vertex it was pushed from.
Held by: `progress-politics.core.test.ts` › displaces an opponent defender on the player network, and its owner moves it

## Barbarians

- When the island holds, the one seat with the most active strength earns a
  defender point, and every defender goes inactive.
Held by: `barbarian.core.test.ts` › gives the defender point to the one seat that defended most when the island holds
- A tie for the most active strength earns nobody the point.
Held by: `barbarian.core.test.ts` › gives each seat tied for the strongest defense a progress card of its chosen deck instead of a point
- When the island falls, each weakest seat with a city loses one city of its
  choice.
Held by: `barbarian.core.test.ts` › makes the weakest seats with a city choose one to lose when the island falls
- In a classic game, production waits until every seat that lost the attack
  chose its city.
Held by: `cities-roll.core.test.ts` › holds production back until the seats that lost the attack chose their city

## Event die

- The server draws the event die and the progress cards, so a roll record
  without them cannot be applied.
Held by: `cities-roll.core.test.ts` › throws on a record that lacks the event die or the progress draws of a track face
- A cities game replays from its log to the same state.
Held by: `cities-handlers.core.test.ts` › plays a whole scripted cities game to a winner and replays it to the same state
- A track face deals a card to each seat whose level reaches the red die,
  from the roller on.
Held by: `progress-draw.core.test.ts` › lists, from the roller on, each seat whose level reaches the red die
- A seat holding four progress cards draws none.
Held by: `progress-draw.core.test.ts` › skips a seat already holding four progress cards

## Progress card

- A record whose draws differ from the seats and the deck the rules expect
  cannot be applied.
Held by: `progress-draw.core.test.ts` › throws on a record that draws the wrong count, for the wrong seat or a card the deck lacks
- A victory point card is revealed as a point the moment it is drawn.
Held by: `progress-draw.core.test.ts` › hands each drawer its card, and reveals a victory point card as a point
- A played card goes back under its deck.
Held by: `progress-card.core.test.ts` › takes two wheat or two ore from the bank and puts the card back under its deck
- Every progress card can be played. A play that would change nothing is
  refused, so no seat is offered it.
Held by: `cities-candidates.core.test.ts` › offers every progress card that would change something, and the chosen dice before the roll
- The three decks hold every kind of card.
Held by: `cities-setup.core.test.ts` › deals every progress card of the three decks, so every effect can come up
- A card that asks other seats for something waits on each of them, and the
  turn resumes once the last one answers.
Held by: `progress-effect.core.test.ts` › waits on the decisions a card raises, and resumes the turn once the last is answered
- A forced exchange asks no more seats than its player has resources to give
  back.
Held by: `progress-trade.core.test.ts` › asks no more seats than the player has resources to give back, and refuses an exchange of nothing
- A sabotage discard resumes the turn and never moves the robber.
Held by: `progress-politics.core.test.ts` › makes every seat with as many points and two cards or more discard half its hand
- Progress cards replace the development cards, whose deck starts empty.
Held by: `cities-setup.core.test.ts` › stocks the commodities, empties the development deck and opens the expansion state

## Progress reward

- Each seat tied for the strongest defense picks a progress deck and draws its
  top card, while cards are left.
Held by: `barbarian.core.test.ts` › gives each seat tied for the strongest defense a progress card of its chosen deck instead of a point
- No seat is offered a reward when every deck is empty.
Held by: `barbarian.core.test.ts` › rewards no one when the seats that tie find every progress deck empty
- No seat is offered a reward when nobody defends.
Held by: `barbarian.core.test.ts` › rewards no one when every seat ties with no defense on an island with no city
- A reward card that takes a hand past four makes its seat put one card back
  before the roll goes on.
Held by: `progress-answers.core.test.ts` › asks a player over the hand limit to put one progress card back before the roll goes on

## Chosen dice

- Chosen dice are played before the roll, or during a rush interval, and the
  next roll uses them once.
Held by: `progress-science.core.test.ts` › fixes the dice of the coming roll before the roll, and refuses a second pair
- With balanced dice a seat chooses only a pair the deck still holds, so the
  roll that uses it always applies.
Held by: `progress-science.core.test.ts` › refuses with balanced dice a pair the deck no longer holds, so the coming roll always applies

## Merchant

- The merchant goes on a resource tile beside an own building and trades that
  resource two for one.
Held by: `progress-trade.core.test.ts` › places the merchant on a resource tile beside an own building, for a point and a cheap rate
- A seat never places the merchant again on the tile it holds it on.
Held by: `progress-trade.core.test.ts` › refuses the merchant on the tile it already holds, and lets another seat take it over there
- The merchant holder scores one point.
Held by: `city-points.core.test.ts` › gives one point to the seat holding the merchant, and none to the others
- Cheap trades last until the turn ends.
Held by: `progress-trade.core.test.ts` › trades the chosen card two for one until the turn ends
- In a rush, cheap trades last until the next roll.
Held by: `domain/combinations/rush-roll.core.test.ts` › forgets the cheap trades of a progress card at the next roll
