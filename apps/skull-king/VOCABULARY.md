# Vocabulary — skull-king

`skull-king` keeps the score of one game of Skull King, the trick taking
card game, live on every phone at the table. Anyone holding the four letter
code can enter or correct anything. An optional passkey account only lets a
player find their games again.
The score is never stored. Every screen derives it from what the table
entered.

This file names the things the application talks about. Use these words in
identifiers, file names, commit messages and specs. Every claim below is
taken from the schema, core rule or repository named beside it.

The rules each term holds, and the tests that hold them, sit beside the code
in the `INVARIANTS.md` its `Invariants:` line names. The repository's own
words are in [`docs/VOCABULARY.md`](../../docs/VOCABULARY.md).

## Game

One table playing the ten rounds of Skull King, from the moment somebody
creates it. It is the only aggregate here: players, rounds and entries all
belong to exactly one game and are meaningless without it. A rematch is a
new game with the same players.

Lives in: `api/src/games/`

Invariants: `api/src/games/INVARIANTS.md`

## Expansion

The Skull King expansion pack a table adds to its deck. A game is created with
or without it, `hasExpansion`, and a rematch copies the choice. It makes the
deck larger (`selectDeckSize`), seats one player per card at most
(`selectMaximumPlayers`), and adds four kinds of **bonus**. A game that stored
nothing reads as one without it. The switch on the home screen makes the
choice, and the phone remembers it on the tap for the next game it creates.

Lives in: `api/src/games/`, `domain/round.core.ts`, `domain/scoring.core.ts`,
`site/src/lib/roster.store.ts`

Invariants: `api/src/games/INVARIANTS.md`

## Player

One person seated at one game, at a fixed seat. A player is a name, a
mark and a pirate, nothing more. A player is not a phone: the same phone may enter the
score of every player at the table. A change to a player carries the fields its
author saw, `seen`, and the API refuses a field that became another one meanwhile.

Lives in: `api/src/games/`

Invariants: `api/src/games/INVARIANTS.md`

## Mark

How a player is shown on every screen: their pirate on a disc of their
colour, picked from `PLAYER_COLORS` in `domain/player-mark.core.ts`.
`PlayerMark` draws it. Inside a game the mark carries the player's first
name, through `NamedMark`. No colour may read as the green of a made bid or
the red of a missed one, which `site/src/styles/palette.test.ts` checks
against `tokens.css`. A player still stores an icon from `PLAYER_ICONS`,
which no screen shows any more.

Lives in: `domain/player-mark.core.ts`

## Pirate

The face a player builds in the "Mon pirate" sheet, `PirateAvatar`: one
choice per part (skin, hair, hair colour, beard, expression, hat, eyepatch,
scar, earring, mouthpiece, parrot), each from a const list in
`domain/pirate-avatar.core.ts`. `PiratePortrait` draws the face with the
DiceBear avataaars style and lays the app's own pirate layers over it. A
player with no stored pirate reads as `suggestAvatar(seat)`.

Lives in: `domain/pirate-avatar.core.ts`, `site/src/lib/pirate-portrait.core.ts`

Often confused with **mark**. The pirate is the face; the mark is that face
on the player's colour.

## Last pirate

The last pirate this phone built, kept in local storage. A name newly typed
on the home screen starts as that pirate, unless somebody at the table
already wears it.

Lives in: `site/src/lib/roster.core.ts`, `site/src/lib/roster.store.ts`

## Round

One deal of the game, numbered 1 to 10. Round N deals
`min(N, floor(deck / players))` cards, which `selectCardCount` in
`domain/round.core.ts` holds. The deck is `selectDeckSize`, larger with the
expansion.

Lives in: `api/src/games/`, `domain/round.core.ts`

Invariants: `api/src/games/INVARIANTS.md`

Often confused with **phase**. A round is a number; a phase is the step of
that round the table is on.

## Bid

The number of tricks one player announces in one round, from 0 to the cards
dealt. A missing bid means nobody entered it yet.

Lives in: `api/src/games/`

## Missed bid

A bid the table marked as not made, with the cross on the results screen.
The mark is stored on the entry as `isMissed` the moment it is tapped, before
anyone picks the tricks. An entry nobody marked reads as made, which is what
a table enters nothing for.

Lives in: `api/src/games/`, `domain/scoring.core.ts`

## Tricks

The tricks one player actually took in one round, entered only for a missed
bid. A missed bid with no tricks yet keeps its round open. On a made bid the
tricks are the final bid, and any stored value is ignored.

Lives in: `api/src/games/`, `domain/scoring.core.ts`

## Bonus

Points a player earns with a made bid for a capture or a loot alliance,
counted per kind. A tap adds one card up to the kind's maximum, and the `−`
under the card removes one (`site/src/lib/bonus-count.core.ts`). The kinds, their points and their maximum counts are
`listBonusKinds`, `BONUS_POINTS` and `selectMaximumBonusCount` in
`domain/scoring.core.ts`.

The expansion adds four kinds. `expansionEight` is an 8 of the expansion
captured and `expansionSeven` a 7, which costs points. `firstMateCaptured` is
First Mate Con taken by the Skull King or a Mermaid. `seaMonsterByDavyJones` is
the Kraken, the White Whale or the Spotted Stingray captured by Davy Jones.

Lives in: `domain/scoring.core.ts`

Invariants: `api/src/games/INVARIANTS.md`

## Count seen

The count of a bonus kind the phone showed when its player tapped,
`seenBonuses` in a bonus write. The API refuses the write with `bonus-changed`
when the stored count is another one, so no phone erases a card it never saw.

Lives in: `api/src/games/`

Invariants: `api/src/games/INVARIANTS.md`

Often confused with **revision**. The revision changes at every write to the
game; the count seen concerns one card of one player.

## Cell seen

What the phone showed of an entry when its player tapped, `seen` in the write of
a bid, an adjustment, a bet, a missed mark or tricks. The API refuses the write
when the stored cell is neither the one seen nor the one written. Two phones
writing the same value agree, so both land. Tricks set to the bid store no count,
so such a write also compares the bid and its adjustment, and a write of either
on a made bid also compares the missed mark. A count of bonuses has no such rule,
because two taps on one card are two cards.

Lives in: `api/src/games/`, `site/src/lib/game-edits.core.ts`

Invariants: `api/src/games/INVARIANTS.md`

## Bid adjustment

Harry the Giant's ability: after the last trick, one player per round moves
their bid by -1 or +1. The score reads the final bid, `selectFinalBid`,
never below 0.

Lives in: `api/src/games/`, `domain/scoring.core.ts`

Invariants: `api/src/games/INVARIANTS.md`

## Rascal bet

Rascal of Roatan's ability: one player per round bets 0, 10 or 20 points on
their bid, won when the final bid is made and lost otherwise.

Lives in: `api/src/games/`, `domain/scoring.core.ts`

Invariants: `api/src/games/INVARIANTS.md`

## Kraken

The card that destroys a trick. When it was played in a round, the table
expects one trick fewer, which `selectExpectedTricks` holds.

Lives in: `api/src/games/`, `domain/round.core.ts`

## White Whale discard

When the White Whale is played, special cards lose their power, and a trick
made only of special cards is discarded. The table then expects one trick
fewer, like the Kraken. Recorded per round.

Lives in: `api/src/games/`, `domain/round.core.ts`

## Phase

The step the game is on: `bidding`, `scoring` or `finished`, from
`ROUND_PHASES` in `domain/round.core.ts`. It decides which screen shows. A
phase moves forward one round at a time, only when every bid is placed and
every played round balances.

Lives in: `api/src/games/`

Invariants: `api/src/games/INVARIANTS.md`

## Join code

The four letters that name a game, never I or O. It is the only key:
whoever holds it reads and writes the game.

Lives in: `api/src/games/`, `domain/join-code.core.ts`

Invariants: `api/src/games/INVARIANTS.md`

## Account

A player who chose to sign in with a passkey, so they can find their games
again. An account is a name and a mark. It never gates a write: a guest at
the table can still enter and correct anything. Its Better Auth user in
`auth_user` carries the same id.

Lives in: `api/src/accounts/`

Invariants: `api/src/accounts/INVARIANTS.md`

Often confused with **player**. A player is a seat in one game; an account
may hold one seat in many games, through a claim.

## Passkey

The credential a phone keeps for an account. It is discoverable, so signing
in asks for no name. Better Auth keeps it in `auth_passkey`.

Lives in: `api/src/accounts/`

Invariants: `api/src/accounts/INVARIANTS.md`

## Session

The row Better Auth keeps in `auth_session`, named by the signed cookie that
tells the API which account is at this phone. Every route reads it, and a
missing, bad or ended one reads as a guest.

Lives in: `api/src/accounts/`

Invariants: `api/src/accounts/INVARIANTS.md`

Often confused with **connection**. A session names an account; a
connection names a game and nobody in it.

## Claim

Saying "this seat is me": linking one player of one game to the signed-in
account, so the account's rank shows in its list of games. A signed-in
player who creates a game claims their seat in the same request, by marking
it `isMe`.

Lives in: `api/src/games/`

Invariants: `api/src/games/INVARIANTS.md`

## Account game

One game an account created or opened while signed in. It is what the
account's list of games shows, newest opened first.

Lives in: `api/src/games/`

Invariants: `api/src/games/INVARIANTS.md`

Often confused with **claim**. An account game records a visit; a claim
records which seat is the account's.

## View

The whole game as one phone shows it, `GameView`: players, every played
round with its entries, the phase, the revision and the time the server
read it. Every write answers it, and every connection receives it or a
**change notice**.

Lives in: `api/src/games/`

## Revision

A counter on the game that every write bumps first, inside the write's own
transaction, so two writes to one game happen one after the other. The view
carries it, and the higher revision is the newer view.

Lives in: `api/src/games/`

Invariants: `api/src/games/INVARIANTS.md`

Often confused with **readAt**. The revision counts committed writes; `readAt`
is only when a request was served, and a request that started first can
commit last.

## Pending edit

A tap this phone sent and has not heard back about. The site keeps it beside
the server's view and lays it over that view to draw the screen, until the
write answers or fails.

Lives in: `site/src/lib/game-cache.core.ts`

## Write refusal

The last write to a round or a player the API refused this phone, kept until its
next tap whatever screen it is on. It names the player and what was typed
(`describeRefusedWrite`), even behind a later tap that was accepted.

Lives in: `site/src/lib/queries/game.queries.ts`, `site/src/lib/refused-write.core.ts`

Often confused with **pending edit**. A pending edit has no answer yet; a
refusal is the answer.

## Connection

One open WebSocket from one phone watching one game. It carries no command,
only the game view pushed after each write, or a **change notice**.

Lives in: `api/src/realtime/`

Invariants: `api/src/realtime/INVARIANTS.md`

Often confused with **player**. A phone is not a player, so a connection
names a game and nobody in it.

## Change notice

The short message a connection receives instead of a view too large for one
socket frame, `GameChangedNotice`. It names the game and its new revision, and
the phone reads the game again when it holds an older one.

Lives in: `api/src/realtime/broadcast-message.core.ts`, `site/src/lib/game-socket.hook.ts`

Invariants: `api/src/realtime/INVARIANTS.md`
