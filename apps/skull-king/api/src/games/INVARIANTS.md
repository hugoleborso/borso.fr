# Invariants of skull-king, in `api/src/games`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/skull-king/`.

## Game

- Moving a game names the round and phase to land on rather than a step, so
  two phones pressing play at once land on the same state.
Held by: `games.controller.test.ts` › moves the phase idempotently, so two phones pressing play land on the same state
- A game is never deleted, even once it is finished.
Held by: `games.controller.test.ts` › keeps a finished game for ever, with no route that deletes it

## Expansion

- A game is created with or without the expansion and stays so. No later
  write accepts the choice.
Held by: `games.controller.test.ts` › keeps the expansion a game was created with, whatever a later write asks
- A rematch has the expansion when the game it follows has it.
Held by: `games.controller.test.ts` › starts a rematch with the expansion of the game it follows: %s

## Bonus

- A game without the expansion refuses the four kinds of the expansion and a
  seventh pirate.
Held by: `games.controller.test.ts` › takes the four cards of the expansion and a seventh pirate only in a game that has it
- Two phones counting two different cards of one player at the same instant
  both land.
Held by: `games.controller.test.ts` › keeps two cards of one player counted at the same instant, $first first

## Count seen

- Of two phones changing the same card of one player at the same instant, the
  first lands, and the second is refused and its author told.
Held by: `games.controller.test.ts` › refuses the second of two changes of one card at the same instant, $first first
- A card is never written without the count its author saw.
Held by: `games.controller.test.ts` › refuses a card written without the count its author saw

## Cell seen

- Two phones writing the bid and the tricks of one player at the same instant
  both land.
Held by: `games.controller.test.ts` › keeps the bid and the tricks of one player written at the same instant, $first first
- Of two phones giving one cell two different values at the same instant, the
  first lands, and the second is refused and its author told.
Held by: `games.controller.test.ts` › refuses the second of two changes of one cell at the same instant, $first first
- Tricks set to the bid store no count, so they are refused once the bid or its
  adjustment changed.
Held by: `games.controller.test.ts` › refuses the second of tricks set to the bid and a change of that bid at the same instant, $first first
- A bid or an adjustment is refused once the tricks its author saw became the
  bid.
Held by: `games.controller.test.ts` › refuses the second of tricks set to the bid and a change of that bid at the same instant, $first first
- One phone's quick taps never refuse each other while each one lands.
Held by: `games.controller.test.ts` › takes the quick taps of one phone, each written with what the tap before it left
- A bid, tricks, a missed mark or an ability is never written without the value
  its author saw.
Held by: `games.controller.test.ts` › refuses a cell written without the value its author saw

## Revision

- Two phones writing two different cells of one game at once both land.
  Neither is refused, even when the database aborts one and it is retried.
Held by: `games.controller.test.ts` › keeps two writes to different cells sent at once, retrying the one the database aborts
- Every write raises the revision of its game, so a view of a higher revision
  holds every write a view of a lower one holds.
Held by: `games.controller.test.ts` › answers each write with a higher revision that holds every earlier write

## Join code

- A join code names one game for ever. It is never released, so a finished
  game still opens by its code.
Held by: `games.controller.test.ts` › still opens a finished game by its code, since a code is never released
- Two games claiming one code at once get it for one game and nothing for
  the other.
Held by: `games.controller.test.ts` › gives a join code to one of two games claiming it at once, and nothing to the other

## Player

- Two phones changing two fields of one player at the same instant, the name,
  the icon, the colour or the pirate, both land.
Held by: `games.controller.test.ts` › keeps two fields of one player changed at the same instant, $first first
- Of two phones giving one field of a player two different values at the same
  instant, the first lands, and the second is refused and its author told.
Held by: `games.controller.test.ts` › refuses the second of two changes of one player field at the same instant, $first first
- A field of a player is never written without the one its author saw.
Held by: `games.controller.test.ts` › refuses a player field written without the one its author saw
- Two phones asking for a rematch at the same instant start one rematch.
Held by: `games.controller.test.ts` › starts one rematch however many phones ask at the same instant

## Round

- Two phones writing two cells of one round never overwrite each other.
Held by: `games.controller.test.ts` › keeps two writes to different cells of the same round

## Bid adjustment

- At most one player of a round moves a bid, even when two ask at the same
  instant.
Held by: `games.controller.test.ts` › gives Harry the Giant to the first of two players asking for it at once

## Rascal bet

- At most one player of a round bets.
Held by: `games.controller.test.ts` › records one Rascal of Roatan bet per round, and refuses a second

## Phase

- A correction that unbalances a round and a move past it, sent at the same
  instant, cannot both succeed.
Held by: `games.controller.test.ts` › refuses to leave a round that a correction sent at the same instant unbalances

## Account game

- A game a signed-in player writes to, claims a seat in or asks a rematch of
  joins their list.
Held by: `api/src/accounts/accounts.controller.test.ts` › lists a game a signed-in phone writes to, claims a seat in or asks a rematch of

## Claim

- A seat linked to one account is never handed to another. Of two accounts
  claiming one seat at the same instant, only the first gets it.
Held by: `api/src/accounts/accounts.controller.test.ts` › gives a seat to the first of two accounts claiming it at the same instant
