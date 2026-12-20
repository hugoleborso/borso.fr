# Invariants of archipel, in `domain/combinations`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder.

## Combination

- A rush with the city expansion rolls the event die on the clock and deals
  progress cards from the seat holding the blocker right, then clockwise.
Held by: `rush-roll.core.test.ts` › deals progress cards from the seat holding the blocker right, and throws on any other order
- In a rush, a decision a clock roll opens, such as a city the barbarians
  take or an aqueduct, pauses the clock, which restarts whole once the last
  one is made.
Held by: `rush-roll.core.test.ts` › pauses the clock for the city the barbarians take, then produces and restarts it whole
- In a rush, a gold field choice pauses the clock, and the next roll waits
  for it.
Held by: `rush-roll.core.test.ts` › pauses the clock for a gold field choice, and the next roll waits for it
- A clock roll that takes a seat to the target crowns it at once.
Held by: `rush-roll.core.test.ts` › crowns a seat a clock roll takes to the target with a victory point card
- A defender chasing the blocker in a rush pauses the clock, which resumes
  with the time that was left.
Held by: `rush-roll.core.test.ts` › pauses for a defender chasing the blocker and resumes with the time that was left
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
