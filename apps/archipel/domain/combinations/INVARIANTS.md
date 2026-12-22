# Invariants of archipel, in `domain/combinations`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder.

## Combination

- A rush with the city expansion rolls the event die on the clock and deals
  progress cards from the seat holding the blocker right, then clockwise.
Held by: `rush-roll.core.test.ts` › deals progress cards from the seat holding the blocker right, and throws on any other order
- In a rush, a city the barbarians take does not hold production back or stop
  the clock. The city still stands when the roll pays.
Held by: `rush-roll.core.test.ts` › produces at once while the seat the barbarians beat still owes its city, and the clock runs on
- When the barbarians land on a seven in a rush, the seven is settled first and
  the city is asked for after it.
Held by: `rush-roll.core.test.ts` › pauses only for the seven when the barbarians land on it, and asks for the city after
- In a rush, an aqueduct choice does not stop the clock.
Held by: `rush-roll.core.test.ts` › asks for an aqueduct resource without stopping the clock
- In a rush, a gold field choice does not stop the clock. The next roll comes,
  and a seat keeps every choice it is owed.
Held by: `rush-roll.core.test.ts` › rolls on while a gold field choice waits, and keeps every choice a seat is owed
- In a rush, a progress card makes its victim alone wait.
Held by: `rush-roll.core.test.ts` › never pauses for a progress card, whose victim alone waits
- A clock roll that takes a seat to the target crowns it at once.
Held by: `rush-roll.core.test.ts` › crowns a seat a clock roll takes to the target with a victory point card
- A defender chasing the blocker in a rush leaves the clock running.
Held by: `rush-roll.core.test.ts` › leaves the clock running for a defender chasing the blocker
- In a rush a defender acts once between two rolls.
Held by: `rush-roll.core.test.ts` › lets a defender act once between two rolls
- In a rush a ship moves once between two rolls.
Held by: `rush-roll.core.test.ts` › moves a ship once between two rolls, and again after the next roll
- In a rush, an island bonus that takes a seat to the target crowns it on
  the same record.
Held by: `rush-roll.core.test.ts` › crowns a seat at once when an island bonus takes it to the target
- A defender chases the pirate from a vertex beside it, and then moves only
  the piece it stands beside.
Held by: `sea-with-cities.core.test.ts` › chases the pirate from a vertex beside it, and then moves only the pirate
- With the sea and city expansions, a rolled gold field pays a city two cards
  of its choice and no commodity.
Held by: `sea-with-cities.core.test.ts` › pays a city beside a rolled gold field two cards of its choice and no commodity
- A seat with gold to choose gets no aqueduct on the same roll.
Held by: `sea-with-cities.core.test.ts` › gives no aqueduct to a seat that has gold to choose, and still gives it to the others
- A city beside a revealed tile yields that tile's commodity.
Held by: `sea-with-cities.core.test.ts` › gives a city beside a revealed forest its paper beside its wood
- A metropolis and an island bonus both count in a seat's public points.
Held by: `sea-with-cities.core.test.ts` › counts a metropolis and an island bonus together in the public points
- A rush with the sea expansion replays from its log to the same state.
Held by: `rush-roll.core.test.ts` › plays a rush with the sea expansion to a winner and replays it to the same state
- A rush with the city expansion replays from its log to the same state.
Held by: `rush-roll.core.test.ts` › plays a rush with the city expansion to a winner and replays it to the same state
- A classic game with both expansions replays from its log to the same state.
Held by: `sea-with-cities.core.test.ts` › plays to a winner and replays to the same state
- A rush with both expansions replays from its log to the same state, every
  decision but a discard has a legal answer, and no view shows a secret.
Held by: `rush-roll.core.test.ts` › plays a rush with both expansions to a winner and replays it to the same state

## Decision

- In a rush, a decision nobody can answer any more is dropped, so no seat
  waits on it.
Held by: `owed-decision.core.test.ts` › drops only the decisions nobody can answer any more
- In a rush, a seat whose cards another seat is owed keeps playing and spends
  none of them.
Held by: `owed-decision.core.test.ts` › keeps playing but spends none of its cards until the other seat took them
- An offer accepted before a card is owed is not paid with that card.
Held by: `owed-decision.core.test.ts` › is not paid with through an offer it accepted before
