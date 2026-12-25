# Invariants of archipel, in `domain/rules`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Refusal

- A refused action changes nothing and returns one reason from the closed list,
  so the screen always has a message to show.
Held by: `domain/reduce.core.test.ts` › applies a record, sets the revision and refuses with a typed reason
- Once a game is finished every record is refused, so nothing moves after the
  winner.
Held by: `domain/reduce.core.test.ts` › refuses everything once the game is finished

## Outcome

- The rules never draw chance themselves: a record that needs dice or a card
  and lacks the server's draw cannot be applied.
Held by: `play.core.test.ts` › throws when the record lacks the draw, because the server must always store it
- Replaying a game's log from its first state gives back the same state, so a
  snapshot can always be rebuilt.
Held by: `domain/reduce.core.test.ts` › replays a whole scripted game from the first placement to a victory

## Setup

- Seats place in snake order from the seat the server drew, each a settlement
  then a road beside it.
Held by: `setup.core.test.ts` › goes round from the first seat and back in reverse
- A setup road touches the settlement just placed.
Held by: `setup.core.test.ts` › places a settlement free, then waits for a road that touches it

## Settlement

- A settlement never stands beside another building, whoever owns it.
Held by: `placement.core.test.ts` › refuses a taken corner, then one beside a building
- After setup a settlement stands on its seat's road network.
Held by: `build.core.test.ts` › refuses a corner off the network, without pieces or without the cards
- Only the second setup settlement gives starting cards, one per resource tile
  around it.
Held by: `setup.core.test.ts` › gives one card per resource tile beside the second settlement only

## City

- A city replaces only its own seat's settlement, which goes back to the
  supply.
Held by: `build.core.test.ts` › replaces an own settlement, which goes back to the supply

## Road

- A road extends from its seat's building or road, and an opponent building
  on the shared corner stops it.
Held by: `placement.core.test.ts` › stops at an opponent building on the road end

## Award

- The longest road stays with its holder on a tie and passes only to a
  longer road.
Held by: `award.core.test.ts` › stays with its holder on a tie and passes on a longer road
- A longest road cut by an opponent settlement goes to a unique leader, or to
  nobody.
Held by: `award.core.test.ts` › when cut, goes to a unique leader or to nobody
- An opponent piece at the end of a road cuts nothing off its length.
Held by: `award.core.test.ts` › counts every road between two opponent settlements that stand at its ends
- The largest army passes only to a seat with strictly more knights.
Held by: `award.core.test.ts` › passes only to a seat with strictly more knights than the holder

## Victory point

- A seat wins only on its own turn, hidden cards included, so nobody wins
  between turns.
Held by: `victory.core.test.ts` › never crowns a seat on another seat turn, which waits for its own
- A victory point card counts toward its seat's total and never shows in the
  public count.
Held by: `victory.core.test.ts` › add the hidden victory point cards only to the seat total

## Development card

- A seat plays at most one development card a turn, never one bought this
  turn.
Held by: `development-card.core.test.ts` › refuses a card bought this turn, a second card and a card not held

## Blocker

- On a seven every seat over seven cards discards half before the blocker
  moves.
Held by: `blocker.core.test.ts` › waits for every seat over the limit, in any order, then for the blocker
- The blocker always moves to another land tile.
Held by: `blocker.core.test.ts` › is for the seat asked, to another land tile, never the pirate
- A tile under the blocker produces nothing.
Held by: `production.core.test.ts` › gives nothing from the tile under the blocker
- With the friendly blocker on, the blocker stays off tiles beside a seat with
  two points or fewer.
Held by: `blocker.core.test.ts` › keeps the blocker off tiles beside seats with two points or fewer
- The friendly blocker lifts when no unprotected tile is left.
Held by: `blocker.core.test.ts` › lifts when every tile the blocker could reach is protected

## Bank

- When the bank runs short of a resource two seats claim, nobody gets it.
Held by: `production.core.test.ts` › gives nobody a short resource two seats claim, and still gives the others
- A lone claimant of a short resource gets what the bank has left.
Held by: `production.core.test.ts` › gives a lone claimant what the bank has left of a short resource
- A bank trade meets the seat's best rate exactly, from its ports.
Held by: `trade.core.test.ts` › refuses a rate not met, an uneven count, a malformed trade, cards not held and an empty bank

- With the city expansion on, commodities trade with the bank at the seat's
  base rate.
Held by: `trade.core.test.ts` › trades commodities with the bank at the base rate, and two for one from the third trade level

## Harvest

- The harvest a screen shows is the one the server gives, read from the same rule on the view.
Held by: `production.core.test.ts` › lists what each seat gets from a total, by seat, with every card of a seat together

## Offer

- Only the seat that made an offer confirms it, with a partner who accepted
  or countered and still holds the cards.
Held by: `trade.core.test.ts` › refuses a closed offer, a seat that did not make it, a partner who did not agree and missing cards
- Seats trade commodities with each other only once the city expansion is on.
Held by: `trade.core.test.ts` › trades commodities between seats once the city expansion is on, and refuses them without it
- Every open offer closes when the turn ends.
Held by: `turn-flow.core.test.ts` › passes the dice clockwise and closes every open offer
- In classic, an offer a bot makes to a player expires alone after a fixed delay. No other offer does.
Held by: `trade.core.test.ts` › closes by itself an offer a bot makes to a player on its turn, and no other offer
- The state keeps the exchange a player declined, once, with its turn, and forgets it when
  that player accepts it.
Held by: `trade.core.test.ts` › keeps what a player declined with the turn, once per exchange, and forgets it once they accept
- The state keeps nothing a bot declined.
Held by: `trade.core.test.ts` › keeps nothing a bot declined, nor a player who accepts

## Build window

- In a build window only the seats still waiting may build, and nobody rolls.
Held by: `build-window.core.test.ts` › lets a waiting seat build a road but not roll

## Discard cause

- A discard a seven asks for ends with the blocker move.
Held by: `blocker.core.test.ts` › waits for every seat over the limit, in any order, then for the blocker
- A discard a sabotage asks for resumes the turn once the last seat discards,
  and the blocker stays.
Held by: `domain/cities/progress-politics.core.test.ts` › makes every seat with as many points and two cards or more discard half its hand
