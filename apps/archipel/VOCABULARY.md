# Vocabulary — archipel

`archipel` is an original island-settling and trading board game, played
by friends on their phones. It is free and has no ads. A game is classic
(turn by turn) or rush (real time), with optional sea and city expansions,
and bots can fill any seat.

This file names the things the application talks about. Use these words in
identifiers, file names, commit messages and specs. The French name is
what a French player reads on the screen. The English word is the one code
uses. The names were decided in
[the spec](../../docs/features/archipel/core-game/spec/spec.md), which
takes the genre's usual words and invents none.

The rules each term holds, and the tests that hold them, sit beside the
code in the `INVARIANTS.md` its `Invariants:` line names. The repository's
own words are in [`docs/VOCABULARY.md`](../../docs/VOCABULARY.md).

## Game

One table playing Archipel, from the lobby to the end screen. Its invite
code is its identifier. A game is a public map seed plus the log of every
record, with a snapshot of the state at its current revision. A rematch is
a new game with its own code.

Lives in: `api/src/games/`

Invariants: `api/src/games/INVARIANTS.md`

- Code: `gameTable`, `GameState`, `GameSettings`, `GameStatus`

## Seat

One place at a game's table, numbered from 0. A human claims it with a
nickname and keeps a seat token, or the host gives it to a bot with a level
and a style. A seat is not a phone and not an account: the account behind a
human seat is optional.

Lives in: `api/src/games/`, `domain/game-state.types.ts`

Invariants: `api/src/games/INVARIANTS.md`

- Code: `seatTable`, `SeatState`, `SeatIndex`, `SeatController`

Often confused with **player**, the person or account behind a human seat.

## Action

One move a seat asks for, such as placing a road or answering an offer. It
names what is done and never who does it, because the server reads the seat
from the seat token.

Lives in: `domain/action.types.ts`

Invariants: `domain/INVARIANTS.md`

- Code: `Action`, `ActionType`

Often confused with a **server event**, which only the server writes, such
as the start of the game or a takeover.

## Record

One entry of a game's log: an action or a server event, who made it, the
outcome the server drew for it, and the revision it took.

Lives in: `api/src/games/`, `domain/action.types.ts`

Invariants: `api/src/games/INVARIANTS.md`

- Code: `gameActionTable`, `ActionRecord`, `Actor`

## Outcome

What chance decided for one record: the dice, the event die, the card
drawn, the card stolen, the tile revealed or the seat that starts. The
server draws it when it applies the record, so nobody can compute it ahead.

Lives in: `domain/action.types.ts`

- Code: `RandomOutcome`

## Revision

The number of records a game holds. Every record takes the next revision,
and a seat sends the revision it last saw with each action.

Lives in: `api/src/games/`

## Snapshot

The game state at the current revision, stored on the game so a read does
not replay the whole log.

Lives in: `api/src/games/`

## Refusal

The reason the server gives when it does not apply an action, drawn from a
closed list the screen translates.

Lives in: `domain/action.types.ts`

- Code: `Refusal`, `REFUSALS`

## Phase

Where a game stands: lobby, setup, roll, main, build window, awaiting
decisions, rush live, rush paused or finished.

Lives in: `domain/game-state.types.ts`

## Decision

A choice the game waits for from one seat before it goes on, such as a
discard after a 7, where the blocker goes, whom to steal from or which
resource a gold field gives.

Lives in: `domain/game-state.types.ts`

- Code: `PendingDecision`

## View

What one reader may see of a game: a seat sees its own hand and counts of
the others, a spectator sees counts only, and a bot sees what its seat sees.

Lives in: `domain/views/`

Invariants: `domain/views/INVARIANTS.md`

- Code: `SeatView`, `Viewer`, `SeatPublicState`, `OwnHand`

## Replay

A finished game shown again move by move, rebuilt from its settings and its
records.

Lives in: `domain/views/`

- Code: `ReplayLog`

## Live message

What the socket pushes to a connected phone: a view, who is connected and
absent, or a quick reaction.

Lives in: `domain/views/`

- Code: `LiveMessage`

## Reaction

A quick reaction a seat or a spectator sends to the table, pushed and never
stored. It is the only way players talk.

Lives in: `domain/views/`

- Code: `Reaction`, `REACTIONS`

## Deadline

A moment at which work falls due without a tap: the rush roll, a bot's move,
a takeover, the end of a build window, a turn timer, an offer that expires.
A connected phone wakes the server when one passes.

Lives in: `domain/game-state.types.ts`

## Absence

A human seat whose phone has no open socket, kept with the moment it left.
After the grace delay a bot takes the seat over.

Lives in: `api/src/realtime/`

- Code: `seatAbsenceTable`

## Takeover

A bot playing a human seat, because the human is absent or let a turn timer
run out. The human takes the seat back with one tap.

Lives in: `domain/game-state.types.ts`

## Group

A friend group, its own record, with its members, its leaderboard and its
past and live games.

Lives in: `api/src/groups/`

Invariants: `api/src/groups/INVARIANTS.md`

- Code: `friendGroupTable`, `friendGroupMemberTable`

## Settlement

A player's first building on a corner of the board, called a Colonie in
French. It is worth one point and collects from the tiles around its
corner.

Lives in: `domain/game-state.types.ts`, `site/src/i18n/`

Often confused with **city**. A city replaces a settlement on the same
corner.

## City

A settlement upgraded in place, called a Ville in French. It is worth two
points and collects twice from the tiles around its corner.

Lives in: `domain/game-state.types.ts`, `site/src/i18n/`

## Road

A piece on an edge of the board, called a Route in French. Roads link a
player's buildings, and the longest unbroken chain earns an award.

Lives in: `domain/game-state.types.ts`, `site/src/i18n/`

## Development card

A card a player buys from the deck, called a Carte de développement in
French. It is hidden from the other players until it is played.

Lives in: `domain/game-state.types.ts`, `site/src/i18n/`

Often confused with a progress card of the city expansion, which replaces
the development cards in a game that turns that expansion on.

## Blocker

The piece that stops a tile from producing, called le Voleur in French and
the robber on the English screen. A roll of 7 moves it, and whoever moves it
steals one card from a player beside it. Code calls it the blocker.

Lives in: `domain/game-state.types.ts`, `site/src/i18n/`

Often confused with the **pirate**, the blocker of the sea expansion.

## Knight

The defender, called Chevalier in French. In the base game it is the
development card that moves the blocker, and the player who has played
the most holds the largest army award. The defenders of the city
expansion take the same French name.

Lives in: `domain/game-state.types.ts`, `site/src/i18n/`

## Hand card

A card in a seat's hand: one of the five resources, or one of the three
commodities of the city expansion.

Lives in: `domain/board/board.types.ts`

- Code: `HandCard`, `HandCardCounts`, `Resource`, `Commodity`

## Bank

The cards no seat holds, which a seat trades with at four for one, or at a
port's better rate.

Lives in: `domain/game-state.types.ts`

## Offer

A trade one seat proposes to others. Each recipient accepts, refuses or
counters, and the proposer picks whom to trade with. In rush an offer
expires at the next roll.

Lives in: `domain/game-state.types.ts`

- Code: `TradeOffer`, `TradeAnswer`, `OfferId`

## Tile

One hexagon of the board, with its terrain and its number token. A tile of
the sea expansion can stay hidden until a seat builds beside it.

Lives in: `domain/board/`

- Code: `Tile`, `TileFace`, `Terrain`, `NumberToken`

## Vertex

A corner of the board, where a settlement or a city stands.

Lives in: `domain/board/`

## Edge

A side of a tile between two vertices, where a road or a ship lies.

Lives in: `domain/board/`

## Port

A harbour on the coast serving two vertices, which lets their owner trade
with the bank at three for one, or two for one in its resource.

Lives in: `domain/board/`

## Supply

The pieces a seat has not built yet: settlements, cities, roads and ships.

Lives in: `domain/game-state.types.ts`

## Rush

The real-time mode. Every seat acts at once, the dice roll on a clock or as
soon as every active seat has voted done, and the game pauses only on a 7.

Lives in: `domain/rush/`

- Code: `RushState`, `vote-done`

## Build window

The short time between two turns of a 5 or 6 seat classic game in which
each other seat may build.

Lives in: `domain/game-state.types.ts`

## Ship

A piece of the sea expansion lying on a sea edge. Ships link like roads and
an open one can move once per turn.

Lives in: `domain/sea/`

## Pirate

The blocker of the sea expansion. It sits on a sea tile, stops ships beside
it, and its mover steals from a ship's owner.

Lives in: `domain/sea/`

## Gold field

A tile of the sea expansion that gives the resource of its owner's choice.

Lives in: `domain/board/`

## Island bonus

The extra point a seat earns for its first settlement on an island away
from the starting one.

Lives in: `domain/sea/`

## Improvement

A level a seat buys on one of the three tracks of the city expansion,
science, trade or politics, paid in that track's commodity.

Lives in: `domain/cities/`

- Code: `ImprovementTrack`

## Metropolis

The city of the first seat to reach the fourth level of a track, worth two
more points.

Lives in: `domain/cities/`

## City wall

A wall around a city, which lets its owner keep more cards on a 7.

Lives in: `domain/cities/`

## Defender

A knight of the city expansion standing on a vertex, at one of three levels,
active or not. Active defenders hold off the barbarians and chase the
blocker.

Lives in: `domain/cities/`

- Code: `Defender`, `DefenderLevel`

Often confused with **knight**, the development card of the base game.
French players read Chevalier for both.

## Barbarians

The ship of the city expansion that moves on each barbarian face of the
event die and attacks when it lands. Too few active defenders cost a city.

Lives in: `domain/cities/`

## Event die

The third die of the city expansion, showing the barbarians or one of the
three tracks.

Lives in: `domain/cities/`

## Progress card

A card of the city expansion drawn from the deck of one track when the event
die shows it. It replaces the development cards. Code names each card by
what it does.

Lives in: `domain/cities/`

- Code: `ProgressCardKind`, `ProgressCardPlay`

## Merchant

The piece a progress card places on a tile, giving its owner a point and a
better rate for that tile's resource.

Lives in: `domain/cities/`

## Words we do not use

Hameau, Bourg, Chemin, Almanach, La Brume, Vigie, Haute Mer and Remparts et
Vigies were working names, dropped by the operator on 2026-12-19.
