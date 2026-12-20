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
- A defender reaches the mighty level only from the third politics level.
Held by: `defender.core.test.ts` › makes a mighty defender only from the third politics level
- A defender acts only while active, once a turn, and acting leaves it
  inactive.
Held by: `defender-moves.core.test.ts` › refuses a defender that is not ready and a destination that is taken or off the network
- A defender pushes off only a strictly weaker rival, whose owner then
  relocates it.
Held by: `defender-moves.core.test.ts` › refuses an empty or own target, a target as strong and a target off the network

## Barbarians

- When the island holds, the one seat with the most active strength earns a
  defender point, and every defender goes inactive.
Held by: `barbarian.core.test.ts` › gives the defender point to the one seat that defended most when the island holds
- A tie for the most active strength earns nobody the point.
Held by: `barbarian.core.test.ts` › gives no defender point when the strongest defenders tie
- When the island falls, each weakest seat with a city loses one city of its
  choice.
Held by: `barbarian.core.test.ts` › makes the weakest seats with a city choose one to lose when the island falls
- Production waits until every seat that lost the attack chose its city.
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
- Progress cards replace the development cards, whose deck starts empty.
Held by: `cities-setup.core.test.ts` › stocks the commodities, empties the development deck and opens the expansion state
