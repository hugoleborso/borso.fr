# Invariants of skull-king, in `api/src/games`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/skull-king/`.

## Game

- Moving a game names the round and phase to land on rather than a step, so
  two phones pressing play at once land on the same state.

Held by: `games.controller.test.ts` › moves the phase idempotently, so two phones pressing play land on the same state

- A game finishes only from the scores of the last round.

Held by: `game-write.core.test.ts` › refuses to finish from an earlier round, from the bids of the last one, or onto another round

## Revision

- Two phones writing two different cells of one game at once both land.
  Neither is refused, even when the database aborts one and it is retried.

Held by: `games.controller.test.ts` › keeps two writes to different cells sent at once, retrying the one the database aborts

- A write the database keeps aborting fails with the conflict once its
  retries are spent, rather than retrying forever.

Held by: `../../packages/shared/persistence/database/conflict-abort.core.test.ts` › gives up with the conflict once the retries are spent

- Every view carries the revision of the game, so a phone can tell the newer
  of two views. A game nobody wrote since its creation is at revision zero.

Held by: `game-view.core.test.ts` › carries the revision of the game, and reads a game nobody wrote since its creation as 0

## Join code

- A join code names one game for ever.

Held by: `games.schema.test.ts` › makes a join code unique by keying its claim on the code

- Two games claiming one code at once get it for one game and nothing for
  the other.

Held by: `games.controller.test.ts` › gives a join code to one of two games claiming it at once, and nothing to the other

- A code holds letters only, leaving out I and O, which a person reads back
  as digits.

Held by: `join-code.utils.test.ts` › draws letters only, leaving out the two a person reads back as digits

- A code is found in any case.

Held by: `games.controller.test.ts` › reads the view by its code in any case, with defaults for every unwritten cell

- Every code ever made reads back unchanged.

Held by: `join-code.utils.test.ts` › only ever builds a code that reads back unchanged

## Player

- A game seats between two and eight players.

Held by: `games.controller.test.ts` › refuses a table of one, or of nine, with the out of range code

- A game seats its players in the order the creation sent them.

Held by: `game-write.core.test.ts` › seats the players in the order sent, from seat 0, with their marks

- A creator marks at most one seat as theirs.

Held by: `games.schema.test.ts` › takes one seat marked as the creator, and refuses two

- The seat a signed-in creator marks is linked to their account, and no
  other seat is.

Held by: `game-write.core.test.ts` › links the seat marked as the creator to the signed-in account, and no other

- Nothing is linked for a guest, even on the seat they mark as theirs.

Held by: `game-write.core.test.ts` › links nothing for a guest, even on the seat marked as the creator

- A phone follows a rematch that starts while the finished game is on
  screen.

Held by: `site/src/lib/game-address.core.test.ts` › follows a rematch another phone starts while this game is on screen

- Opening a finished game that already has a rematch shows that game, not
  the rematch.

Held by: `site/src/lib/game-address.core.test.ts` › opens a finished game that already has a rematch on that game, not the rematch

- A rematch seats the same names, marks and pirates at the same seats. However
  many phones ask, one rematch starts.

Held by: `games.controller.test.ts` › starts a rematch with the same players, marks and pirates, once however many phones ask

- Two phones asking for a rematch at the same instant start one rematch.

Held by: `games.controller.test.ts` › starts one rematch however many phones ask at the same instant

- The phones of a finished game are told where its rematch is, so they can
  follow.

Held by: `games.controller.test.ts` › tells the phones of a finished game where its rematch is

## Mark

- An icon and a colour come from the game's own lists. Any other is refused.

Held by: `games.schema.test.ts` › refuses one player, too many players, an empty name and an unknown mark

- A change to a player touches only what it sends.

Held by: `games.controller.test.ts` › changes a player’s name and mark

- The first seats of a table start with different icons and colours.

Held by: `domain/player-mark.core.test.ts` › gives each of the first seats a different icon and colour

## Pirate

- A pirate is accepted only with every part known.

Held by: `games.schema.test.ts` › takes a pirate on any seat, and refuses one with a part it does not know

- A pirate missing a part is refused.

Held by: `games.schema.test.ts` › refuses a pirate missing a part

- Every seat always shows a pirate. A seat created without one shows the
  pirate its seat suggests.

Held by: `games.controller.test.ts` › dresses a seat created without a pirate as the pirate its seat suggests

- A stored pirate with a part this version no longer offers shows the pirate
  its seat suggests.

Held by: `domain/pirate-avatar.core.test.ts` › suggests the pirate of the seat for a stored part a later version no longer offers

- Changing a pirate is a write like any other, so every phone sees it.

Held by: `games.controller.test.ts` › changes a player’s pirate as a write that bumps the revision

- Every seat of a full table is suggested a different pirate.

Held by: `domain/pirate-avatar.core.test.ts` › gives every seat of a full table a different pirate

- One pirate draws the same face on every phone, with nothing left to
  chance.

Held by: `site/src/lib/pirate-portrait.core.test.ts` › draws a bare pirate with one fixed choice per part and nothing left to chance

- Hair that would poke through a hat is cut to a short crop.

Held by: `site/src/lib/pirate-portrait.core.test.ts` › cuts hair that would poke through a hat down to a short crop

## Last pirate

- A phone remembers the last pirate it built. Anything stored that is not a
  valid pirate reads as none.

Held by: `../../packages/shared/persistence/browser/stored-value.core.test.ts` › answers nothing for JSON the schema refuses

- A new seat starts as the last pirate this phone built.

Held by: `site/src/lib/roster.core.test.ts` › dresses a new seat as the last pirate this phone built

- A new seat does not start as the last pirate this phone built when somebody
  at the table already wears it.

Held by: `site/src/lib/roster.core.test.ts` › suggests the pirate of the seat once somebody at the table already wears the last one

## Round

- Two phones writing two cells of one round never overwrite each other.

Held by: `games.controller.test.ts` › keeps two writes to different cells of the same round

- A round nobody wrote reads as its defaults, so the score sheet is always
  complete.

Held by: `game-view.core.test.ts` › fills a round nobody wrote with no kraken and one default entry per player

- A round the table has not reached cannot be written.

Held by: `games.controller.test.ts` › refuses an entry for a round the table has not reached

- An earlier round can always be corrected.

Held by: `games.controller.test.ts` › corrects an entry of an earlier round

- Each round deals as many cards as its number.

Held by: `domain/round.core.test.ts` › deals as many cards as the round number

- A round deals fewer cards when the deck cannot give every player as many as
  its number.

Held by: `domain/round.core.test.ts` › repeats the largest even deal when the deck runs short for eight players

## Bid

- A bid above the cards dealt that round is refused.

Held by: `games.controller.test.ts` › refuses a bid or tricks above the cards dealt

- A bid written as nothing is cleared.

Held by: `games.controller.test.ts` › answers each entry write with the fresh view, and clears a value written as null

## Missed bid

- A missed bid is stored the moment it is tapped, before any trick is
  chosen, so every phone shows it and the round stays open meanwhile.

Held by: `games.controller.test.ts` › stores a bid marked missed at once, and keeps the round open until its tricks are in

- A bid from before missed bids were recorded reads as made.

Held by: `game-view.core.test.ts` › reads a stored mark, and a row written before the column existed as made

## Tricks

- A made bid scores its bid as tricks taken, whatever tricks were left on it.

Held by: `domain/scoring.core.test.ts` › ignores tricks left on a bid marked made

- A round cannot close while a missed bid has no tricks yet.

Held by: `game-write.core.test.ts` › refuses the next round while a bid marked missed has no tricks yet

- Tricks above the cards dealt that round are refused.

Held by: `games.controller.test.ts` › refuses a bid or tricks above the cards dealt

## Bonus

- Each kind of bonus has its own maximum count.

Held by: `games.schema.test.ts` › bounds every bonus kind by its own maximum

- Clearing the bonuses resets every kind to zero.

Held by: `game-write.core.test.ts` › resets every bonus kind when the bonuses are cleared

- A missed bid scores no bonus.

Held by: `domain/scoring.core.test.ts` › takes 10 points per trick of difference and no bonus when the bid is missed

## Bid adjustment

- At most one player of a round moves a bid, even when two ask at the same
  instant.

Held by: `games.controller.test.ts` › gives Harry the Giant to the first of two players asking for it at once

- The score reads the moved bid, never below zero.

Held by: `domain/scoring.core.test.ts` › scores against the bid after the adjustment, never below zero

- A stored value outside the allowed moves reads as no move.

Held by: `game-view.core.test.ts` › reads a stored adjustment, and anything else as none

## Rascal bet

- At most one player of a round bets.

Held by: `games.controller.test.ts` › records one Rascal of Roatan bet per round, and refuses a second

- The bet is added to a made bid and taken from a missed one.

Held by: `domain/scoring.core.test.ts` › adds the bet to a made bid and takes it from a missed one

- A stored value outside the allowed bets reads as no bet.

Held by: `game-view.core.test.ts` › reads a stored bet, and anything else as none

## Kraken

- The kraken is recorded only for a round the table has played.

Held by: `games.controller.test.ts` › records the kraken for a played round, and refuses it for a later one

- The kraken removes one expected trick from its round.

Held by: `games.controller.test.ts` › expects one trick fewer for the kraken and for a white whale discard

## White Whale discard

- A White Whale discard is recorded on its own, apart from the kraken.

Held by: `games.schema.test.ts` › takes the kraken and the white whale discard, each on its own

- A discard removes one expected trick, and a round with the kraken too
  expects two fewer.

Held by: `domain/round.core.test.ts` › expects one trick per card, minus each trick the kraken or the white whale discarded

## Phase

- A game never moves back across rounds and never skips one.

Held by: `game-write.core.test.ts` › refuses any other round than the one played and the next one

- A round cannot be scored while a bid is missing.

Held by: `games.controller.test.ts` › refuses to score a round while a bid was cleared

- The next round cannot open while the round played does not balance.

Held by: `games.controller.test.ts` › refuses the next round while the tricks do not balance, and lets the table go back

- The game cannot finish while a played round does not balance.

Held by: `games.controller.test.ts` › refuses to finish while a corrected earlier round no longer balances

- The table can always go back to the bids of the round it plays, to correct
  anything.

Held by: `game-write.core.test.ts` › lets the table go back to the bids of the round it plays, balanced or not

- A correction that unbalances a round and a move past it, sent at the same
  instant, cannot both succeed.

Held by: `games.controller.test.ts` › refuses to leave a round that a correction sent at the same instant unbalances

## Account game

- A signed-in player's list holds the games they created or opened, newest
  first, with their rank.

Held by: `api/src/accounts/accounts.controller.test.ts` › lists the games created or opened while signed in, newest first, with my rank

- A finished game in the list names its winning seat.

Held by: `api/src/accounts/accounts.controller.test.ts` › names the winning seat of a finished game in the list

- When seats tie for the best total, every one of them is named a winner.

Held by: `my-games.core.test.ts` › names every seat tied for the best total, in seat order

## Claim

- A seat is linked to an account only while it is free or already theirs. A
  seat another account holds is refused.

Held by: `api/src/accounts/accounts.controller.test.ts` › links a seat to the account, and refuses a seat another account holds

- Of two accounts claiming one seat at the same instant, only the first gets
  it.

Held by: `api/src/accounts/accounts.controller.test.ts` › gives a seat to the first of two accounts claiming it at the same instant

## View

- Every write pushes to every phone the same view it answers.

Held by: `games.controller.test.ts` › pushes the view a write answers to every connection of that game

- A phone keeps the view of the highest revision, so a late broadcast never
  undoes a newer view.

Held by: `site/src/lib/game-cache.core.test.ts` › keeps the cached view when the incoming one is of an earlier revision, even read later

- Of two views of one revision, a phone keeps the one read later.

Held by: `site/src/lib/game-cache.core.test.ts` › breaks a tie of revisions by the time each view was read

## Pending edit

- A phone shows its own unanswered edits over the newest server view, in the
  order they were tapped.

Held by: `site/src/lib/game-cache.core.test.ts` › shows each pending edit over the newest server view, in the order they were tapped

- A phone takes every newer broadcast, even while it has a write pending.

Held by: `site/src/lib/game-cache.core.test.ts` › writes each broadcast unless the cached view is newer, even while this phone has a write pending

- A refused edit disappears, so the screen shows what the server holds.

Held by: `site/src/lib/game-cache.core.test.ts` › drops a refused edit, so the screen goes back to what the server holds
