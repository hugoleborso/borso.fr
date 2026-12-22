# Invariants of archipel, in `domain/sea`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder.

## Ship

- A ship lies only on an edge beside the sea, free of any road or ship, and
  linked to its seat's buildings, roads or ships.
Held by: `ship.core.test.ts` › refuses a spot that is missing, inland, taken or off the network
- An opponent building on the shared corner stops a line of ships.
Held by: `ship.core.test.ts` › is stopped by an opponent building on the shared corner
- A seat moves at most one open ship a turn, never one placed this turn.
Held by: `ship.core.test.ts` › refuses a second move, a ship placed this turn, a move in place and a closed ship
- Ships count in the longest road, linked to the roads of the same seat.
Held by: `ship.core.test.ts` › counts ships in the longest road, so the fifth linked ship takes the award
- A road never lies on an edge a ship holds, and a road may start from the end
  of a ship.
Held by: `sea-handlers.core.test.ts` › lets a road start from a ship end, and keeps a road off an edge a ship holds

## Pirate

- No ship is built beside the pirate.
Held by: `ship.core.test.ts` › refuses a spot beside the pirate, without a ship in supply or without the cards
- No ship moves away from or next to the pirate.
Held by: `ship.core.test.ts` › refuses a ship beside the pirate, a destination beside it or off the network
- The pirate always moves to another sea tile.
Held by: `pirate.core.test.ts` › moves only to another sea tile
- Whoever moves the pirate steals only from a ship owner beside it.
Held by: `pirate.core.test.ts` › asks whom to steal from among the ship owners beside it

## Hidden tile

- The rules never draw a hidden tile: a placement that reaches one cannot be
  applied without the face the server drew.
Held by: `hidden-tile.core.test.ts` › throws when the record lacks the draw or the face of a reached tile
- A revealed face always comes out of the hidden pool, so the hidden tiles
  hold exactly the faces the map promised.
Held by: `hidden-tile.core.test.ts` › throws on a face the hidden pool cannot hold
- A seat never sees a hidden tile's face or the hidden pool.
Held by: `sea-handlers.core.test.ts` › lists the legal ship actions and never shows a hidden tile or the hidden pool
- Replaying a sea game's log, revealed tiles included, from its first state
  gives back the same state.
Held by: `sea-handlers.core.test.ts` › plays from the first placement to a winner and replays to the same state

## Gold field

- A rolled gold field pays each seat beside it one card per settlement and two
  per city, of the seat's choice.
Held by: `gold.core.test.ts` › asks each seat beside a rolled gold field for one card per settlement, two per city
- A gold choice takes exactly the count owed, or what the bank still holds when
  it holds less.
Held by: `gold.core.test.ts` › refuses a choice of the wrong size, of commodities or of negative counts

## Island bonus

- A seat earns the island bonus once per island, for its first settlement there
  after setup.
Held by: `island.core.test.ts` › gives nothing on an island where the seat already builds, nor off land
- The island bonus counts toward the seat's public points.
Held by: `sea-handlers.core.test.ts` › lets a ship extend the network, so a settlement lands on a new island and scores
