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

- Code: `gameTable`, `GameState`, `GameSettings`, `GameStatus`, `rematchCode`, `startRematch`

## Seat

One place at a game's table, numbered from 0. A human claims it with a
nickname and keeps a seat token, or the host gives it to a bot with a level
and a style. Each phone of the player opens the same seat with a token of its
own. A seat is not a phone and not an account: the account behind a
human seat is optional.

Lives in: `api/src/games/`, `domain/game-state.types.ts`

Invariants: `api/src/games/INVARIANTS.md`

- Code: `seatTable`, `seatTokenTable`, `openOwnSeat`, `SeatState`, `SeatIndex`, `SeatController`

Often confused with **player**, the person or account behind a human seat.

## Seat departure

A human leaving a lobby with « Quitter le salon » while another human stays. The
seat is free again for the next guest, and the departure keeps who held it, from
their claim to the date they left. A lobby whose last human leaves is closed with a
date instead, and keeps its seats and records.

Lives in: `api/src/games/`

Invariants: `api/src/games/INVARIANTS.md`

- Code: `seatDepartureTable`, `releaseSeat`, `leftAt`, `closeLobby`, `closedAt`

Often confused with an **absence**, a seat of a running game whose connection dropped.

## Player

The person behind human seats, kept across games. Code stores a player as
one `auth_user` row. A player is a guest until they keep the identity with
Google, a passkey, or an e-mail and a password. The profile holds a nickname
and a favourite colour.

Lives in: `api/src/accounts/`, `site/src/components/organisms/account/`

Invariants: `api/src/accounts/INVARIANTS.md`

- Code: `authUserTable`, `PlayerView`, `SignInMethod`, `seat.player_id`

Often confused with **seat**, one place at one game's table.

## Guest

A player who has not kept the identity yet, called Invité in French. The API
creates one when a stranger takes a seat or asks for a passkey. It lives on
one phone through its session cookie, and its address is a placeholder no
screen shows.

Lives in: `api/src/accounts/`

Invariants: `api/src/accounts/INVARIANTS.md`

- Code: `isAnonymous`, `isGuest`, `GUEST_EMAIL_DOMAIN`

Often confused with a **stranger**, a browser with no session at all.

## Attempt budget

How many times one client address may sign in, sign up or ask for a password
reset in a short window. Past it, the API refuses with too many attempts. Code
keeps one counter row per route and per hashed address.

Lives in: `api/src/accounts/`

Invariants: `api/src/accounts/INVARIANTS.md`

- Code: `AttemptBudget`, `accountAttemptTable`, `too-many-attempts`

Often confused with the **takeover** grace, which times an absent seat.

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

Lives in: `domain/action.types.ts`, `domain/rules/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `RandomOutcome`, `requireOutcome`, `reduceAll`, `drawOutcome`

## Revision

The number of records a game holds. Every record takes the next revision,
and a seat sends the revision it last saw with each action.

Lives in: `api/src/games/`

## Snapshot

The game state at the current revision, written on the game with each
record so a reader can take the state without the log. The API itself
rebuilds the state from the log on each request.

Lives in: `api/src/games/`

## Refusal

The reason the server gives when it does not apply an action, drawn from a
closed list the screen translates.

Lives in: `domain/action.types.ts`, `domain/rules/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `Refusal`, `REFUSALS`, `reduceRecord`, `listLegalActions`, `RefusedSpot`

## Phase

Where a game stands: lobby, setup, roll, main, build window, awaiting
decisions, rush live, rush paused or finished.

Lives in: `domain/game-state.types.ts`

## Decision

A choice the game waits for from one seat before it goes on, such as a
discard after a 7, where the blocker goes, whom to steal from or which
resource a gold field gives. In a rush only the seat that owes it waits,
except after a 7.

Lives in: `domain/game-state.types.ts`, `domain/combinations/`

Invariants: `domain/combinations/INVARIANTS.md`

- Code: `PendingDecision`, `fitOwedDecisions`, `countOwedCards`

## View

What one reader may see of a game: a seat sees its own hand and counts of
the others, a spectator sees counts only, and a bot sees what its seat sees.

Lives in: `domain/views/`

Invariants: `domain/views/INVARIANTS.md`

- Code: `SeatView`, `Viewer`, `SeatPublicState`, `OwnHand`, `buildSeatView`, `buildRecordView`, `buildLogView`

## Replay

A finished game shown again move by move, rebuilt from its settings and its
records.

Lives in: `domain/views/`, `site/src/lib/replay/`

Invariants: `domain/views/INVARIANTS.md`

- Code: `ReplayLog`, `ReplayView`, `foldReplay`, `buildReplayView`, `buildReplayTimeline`

## Live message

What the socket pushes to a connected phone: a view, the table of who sits
where, who is connected and absent, or a quick reaction.

Lives in: `domain/views/`, `api/src/realtime/`

Invariants: `api/src/realtime/INVARIANTS.md`

- Code: `LiveMessage`, `TableSeat`, `broadcastGame`

## Table entry

The one frame a phone sends on its socket, once open, to be registered as
connected. It carries the game code and the seat token, or no token for a
spectator, and the sea mode of the phone, which goes to the logs alone. A
connection that has not entered is not at the table.

Lives in: `domain/`, `api/src/realtime/`

Invariants: `api/src/realtime/INVARIANTS.md`

- Code: `TableEntry`, `buildTableEntryFrame`, `parseTableEntryFrame`, `didEnterConnection`

## Reaction

A quick reaction a seat or a spectator sends to the table, pushed and never
stored. It is the only way players talk.

Lives in: `domain/views/`, `api/src/play/`

Invariants: `api/src/play/INVARIANTS.md`

- Code: `Reaction`, `REACTIONS`, `sendReaction`, `admitReaction`, `HeardReaction`

## Deadline

A moment at which work falls due without a tap: the rush roll, a bot's move,
a takeover, the end of a build window, a turn timer, an offer that expires.
A connected phone wakes the server when one passes.

Lives in: `domain/game-state.types.ts`, `api/src/play/`

Invariants: `api/src/play/INVARIANTS.md`

- Code: `Deadline`, `selectDueWork`, `listScheduledDeadlines`, `selectBotMoment`, `didPlayersSeeTheLastMove`, `BOT_REST_MILLISECONDS`

## Absence

A human seat whose phone has no open socket, kept with the moment it left.
After the grace delay a bot takes the seat over.

Lives in: `api/src/realtime/`

Invariants: `api/src/realtime/INVARIANTS.md`

- Code: `seatAbsenceTable`

## Takeover

A bot playing a human seat, because the human is absent or let a turn timer
run out. The human takes the seat back with one tap, on a panel that sums up
what the bot did since.

Lives in: `domain/game-state.types.ts`, `domain/rules/`, `domain/views/`, `api/src/play/`

Invariants: `api/src/play/INVARIANTS.md`

- Code: `SeatController`, `TAKEOVER_GRACE_MILLISECONDS`, `listTakeoverDeadlines`, `TAKEOVER_BOT_PROFILE`, `selectResumption`, `AbsenceSummary`, `buildAbsenceSummary`

## Group

A friend group, its own record, with its members, its leaderboard and its
past and live games.

Lives in: `api/src/groups/`

Invariants: `api/src/groups/INVARIANTS.md`

- Code: `friendGroupTable`, `friendGroupMemberTable`, `GroupSummary`, `startGroupGame`, `joinGroupOfGame`

## Leaderboard

A group's ranking of its members, computed on each read from the group's
finished games: games played, wins, win rate and average points.

Lives in: `api/src/groups/`

Invariants: `api/src/groups/INVARIANTS.md`

- Code: `LeaderboardRow`, `rankLeaderboard`, `readLeaderboard`

## History

The games a player sat in, newest first, paged with a cursor.

Lives in: `api/src/history/`, `site/src/lib/history/`

Invariants: `api/src/history/INVARIANTS.md`

- Code: `HistoryEntry`, `HistoryPage`, `HistoryCursor`, `readHistory`

## Statistics

What a finished game's log says once folded by the reducer: the dice
against their expected share, the resources each seat received, the cards
lost and traded, the award holders and the points over time.

Lives in: `api/src/history/`

Invariants: `api/src/history/INVARIANTS.md`

- Code: `GameStatistics`, `computeGameStatistics`, `readStatistics`

## Settlement

A player's first building on a corner of the board, called a Colonie in
French. It is worth one point and collects from the tiles around its
corner.

Lives in: `domain/game-state.types.ts`, `domain/rules/`, `site/src/i18n/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `prepareSettlement`, `prepareSetupSettlement`, `refuseSettlementSpot`

Often confused with **city**. A city replaces a settlement on the same
corner.

## City

A settlement upgraded in place, called a Ville in French. It is worth two
points and collects twice from the tiles around its corner.

Lives in: `domain/game-state.types.ts`, `domain/rules/`, `site/src/i18n/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `prepareCity`

## Road

A piece on an edge of the board, called a Route in French. Roads link a
player's buildings, and the longest unbroken chain earns an award.

Lives in: `domain/game-state.types.ts`, `domain/rules/`, `site/src/i18n/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `prepareRoad`, `prepareSetupRoad`, `refuseRoadSpot`, `freeRoads`

## Development card

A card a player buys from the deck, called a Carte de développement in
French. It is hidden from the other players until it is played.

Lives in: `domain/game-state.types.ts`, `domain/rules/`, `site/src/i18n/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `prepareBuyDevelopmentCard`, `preparePlayDevelopmentCard`, `DEVELOPMENT_DECKS`

Often confused with a progress card of the city expansion, which replaces
the development cards in a game that turns that expansion on.

## Blocker

The piece that stops a tile from producing, called le Voleur in French and
the robber on the English screen. A roll of 7 moves it, and whoever moves it
steals one card from a player beside it. Code calls it the blocker.

Lives in: `domain/game-state.types.ts`, `domain/rules/`, `site/src/i18n/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `prepareMoveBlocker`, `prepareDiscard`, `prepareSteal`, `friendlyBlocker`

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

Lives in: `domain/game-state.types.ts`, `domain/rules/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `computeTradeRates`, `prepareBankTrade`, `produceResources`

## Harvest

The cards a roll gives each seat from the tiles of its total, bank shortages
applied. The log button shows it after the dice, the roller's first.

Lives in: `domain/rules/`, `site/src/lib/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `listHarvest`, `SeatHarvest`, `RollHarvest`, `measureRollHarvest`, `produceResources`

## Offer

A trade one seat proposes to others. Each recipient accepts, refuses or
counters, and the proposer picks whom to trade with. In rush an offer
expires at the next roll. In classic a bot's offer to a player expires after
`BOT_OFFER_SECONDS`.

Lives in: `domain/game-state.types.ts`, `domain/rules/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `TradeOffer`, `TradeAnswer`, `OfferId`, `prepareOffer`, `prepareConfirm`

## Declined terms

The cards a player refused to give for the cards they refused to receive, kept
with the turn. Bots read them to stop asking the same player the same thing.

Lives in: `domain/game-state.types.ts`, `domain/rules/`, `api/src/bots/`

- Code: `DeclinedTerms`, `isSameExchange`, `DECLINED_TERMS_MEMORY_ROUNDS`

## Forced steal

A steal with one possible victim. The server makes it for the seat, because
nothing is left to choose.

Lives in: `api/src/play/`

Invariants: `api/src/play/INVARIANTS.md`

- Code: `ForcedSteal`, `findForcedSteal`, `chooseForcedSteal`

## Map

The board a game is played on, laid once from the game's settings. Two to
four seats play the base map and five or six the large map. The standard map
is the same in every game, a generated map is laid from the game's public map
seed, and the sea expansion adds open sea, small islands and hidden tiles
around the island.

Lives in: `domain/board/`

Invariants: `domain/board/INVARIANTS.md`

- Code: `Board`, `generateBoard`, `MapSize`, `MapRecipe`, `MapLayout`, `mapSeed`

Often confused with the **board** a screen draws, which is the same map seen
by one reader.

## Tile

One hexagon of the board, with its terrain and its number token. A tile of
the sea expansion can stay hidden until a seat builds beside it.

Lives in: `domain/board/`

Invariants: `domain/board/INVARIANTS.md`

- Code: `Tile`, `TileFace`, `Terrain`, `HexCoordinate`

## Number token

The dice total printed on a producing tile. The tile produces when the dice
show it. The 6 and the 8, rolled most often, are the red tokens.

Lives in: `domain/board/`

Invariants: `domain/board/INVARIANTS.md`

- Code: `NumberToken`, `NUMBER_TOKENS`, `isRedNumberToken`

## Vertex

A corner of the board, where a settlement or a city stands.

Lives in: `domain/board/`

Invariants: `domain/board/INVARIANTS.md`

- Code: `Vertex`, `VertexId`

## Edge

A side of a tile between two vertices, where a road or a ship lies.

Lives in: `domain/board/`

Invariants: `domain/board/INVARIANTS.md`

- Code: `Edge`, `EdgeId`

## Coast

Where land meets the sea or the edge of the board. Ports stand on the coast,
and ships of the sea expansion sail from it.

Lives in: `domain/board/`

Invariants: `domain/board/INVARIANTS.md`

- Code: `isCoastalVertex`, `isCoastalEdge`

## Port

A harbour on the coast serving two vertices, which lets their owner trade
with the bank at three for one, or two for one in its resource.

Lives in: `domain/board/`

Invariants: `domain/board/INVARIANTS.md`

- Code: `Port`, `PortTrade`

## Harvest score

How much a corner is worth as a starting spot: for each tile around it, the
number of the 36 dice rolls that make that tile produce. The bots weigh corners
by it. No screen shows it.

Lives in: `domain/board/`

Invariants: `domain/board/INVARIANTS.md`

- Code: `scoreHarvest`, `countPips`

## Setup

The opening of a game, before the first roll. In snake order from the seat
the server drew, each seat places a settlement and a road beside it, twice,
and the second settlement brings its first cards.

Lives in: `domain/rules/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `SetupState`, `listSnakeOrder`, `selectSetupSeat`

## Award

One of the two titles worth two points each: the longest road, for the
longest unbroken chain of five roads or more, and the largest army, for three
knights played or more.

Lives in: `domain/rules/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `AwardState`, `settleLongestRoad`, `settleLargestArmy`, `measureLongestRoad`

## Victory point

What a seat counts toward the game's target: one per settlement, two per
city, two per award and one per victory point card, which stays hidden.

Lives in: `domain/rules/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `countVictoryPoints`, `countPublicVictoryPoints`, `settleVictory`, `pointTarget`

## Supply

The pieces a seat has not built yet: settlements, cities, roads and ships.

Lives in: `domain/game-state.types.ts`

## Rush

The real-time mode. Every seat acts at once, the dice roll on a clock or as
soon as every active seat has voted done, and only a 7 pauses the clock. A
seat that owes any other decision answers it before its next action, while the
others play on.

Lives in: `domain/rush/`

Invariants: `domain/rush/INVARIANTS.md`

- Code: `RushState`, `RushClock`, `vote-done`, `rush-rolled`, `prepareRushSeatAction`

## Combination

A mode played with one or both expansions, or the two expansions played
together, such as a rush with the sea expansion. Where the rules of two
folders meet, the combination settles them.

Lives in: `domain/combinations/`

Invariants: `domain/combinations/INVARIANTS.md`

- Code: `prepareRushRoll`, `listBlockersBeside`

## Build window

The short time between two turns of a 5 or 6 seat classic game in which
each other seat may build.

Lives in: `domain/game-state.types.ts`, `domain/rules/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `BuildWindowState`, `preparePassBuildWindow`, `closeBuildWindow`

## Ship

A piece of the sea expansion lying on a sea edge. Ships link like roads and
an open one can move once per turn.

Lives in: `domain/sea/`

Invariants: `domain/sea/INVARIANTS.md`

- Code: `Ship`, `prepareShip`, `prepareMoveShip`, `isShipOpen`, `SHIP_COST`

## Pirate

The blocker of the sea expansion. It sits on a sea tile, stops ships beside
it, and its mover steals from a ship's owner.

Lives in: `domain/sea/`

Invariants: `domain/sea/INVARIANTS.md`

- Code: `preparePirateMove`, `listPirateVictims`

## Gold field

A tile of the sea expansion that gives the resource of its owner's choice.

Lives in: `domain/sea/`

Invariants: `domain/sea/INVARIANTS.md`

- Code: `startGoldChoices`, `prepareChooseGold`, `countGoldToChoose`

## Hidden tile

A tile of the sea expansion laid face down. Its face comes out of the hidden
pool, drawn by the server when a seat's network first reaches it.

Lives in: `domain/sea/`

Invariants: `domain/sea/INVARIANTS.md`

- Code: `HiddenTilePool`, `HIDDEN_TILE_POOLS`, `listTilesToReveal`, `revealTiles`

## Island bonus

The extra point a seat earns for its first settlement on an island away
from the starting one.

Lives in: `domain/sea/`

Invariants: `domain/sea/INVARIANTS.md`

- Code: `IslandBonus`, `awardIslandBonus`, `findIslandOfVertex`, `ISLAND_BONUS_POINTS`

## Improvement

A level a seat buys on one of the three tracks of the city expansion,
science, trade or politics, paid in that track's commodity.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

- Code: `ImprovementTrack`

## Metropolis

The city of the first seat to reach the fourth level of a track, worth two
more points.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

## City wall

A wall around a city, which lets its owner keep more cards on a 7.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

## Defender

A knight of the city expansion standing on a vertex, at one of three levels,
active or not. Active defenders hold off the barbarians and chase the
blocker. Any defender stops and cuts the routes of the other seats at its
vertex.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

- Code: `Defender`, `DefenderLevel`

Often confused with **knight**, the development card of the base game.
French players read Chevalier for both.

## Barbarians

The ship of the city expansion that moves on each barbarian face of the
event die and attacks when it lands. Too few active defenders cost a city.
Their strength is the number of cities on the board. A seat's strength is
the sum of its active defenders' levels.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

## Event die

The third die of the city expansion, showing the barbarians or one of the
three tracks.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

## Progress card

A card of the city expansion drawn from the deck of one track when the event
die shows it. It replaces the development cards. Code names each card by
what it does.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

- Code: `ProgressCardKind`, `ProgressCardPlay`, `ProgressEffect`, `describeEffect`

## Card help

What a sheet says of a development card or a progress card the player taps:
its name, one sentence on what it does, and the card refusal when it cannot be
played now. The card refusal is worked out on the phone from the seat view, so
it can be finer than the server's **refusal** and never contradicts it.

Lives in: `site/src/lib/`, `site/src/components/atoms/`, `site/src/i18n/`

- Code: `CardHelp`, `CardRefusal`, `explainDevelopmentRefusal`, `explainProgressRefusal`

## Merchant

The piece a progress card places on a tile, giving its owner a point and a
better rate for that tile's resource.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

- Code: `Merchant`, `isMerchantSpot`, `MERCHANT_POINTS`

## Chosen dice

The dice a progress card fixes for the next roll. The roll uses them once
and the server draws no dice for it.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

- Code: `chosenDice`, `readRolledDice`

## Discard cause

Why a seat discards half its hand: a seven, after which the blocker moves,
or a sabotage, after which the turn resumes.

Lives in: `domain/rules/`

Invariants: `domain/rules/INVARIANTS.md`

- Code: `DiscardCause`, `DISCARD_CAUSES`

## Progress reward

The progress card each seat tied for the strongest defense draws from the
deck it chooses, in place of the defender point.

Lives in: `domain/cities/`

Invariants: `domain/cities/INVARIANTS.md`

- Code: `prepareChooseProgressReward`

## Peek

The other seat's hand or progress cards a seat sees while it picks cards
from them for a progress card. Only that seat's view carries it.

Lives in: `domain/views/`

Invariants: `domain/views/INVARIANTS.md`

- Code: `Peek`, `projectOwnHand`

## Bot

A program that plays a seat, at one of four levels and in one of three styles.
It decides from its own seat view only, and every move it returns is one the
rules allow. Débutant plays at random. Amateur plays the move of best greedy
value, misses it from time to time and is an easy trading partner. Confirmé never
misses it and adds a weighted opening, a build plan, timed development cards
and the points a move takes, and Expert adds a planned opening, the worth of
commodities and a bounded search over its own turn for a line that wins.

Lives in: `api/src/bots/`

Invariants: `api/src/bots/INVARIANTS.md`

- Code: `decideBotAction`, `BotPolicy`, `chooseBeginnerMove`, `chooseGreedyMove`, `chooseCasualMove`, `answerCasually`, `chooseSolidMove`, `chooseExpertMove`, `BEGINNER_WEIGHTS`, `STYLE_WEIGHTS`

Often confused with a **takeover**, which is a bot playing a human seat for a while.

## Greedy value

How good a position looks to a bot: ten per victory point, plus its
production, its reach, its cards and how close it is to its next build, minus
the average production of its opponents. A bot above Débutant plays the move that
raises it most, except when an Amateur misses it.

Lives in: `api/src/bots/`

Invariants: `api/src/bots/INVARIANTS.md`

- Code: `scoreGreedyValue`, `scoreSpot`, `BotPosition`, `readPosition`, `projectAction`, `projectSolidAction`, `projectExpertAction`

## Board target

A place on the board where the seat may act now: a corner, an edge or a
tile that one or more legal actions name. The board draws it and reports
the action a tap on it chooses. It never decides a rule itself.

Lives in: `site/src/lib/board/`

- Code: `BoardTarget`, `listBoardTargets`, `decideTap`

## Figure

A road, settlement, city, city wall, ship or defender as the board draws it: an
image of a carved wooden toy whose roof, plank, sail or body carries the paint
of its seat. The blocker and the pirate are figures too, in dark wood that belongs
to no seat. A sprite names one drawing of a figure, such as a road in one of its
three directions. The merchant is a mark, not a figure.

Lives in: `site/src/lib/board/`, `site/src/components/organisms/`

- Code: `FigureSprite`, `BlockerSprite`, `PlacedFigure`, `cutFigureBody`, `placeFigures`

## Board mark

What the board draws on a board target. The sun treatment inlays a tile in
yellow, sets a yellow round on an empty corner and a yellow disc under a figure.
The lamp treatment dims the board and keeps lit the edges and the tiles a
blocker may go to. The chosen spot is the one an open choice, a move in progress
or an action awaited names.

Lives in: `site/src/components/organisms/`

- Code: `BoardMarks`, `TileTreatment`, `placeMarks`, `selectChosenSpot`, `selectAwaitedAction`

## Planned build

A road, settlement or city a seat prepares on the board during another
seat's classic turn. The French screen says « à préparer ». It shows as a
ghost of the seat's own piece, stays on that phone only, and goes away once
a piece stands on its spot. The board offers only spots the rules would
allow, counting the planned builds as built. On a phone it starts from the
sheet of the own seat, because the latest line of the log fills the row of actions.

Lives in: `site/src/lib/`

- Code: `PlannedBuild`, `listPlanActions`, `listStandingPlans`, `isPlanningTime`, `useBuildPlanning`

## Live sea

The water behind every screen, drawn on one canvas that outlives each change of
screen. On a board it carries the foam and the pale shallows around the land. It
measures the land once per island, then follows the board as it is moved, so its
shape never changes with a zoom. The open sea has no tile. On the home screen the
island is the **large logo**, the A of the app's icon in the terrains of the board,
whose beach is wider than a board's.

It is `live`, or `still` when the device asks for less motion, or a plain
`gradient` when the phone cannot draw it. That word is its **sea mode**.

Lives in: `site/src/lib/sea/`, `site/src/components/atoms/`,
`site/src/components/organisms/`

- Code: `LagoonSea`, `SeaScene`, `SeaView`, `SeaMode`, `bakeSeaMap`, `useSeaShore`, `LogoIsland`, `LOGO_LAND`

## Sand bed

The one beach the land tiles lie on, drawn whole before any terrain. Each tile
lays three pictures: the beach with its edge, the flat sand that hides the
edges of its neighbours, and the shade its slab casts. A hidden tile lies on no
sand and has no foam, so nothing tells whether it holds land or sea.

Lives in: `site/src/components/molecules/`, `site/src/lib/board/`

- Code: `SandBed`, `SandPicture`, `cutTilePicture`

## Board tilt

The angle the board is seen from, the same as the camera its pieces were
pictured with. What lies on the ground (a tile, the coast, a number token, a
mark, a road, a pier) is foreshortened by it. What stands up is a picture that
already carries it, and is only placed. A layout point is already tilted.

Lives in: `site/src/lib/board/`

- Code: `projectGround`, `formatGroundPlane`, `SEEN_DEPTH`

## Mist

How the board draws a hidden tile: a bank of clouds in relief that drifts
slowly, and stands still for a player who asked for less motion.

Lives in: `site/src/components/molecules/`

- Code: `HiddenTile`, `mist`

## Port sign

How the board draws a port: a round sign on the water off its two corners, with
a wooden pier to each. It takes the colour of its resource and carries the
resource and the rate, or the rate alone when the port takes any resource. It
grows with the size of the board, and with its rate on a small screen.

Lives in: `site/src/lib/board/`, `site/src/components/molecules/`

- Code: `MooredSign`, `standPorts`, `PortSign`, `PortPiers`

## Seat paint

The wood colour the board paints a seat's settlements, cities, roads and
ships with. Colour alone tells the seats apart on the board.

Lives in: `site/src/styles/`

- Code: `SeatPaint`, `paintPlayerColour`, `selectSeatColour`

## Row of actions

The row under the board that answers the moment. It stands beside the hand on a
wide table. It holds « Construire », the log button and at most one yellow
button, the main action. That is roll, end the turn, pass, or « Fini » with the
count of votes in a rush. The log button is round while the player acts. It is
wide with the latest line while the player waits, and it gives the whole
sentence of a refusal. A wide table has no log button, because its log is always
open.

Lives in: `site/src/components/organisms/`

- Code: `GameActionRow`, `MainActionButton`, `LogButton`, `selectLogButtonShape`

## Trade panel

The offer a player drafts, over the board. « Tu donnes » and « Tu reçois » show
every card, and a press gives or asks for one. It holds its own actions: close,
the bank with the rate of the card given, and « Proposer », or « Contre-offre »
on a received offer. While a draft is open the row of actions holds the log
button alone, so nobody ends a turn with an offer unsent. The same tray shows a
received offer and the player's own once sent.

Lives in: `site/src/components/organisms/`, `site/src/lib/`

- Code: `TradeTray`, `TradeActions`, `useTradeDesk`, `TradeDraft`, `selectBankRate`

## Build panel

The pieces of the player, opened from « Construire »: the improvements of a
cities game, then one row per piece with its price and how many are left. A card
of a price the hand misses is an empty outline. A piece the server gives for free
shows no price. It is a sheet on a phone, and covers the log on a wide table. It
closes once a row is pressed, and the button then carries the name of the piece.
It closes on a refused action too, so its sentence shows in the log.

Lives in: `site/src/components/organisms/`, `site/src/lib/`

- Code: `BuildPanel`, `BuildRow`, `BuildButton`, `selectBuildAccess`, `projectPrice`, `ImprovementRow`

## Camera

The part of the board the screen shows. It opens close enough to read the
tile numbers, on the land, and shows the whole board when that is close
enough. The player pinches or scrolls to zoom up to three times and drags to
pan, a little past the edge so a button of the strip never hides a port for good.

Lives in: `site/src/components/organisms/`

- Code: `Camera`, `useBoardCamera`, `frameWholeBoard`, `settleCamera`

## Opening

Where a bot sets its two first settlements and its setup roads. An Amateur
draws one of the corners of good harvest score. A Confirmé weighs each resource and cares a little
for variety. An Expert cares a lot for variety and points its road at the corner
it wants next.

Lives in: `api/src/bots/`

Invariants: `api/src/bots/INVARIANTS.md`

- Code: `chooseHarvestOpening`, `choosePlannedOpening`, `scoreCorners`, `scoreRoadAhead`

## Build plan

A build a Confirmé reaches in one turn through up to two bank or port trades,
valued as the build and played from its first trade.

Lives in: `api/src/bots/`

Invariants: `api/src/bots/INVARIANTS.md`

- Code: `planBuild`, `planTrades`, `BuildPlan`

## Fresh cards

The cards the other seats received from the last roll, which a Confirmé counts
before it plays a monopoly.

Lives in: `api/src/bots/`

- Code: `countFreshCards`, `chooseTimedCard`

## Rebuilt state

A whole game state an Expert builds from its seat view, with the hidden hands
and decks estimated, so the rules can play its own turn ahead.

Lives in: `api/src/bots/`

Invariants: `api/src/bots/INVARIANTS.md`

- Code: `rebuildState`, `estimateHand`, `estimateDevelopmentDeck`, `measureChanceToHold`

## Node budget

The count of positions an Expert may value in one decision. It bounds the
thinking time by a count, never a clock, so the same view gives the same move.

Lives in: `api/src/bots/`

Invariants: `api/src/bots/INVARIANTS.md`

- Code: `EXPERT_NODE_BUDGET`, `EXPERT_RUSH_NODE_BUDGET`, `searchOwnTurn`, `readNodeBudget`

## Turn gain

The most points a seat could add in one turn, read from the table and the count of
its cards. A bot trades with no partner whose turn gain reaches the target, and an
Expert searches its own turn only when its own gain does. It leaves out what the
view cannot bound: the pile a monopoly takes, the card a hidden tile pays, the cards
of the next roll, a rival road cut by a progress card, and the cards beyond one per
rival a progress card collects. A win that
rests on one of them can still follow a trade.

Lives in: `api/src/bots/`

Invariants: `api/src/bots/INVARIANTS.md`

- Code: `countMostPointsInATurn`, `canWinInATurn`, `canPartnerWinAfter`, `findFewestLinksToLength`, `measureLinksToVertices`

## Wide table

The running game on a window at least 1024 px wide, played or watched. The
board, the hand and the row of actions are on the left, the seats and the open
log on the right. Below that width the screen keeps the phone order.

Lives in: `site/src/components/organisms/`, `site/src/lib/`

- Code: `useIsWideTable`, `TableSideColumn`, `LogView`

## Words we do not use

Hameau, Bourg, Chemin, Almanach, La Brume, Vigie, Haute Mer and Remparts et
Vigies were working names, dropped by the operator on 2026-12-19.

## Build bubble

The small panel that opens next to a pressed spot of the board, with one button
per thing the player can build there. Moving the robber or the pirate goes
through it too, with the piece on its one button. Its button sends the
placement or the move, with no confirmation after it. It stays whole inside the
board.

Lives in: `site/src/components/organisms/board-bubble.core.ts`, `site/src/components/molecules/BoardChoice.tsx`

- Code: `BoardChoice`, `placeBubble`, `PressManner`

Often confused with the **confirm bar**, which stays for a purchase that has no spot.

## Spot hint

The discreet dot on a spot where the player can build something they can pay,
while no piece is chosen in the **build panel**. It dims nothing. A chosen piece
replaces the hints with the full marks of its own kind.

Lives in: `site/src/components/atoms/SpotHint.tsx`

- Code: `SpotHint`, `hints`, `PressManner`

## Bank row

What the bank has left: the cards of each resource, then the commodities of a
cities game or the development deck of the others.

Lives in: `site/src/lib/bank.core.ts`, `site/src/components/organisms/BankRow.tsx`

- Code: `BankRow`, `BankPile`, `projectBank`

## Row of seats

Every seat of the table in its order, the player's own included, above the board on
a phone and beside it on a wide table. The seat that plays is the open seat. It is
wider, ringed in yellow, and gives its name, or "À toi" to the player. A closed seat
on a phone gives its colour, its points and its cards. No seat is open in a rush.

Lives in: `site/src/lib/seat-strip.core.ts`, `site/src/components/organisms/SeatStrip.tsx`

- Code: `SeatStrip`, `SeatTile`, `StripSeat`, `listStripSeats`

## Board strip

The strip over the top of the board: the menu, the clock, the reactions, the pause of a
rush and the last dice. The board opens clear of it. On a phone in a rush, the clock
everyone shares leaves it for the end of the row of seats.

Lives in: `site/src/components/organisms/BoardTopStrip.tsx`

- Code: `BoardTopStrip`, `TurnClock`, `SharedClock`, `CONTROL_KEEP_OUT_PIXELS`

## Turn light

The colour of the seat that plays, as a hairline on the frame of the board. On the
player's own turn their hand is lit too, and no light leaves it. A seat that owes an
answer out of its turn has an hourglass.

Lives in: `site/src/lib/turn-light.core.ts`, `site/src/components/atoms/TurnFrame.tsx`

- Code: `TurnLight`, `lightTurn`, `TurnFrame`

## Held roll

A new roll whose log line, cards and bank wait for the dice to stop tumbling. The
buttons and the clock never wait.

Lives in: `site/src/lib/held-roll.core.ts`

- Code: `useHeldRoll`, `holdRoll`, `RollHold`
