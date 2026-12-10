# Invariants of banana-rush, in `api/src/games`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/banana-rush/`.

## Game

- A game starts once, even when the host taps start twice at the same instant.

Held by: `api/src/games/games.controller.test.ts` › starts the game once when the host taps start twice at the same instant

- A finished game announces one rematch table, however often and however
  fast the host taps.

Held by: `api/src/games/games.controller.test.ts` › answers the same table to a host who taps twice
Held by: `api/src/games/games.controller.test.ts` › opens one table when the host taps twice at the same instant

## Player

- Only the host can start the game.

Held by: `api/src/games/games.controller.test.ts` › refuses a start from anybody but the host

- A player's secret token never reaches the other phones, so nobody can act
  in another player's name.

Held by: `api/src/games/games.controller.test.ts` › never puts anybody token in what every phone receives

- A game never seats more players than its table holds, and no two players
  share a seat or a monkey, even when they arrive at the same moment.

Held by: `api/src/games/games.controller.test.ts` › refuses a player arriving at a full table
Held by: `api/src/games/games.controller.test.ts` › refuses a monkey somebody already picked
Held by: `api/src/games/games.controller.test.ts` › seats exactly as many players as the table holds when they all arrive at once
Held by: `api/src/games/games.controller.test.ts` › seats one of two players who pick the same monkey at the same moment

- Nobody is seated in a game that has started, even when the arrival and the
  host's start happen at the same moment.

Held by: `api/src/games/games.controller.test.ts` › refuses a player arriving after the game started
Held by: `api/src/games/games.controller.test.ts` › never seats a player whose arrival overlaps the host starting the game

## Bid

- A player bids once per round.

Held by: `api/src/games/games.controller.test.ts` › refuses a second bid in the same round

- A bid outside the allowed range is refused before it reaches the game.

Held by: `api/src/games/games.controller.test.ts` › refuses a bid above the maximum before it reaches the game

- A bid is never shown to another player before the round resolves. The
  others only learn that somebody has answered.

Held by: `api/src/games/games.controller.test.ts` › keeps a bid secret from the other players until the round resolves
Held by: `api/src/games/game-view.core.test.ts` › says who has answered without ever saying what they wrote

## Stash

- A stash never goes below zero. A player who cannot pay a tariff busts to
  exactly zero and stays in the game.

Held by: `api/src/games/round.core.test.ts` › marks the busted player and leaves them nothing
Held by: `api/src/games/round.core.test.ts` › cascades to the next bidder when the highest one cannot pay, landing on 0, 18 and 12

## Crate

- After each round the crate refills to the largest stash on the table, and
  never to less than one banana, so a game cannot reach a state where nothing
  can be won.

Held by: `api/src/games/round.core.test.ts` › refills the crate to the largest stash on the table
Held by: `api/src/games/round.core.test.ts` › never lets the crate fall to nothing, so a game cannot deadlock

## Tariff

- Tied leaders split the crate and pay no tariff at all.

Held by: `api/src/games/round.core.test.ts` › splits the crate between tied leaders and charges no tariff

- Several players tied for second place split one tariff, and the remainder
  is discarded rather than rounded up.

Held by: `api/src/games/round.core.test.ts` › splits one tariff between everyone tied for second place
Held by: `api/src/games/round.core.test.ts` › discards the remainder when a tariff does not divide evenly

## Bust

- When the winner cannot pay the tariff, they bust and the crate passes down
  to the next bidder, and so on.

Held by: `api/src/games/round.core.test.ts` › cascades to the next bidder when the highest one cannot pay, landing on 0, 18 and 12
Held by: `api/src/games/round.core.test.ts` › lets the last group standing take the crate after every group above it busts

- Busting is not elimination. A player at zero keeps bidding and can win a
  later crate.

Held by: `api/src/games/round.core.test.ts` › lets a player sitting on nothing win a crate and pay a tariff out of it

## Round

- A round of a game has one result, so two last bids arriving together
  cannot settle it twice.

Held by: `api/src/games/games.schema.test.ts` › keys a resolved round on the game and the round number together

## Join code

- No two unfinished games hold the same code, even when they are created at
  the same instant.

Held by: `api/src/games/games.controller.test.ts` › gives two games created at the same instant two different codes
Held by: `api/src/games/games.controller.test.ts` › never hands out the code of a game still being played

- A finished game gives its code back, so a later game may draw it.

Held by: `api/src/games/games.controller.test.ts` › hands the code of a finished game to the next game that draws it

- A rematch never takes the code of the game it follows, because the phones
  at the finished table still use that code to find their new seats.

Held by: `api/src/games/games.controller.test.ts` › announces a rematch that drew the finished game code to the finished table

- A code leaves out the characters people read back wrongly.

Held by: `api/src/games/join-code.utils.test.ts` › leaves out the characters a person reads back wrongly

- A code is accepted as a person types it, in any case and with any spacing.

Held by: `api/src/games/games.controller.test.ts` › accepts the code typed in lower case
Held by: `domain/join-code.core.test.ts` › drops the spaces and the punctuation a player types
