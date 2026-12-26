# Friends play Archipel, an original island-settling board game, on their phones

## Perspectives confronted

- [x] **Client / business**: the operator named what the app must beat first on Colonist.io: the paywall and ads, and the disconnections and weak bots (2026-12-19).
- [x] **Product**: the operator chose the modes, the rush rules, the dropped-player rule, dice, history with replay, reactions and friend groups (2026-12-19, see Q.O.D.).
- [x] **Tech-lead**: the operator ruled out an always-on server for cost, so the game runs on the repository's Lambda, DSQL and push-only WebSocket base (2026-12-19).
- [x] **Developer**: the operator chose one scenario test per rule as the proof, without mass simulated games as a CI gate (2026-12-19).
- [x] **Designer**: the operator rejected two rounds (cluttered and overflowing, then too bare), set two rules (no words in the game interface, no hand-drawn icons) and picked the direction "Émail marin" (2026-12-19).

## Why

The operator and his friends play a hex-board settling and trading game online. On Colonist.io, expansions and larger tables are paid, ads cut the game, a locked phone loses the seat, and bots play badly (operator, 2026-12-19; the same complaints lead public reviews, see `research.md`). Archipel is an original game of the same genre, with its own name, art, card names and maps. It is free, has no ads, and is private to a group of friends.

- **Output metric**: the operator's group plays its game nights on Archipel instead of Colonist.io. He reports it himself, monthly.
- **Input metrics**:
  - A guest goes from the invite link to a seat in the lobby with one text entry (the nickname) and no account.
  - A player whose phone was locked is back in the live game, on the exact state, with one tap.
  - A game never stalls on an absent human: a bot plays the seat after the grace delay.
  - A solo game against three bots starts in two taps from the home screen.
  - Every mode and expansion is selectable by every player, with no payment and no ad.

## Result

`archipel.borso.fr`, an installable PWA, portrait, usable at 375 px, in French and English. Mockups: the Design canvas [Archipel, maquettes mobile](https://claude.ai/artifact/RySvigJuSpo13hTyhX9v5Q), private to the operator. He approved its artboards in the "Table" direction as the reference for every screen (2026-12-20). Players are told apart by colour only, with no emblem picker, where the invitation artboard draws emblems (operator's decision in session, 2026-12-20). The account screen of a guest adds two sentences artboard C-compte does not draw, « Invité sur ce téléphone » and « Tes parties restent sur ce téléphone. Garde-les en te connectant. », and they stay (default taken in session without the operator, 2026-12-21, open to his reversal). The other places where the app departs from an artboard on purpose are listed under *Departures from the artboards*. Pages: Jeu, Avant la partie, Après la partie, Compte et groupes. The two other pages hold rejected directions and options, as a record. The UX reasoning is in `mockups/ux-rationale.md` beside this file; its visual descriptions and its trade flow predate that choice. Audience: anyone holding an invite link can join that game. There is no public lobby and no matchmaking.

- **Classic**: turn-based, 2 to 6 players, the genre's base rules (two starting settlements in snake order, dice production, a blocker on 7, bank, port and player trades, development cards, two bonus awards, 10 points to win, configurable).
- **Rush**: real time, no turns. Dice roll on a clock the host sets (30 s by default) and roll at once when every active player has tapped "done". Everyone builds, buys and trades in parallel. The first build the server receives wins a contested spot. The game pauses only on a 7. The right to move the blocker rotates by seat. Player trade offers stay open and expire alone.
- **Expansions**, as toggles at room creation, combinable with both modes: a sea expansion (ships, islands, a sea blocker, hidden tiles, generated maps) and a city-development expansion (commodities, improvement tracks, defenders, a periodic invasion, an event die, progress cards).
- **Bots**: four levels per seat, Débutant, Amateur, Confirmé, Expert, with play styles. They see what a human sees, trade with humans, and play every mode and expansion.
- **Room options**: random dice by default or balanced dice, friendly blocker, point target, generated map.
- **Around the game**: optional account (anonymous by default, then Google, passkey, or e-mail and password), friend groups with a leaderboard, game history, move-by-move replay, dice histogram, quick reactions, one-tap rematch.

## Use cases / edge cases

```mermaid
sequenceDiagram
  participant H as Host phone
  participant G as Guest phone
  participant A as API (Lambda)
  participant D as DSQL
  participant W as WebSocket push
  H->>A: create game (mode, expansions, options, bot seats)
  A->>D: game + seats, revision 0
  G->>A: open invite link, nickname
  A->>D: claim seat (primary key decides)
  A->>W: lobby state to every seat
  H->>A: start
  loop each action
    G->>A: action + revision seen
    A->>D: validate with pure rules, append action, revision + 1
    A->>W: per-seat view (hidden cards stay hidden)
  end
  Note over G,A: deadline passed (rush clock, bot due, absent human)
  G->>A: advance
  A->>D: server checks the deadline, plays dice or bot move once
```

Happy path:
1. The host opens the app, taps "Créer une partie", picks classic, keeps defaults, adds one Confirmé bot, and shares the link.
2. Two guests open the link, type a nickname and land in the lobby.
3. The host starts. Each player places two settlements and two roads in snake order.
4. On their turn a player rolls, sees what each seat gained, trades, builds, plays a card and ends the turn.
5. A player proposes a trade. Each other seat answers accept, counter or refuse, and the proposer picks one acceptance.
6. A 7 makes players above the hand limit discard, then the roller moves the blocker and steals.
7. A player reaches the point target on their turn. Everyone sees the end screen with scores, stats and the dice histogram.
8. The host taps rematch. Seats and settings are kept.
9. Later, a player opens the finished game from history and replays it move by move.

Rush path: steps 1 to 3, then the clock starts. Every player acts at any time. Dice roll at the deadline, or sooner when every active seat tapped "done". Step 7 applies at any moment.

Edge cases:
- A phone locks or loses network. After the grace delay a bot of level Amateur plays the seat. The player takes the seat back with one tap and receives the full state.
- Every human is disconnected. The game freezes, because nobody wakes the server. It resumes when a human returns.
- Two rush players build on the same spot. The first action the server commits wins. The other sees an instant refusal and keeps their resources.
- Two actions arrive with the same revision. One commits, the other is retried or refused on the new state.
- A guest opens the link of a full or started game. They can watch as a spectator.
- An anonymous player creates an account. Their history and group memberships follow them.
- A trade offer targets a seat played by a bot. The bot answers within its think time and never gives a trade that lets the partner win that turn with what the bot can see. Cards the partner has yet to draw, or takes from the others with a card it holds hidden, are not counted (default, main session, 2026-12-23).
- 5 and 6 players use a larger map and, in classic, a build window between turns.
- The host leaves. The oldest remaining human becomes host.

Error cases:
- An illegal action (wrong phase, not enough resources, occupied spot) is refused by the server with a typed reason the screen translates.
- The WebSocket drops. The client reconnects and refetches the state. Actions keep working over HTTP.
- A password reset e-mail cannot be sent. The screen answers as it always does, « Si un compte existe, le lien est parti. », so it never tells which addresses have an account. The refusal is logged and the player keeps playing.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Can the app be the published game under its name? | Recreate it · original game of the same genre | Original game, name Archipel, own art, card names and maps. Mechanics only are reused (2026-12-19) |
| What ships first? | Classic + rush + bots · classic only · everything | Everything in one delivery: classic, rush, 5-6 players, both expansions, bots (operator, 2026-12-19) |
| What is rush? | Real time, live trades · real time, bank only · short turns | Real time without turns, live player trades, early roll when everyone is done (operator, 2026-12-19) |
| How many bot levels? | 3 heuristic · 4 without a trained model · 5 with a trained model | 4, without a trained model (operator, 2026-12-19) |
| How do players identify? | Nickname only · optional account · mandatory Google | Anonymous by default, optional Google, passkey, e-mail and password, on Better Auth, with Amazon SES (operator, 2026-12-19) |
| Does a player confirm their e-mail address? | A confirmation link after sign-up · no confirmation | No confirmation. Signing up opens the account at once, sends no e-mail, and the profile shows the address alone. « Mot de passe oublié » is the only account e-mail (operator, 2026-12-23) |
| A player drops mid-game | Bot takes over · wait then bot · wait forever | A bot takes over after a grace delay and hands the seat back (operator, 2026-12-19) |
| Where do the clock and the bots run? | Repository base, clients wake the server · always-on game server | Repository base. An always-on server is too expensive (operator, 2026-12-19) |
| Default dice | Balanced · random | Random by default, balanced as a room option (operator, 2026-12-19) |
| What is kept after a game? | Nothing · history and leaderboard · plus replay | History, leaderboard and move-by-move replay (operator, 2026-12-19) |
| How do players talk? | Reactions · reactions and chat · nothing | Quick reactions only (operator, 2026-12-19) |
| Friend groups | Leaderboard over all games · a Group record | A Group is its own record, with its leaderboard and a restart without a new link (operator, 2026-12-19) |
| What proves the rules and bots? | Scenario tests · plus mass simulated games in CI | One scenario test per rule. No simulated-games gate in CI (operator, 2026-12-19) |
| How is a game stored? | State snapshot only · action log only · log plus snapshot | Seeded action log plus a snapshot at the current revision. Replay needs the log, a fast read needs the snapshot |
| Where does the Expert bot compute? | In the API request · in the browser | Open. Decided by a measured prototype in the plan |
| Visual direction | Paper-calm · native dark · bold blue (rejected as too bare) · sea enamel (picked 2026-12-19, then dropped) · flat and bright · soft toy · wooden table | "Table" (operator, 2026-12-20): a board game on an oak table, a painted sea inside a wood frame, parchment panels and card-stock hand cards, set in Modern Antiqua (operator, 2026-12-22, replacing Bree Serif, after refusing fonts too childish or too bold). Since 2026-12-23 the titles are in Fraunces, the text in Figtree and the buttons are round or pill-shaped with a brass rim (ADR-2026-12-23T1815). Radius scale 18 px panels, 14 px tiles, 6 px cards, 4 px chips. The board is quiet (muted tiles, a tone-on-tone pattern of three glyphs per tile, a sea with no pattern) so that the pieces are what the eye reads first |
| Text in the game interface | Labels · icons | No words in the game interface except player names and log entries. Numerals stay (operator, 2026-12-19) |
| Where do icons and illustrations come from? | Drawn for the app · existing sets | Never hand-drawn. Game icons from game-icons.net (CC-BY-3.0, credit line in the app), interface icons from Lucide. Pieces, tiles and ports are composed geometry. No terrain art pack is used (operator, 2026-12-19 and 2026-12-20) |
| How is a player told apart on the board? | Colour and a shape per player · colour only | Colour only. Every player has the same piece shapes. Pieces are a carved wooden village modelled in 3D and shown as images: dark oak walls under a steep roof painted in the player's colour, a painted slat on an oak rail for a road, which runs from corner to corner and tucks under the buildings, a turned peg soldier for a knight (operator, 2026-12-22: "pions : B parfait", replacing the flat pieces and their cream keyline, "leur contour blanc est encore pire"). No piece has a white or cream outline, the dark oak separates every colour from every tile. An active knight stands on a gold base, an idle one has none. The robber is a piece of the same set, modelled in relief with the same light and shadow, in dark wood that belongs to no player (operator, 2026-12-22: "Le voleur doit être en relief aussi"), and so is the pirate on the sea (session default, open to his reversal). The dark player's pieces are painted a little lighter than the colour of the interface so they show on the forest |
| How warm is the board? | As first shipped · warm board · warm board and softer pieces · very warm board | Warm board and softer pieces (operator, 2026-12-23, [mockup](https://claude.ai/artifact/16C8YfkJzcPR8GomEPYq1S)). Olive greens, a warmer brick, brown stone, golden wheat, a sandier desert and beach, and a yellower gold tile that stays apart from the new wheat. The sea has its own row below. The players' red, blue, orange and pink are less vivid than before, on the interface and on the pieces. The red is a deep crimson, the orange a burnt one and the blue a stronger one than on the mockup, so that a red road stands out on brick, an orange one on wheat and a blue ship on the sea, and the ore card takes the brown of its tile (session default, 2026-12-23, open to the operator's reversal). The white and the dark player keep their colour |
| How is the sea drawn? | Sea tiles and waves, as first shipped · plain deep blue · lagoon · chart lines | Lagoon (operator, 2026-12-23, [mockup B](https://claude.ai/artifact/NrRGeB1cczxQALJwE3YLo1): "La mer est moche et les tuiles mer aussi, ça ne devrait pas être des tuiles, sauf si brume"). The sea has no tile and no wave pattern. The water clears in bands as it nears the beaches, a pale foam edge runs along a slightly irregular coast, and only the mist is drawn as tiles, in a pale grey blue. A sea hex the pirate may go to is lit, and the chosen one wears a gold ring on the water |
| Which screen sizes must the game fit? | 390 x 844 edge to edge · real usable area | 375 x 667 with no scrolling as the minimum, and 390 x 844 minus the system areas. The board spans the full width and takes the largest share of the height (operator, 2026-12-19) |
| Choices the mockups had to make | See the artboards of the four reference pages | Approved as drawn (operator, 2026-12-19 and 2026-12-20): bank and port rates shown on each resource card · in rush a "ready" vote replaces end of turn · in rush the count of live offers is a badge on the offer shown at the top · pieces planned during another player's turn show as ghosts · every seat stands in one row, whatever the number of players (`docs/features/archipel/lagoon-look/spec/spec.md`) · spectators see the panels in a 2 x 2 grid · bots have three styles (merchant, builder, cautious) besides the four levels · in the city-development expansion progress cards replace the development cards and a defender tile replaces the development-card build tile · Google sign-in uses Google's own button · the bottom bar has four entries: home, groups, history, settings |
| How does a player trade? | A trade button that opens a sheet with steppers · tapping cards | Tapping cards, as on Colonist.io, and no trade button (operator, 2026-12-20). A tap on a hand card lifts it into a "give" row, a tap on one of the five resource types adds it to "receive". The offer bar appears with the first lifted card. It sends to the players, or trades with the bank or a port as soon as the lifted cards reach a rate. Each hand card shows the best rate its owner has for it. Answers (accept, refuse, counter) show on the opponent panels and the proposer picks whom to trade with. A counter is made the same way, by tapping one's own cards |
| What do the opponent panels show? | Every counter at all times · essentials, the rest on tap | At rest: the name on the player's colour, points, the count of resource cards, the turn and answer state, and each award only while held. Since the Lagoon look the awards show in the sheet and no longer at rest (`docs/features/archipel/lagoon-look/spec/spec.md`). A tap opens that player's sheet: development cards, road length, knights, pieces left, bot level, connection. The same holds for the player's own block (operator, 2026-12-20). A name fits 10 letters before the ellipsis |
| How is a port drawn? | Pier with a boat · flags on the corners · a ship coin with wakes · the rate on the shore | A ship coin in the resource colour on the sea, its rate on the edge of the coin, and a wake to each of the two corners it serves, each marked by a dot (operator, 2026-12-20). Coin and rate are one object, which steps aside whole when a piece sits on a served corner. When the pirate stands on the port's hex, it keeps to one end of it, and its coin and rate are drawn over the pirate and over a chosen hex, its own or one beside it, so the coin, the resource and the rate stay in sight on the smallest board (session default, 2026-12-23, open to the operator's reversal). Where the board is too small for it, the rate drops its resource icon and the coin's colour names the resource (session defaults, 2026-12-22, open to the operator's reversal) |
| Does a rival's knight act on a road? | No · as a settlement does | As a settlement does, the usual rule of the genre. A rival's knight on a corner, active or not, stops a road or a ship there and cuts the longest road (session default, 2026-12-22, open to the operator's reversal) |
| Where can a colony stand beside a knight? | On any free corner · not where a knight stands | Nobody builds a colony on a corner a knight holds, whoever owns the knight (session default, 2026-12-22, open to the operator's reversal) |
| How does the board open? | At 44 px a tile · whole | Whole, with room for a piece on any corner and every number, port and control in sight. Zoom brings the large targets back (session default, 2026-12-22, open to the operator's reversal) |
| When is a build tile off? | Only when the player cannot pay · also when the board has no spot | Also when the board has no spot for it, to build as to plan during another player's turn (session default, 2026-12-22, open to the operator's reversal) |
| What does a player see of an answer already sent? | Nothing · a mark | The button of the sent answer keeps a gold ring, and the offer stays answerable (session default, 2026-12-22, open to the operator's reversal) |
| Known gaps between mockups and rules | | The rates printed on hand cards in the mockups are sample values, the app computes them from the player's ports. Two rush mockups show two offers side by side and a third shows one offer with a count badge. The implementation follows the badge |
| Rules the plan had to settle | See the plan's open questions | Defaults taken at planning (main session, 2026-12-20), each open to the operator's veto: the map comes from a public seed, and every roll, card draw, steal and hidden tile is drawn by the server and stored in the log · a dropped seat goes to its bot after 30 s and a bot plays after about 2 s (guesses, kept as named constants) · classic has no turn timer unless the host sets one, and a seat whose timer runs out is played by its bot for that turn · the rush clock goes from 20 to 45 s and a rush offer expires at the next roll · in rush "per turn" means between two rolls · no counter-offer in rush · bots answer every offer and propose at most one per turn · in classic a bot waits up to 10 s for the players it made an offer to, with the time left on the turn clock (guess, main session, 2026-12-23) · a refused action shows a shake and an icon on the spot, with the reason as a log entry · a group's members are the human seats of the game that kept it, anonymous players included, with no push notification · spectators can send reactions · quick solo plays against Amateur bots · account e-mails come from `archipel.borso.fr` |
| Names of the pieces and the cards | Colonie, Ville, Route, Carte de développement (settlement, city, road, development card in English) | Decided (operator, 2026-12-19): the genre's usual words, not invented ones. They replace the working names Hameau, Bourg, Chemin and Almanach wherever those still appear, the mockup rationale included |
| How does a player learn what a card does? | Icon alone · a rules page · the card explains itself on tap | A tap on a development card or a progress card shows its name and one short sentence on what it does, in the sheet that holds it (operator, 2026-12-22: "Les cartes dev il faut savoir ce que c'est facilement, en cliquant dessus par exemple"). It is an exception to the icons-only rule of the in-game screens. Session defaults, open to his reversal: a card that cannot be played now, or a kind the player holds none of, is tappable for its explanation while Play stays disabled, with the reason when the rules name one · every sheet that shows its owner a card of these two families as a choice explains it the same way · the space is reserved, so nothing moves when another card is picked · a sentence holds in two lines at 375 px and is announced to a screen reader |
| How does the board show what can be touched? | Dotted marks and rings · light · raised wood · ghost pieces · brass inlay | Two treatments, one per kind of choice (operator, 2026-12-22, on the overlay options artifact). **Brass inlay**: choosing a tile draws a brass fillet inside the edge of each possible tile, thicker on the chosen one · aiming at a piece sets it on a brass disc, wider under the chosen one. **Light**: moving the robber and placing a road keep the possible spots lit and dim the rest of the board, and the chosen spot is lifted. A corner where a colony can stand, at the start as later, is a plain brass round of one size, with no number and no spot put forward ("ne met pas de chiffre au sommet des hexa. juste un rond"), which withdraws the harvest score approved on 2026-12-19. Session defaults, open to his reversal: any other corner to pick follows the colony, a ship follows the road, the pirate follows the robber · a road never paints over a city or a colony |
| What does a decision do in a rush when no 7 raised it? | Pause the table · the clock and the others go on, the seat that owes answers | Follows the operator's rule that the game pauses only on a 7. A card, a knight, a defender's move or a barbarian attack never pauses the clock. The seat that owes the decision answers it before its next action, every other seat keeps playing, and a decision left without an answer is settled for the seat by a bot after 30 s. A 7 pauses the table, and each of its steps has the same 30 s, connected player or not, so nobody can hold the table (session default, 2026-12-22, open to the operator's reversal). A seat that owes cards cannot spend them first (session default, 2026-12-22, open to the operator's reversal) |
| When may a progress card be played? | Always · only when it changes something | Only when it changes something for the player who plays it or for a seat it aims at. A forced exchange needs a resource to give back. A pair of dice can be chosen only when the deck of balanced dice still holds it. A defender chased from a corner cannot return to that corner on the same card. The merchant stands visibly on its tile, in the colour of the seat that holds it (session default, 2026-12-22, open to the operator's reversal) |
| What does a player see who opens the link of a table where they already sit? | A second seat · their own seat | Their own seat, on whatever device their session is open. One account holds one seat per game, and the history shows a game once (session default, 2026-12-22, open to the operator's reversal) |
| Names of the two expansions | Plain descriptive labels: "Extension maritime" (sea) and "Extension villes" (city development) | Decided (operator, 2026-12-19): no invented names, so Haute Mer and Remparts et Vigies are dropped. The published game's own expansion titles are not used, because Archipel is an original game of the genre and not a copy of that product |
| Every other name in the game | The genre's usual French words: le Voleur (blocker), Chevalier (the defender card), bois, argile, blé, laine, minerai, route la plus longue, armée la plus puissante | Decided (operator, 2026-12-19): take the usual names everywhere, invent none. La Brume and Vigie are dropped. Only the game's own name, Archipel, and the two expansion labels above differ from the published game |

**Out of scope:** public matchmaking, ranked play, text chat, a trained-model bot, a map editor, hand-written scenarios, landscape and desktop layouts beyond "it works", native store apps, payments.

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| `2026-12-19T1234-better-auth-carries-every-app-account`, written on branch `claude/better-auth-migration`, not on this branch yet | Better Auth carries accounts (anonymous, Google, passkey, e-mail and password) | New dependency. Reported by the migration session for Better Auth 1.7.31 on DSQL, to verify here before relying on it: its three foreign keys must be removed, `jsonb` and `text[]` plugin columns must be stored as text, every user needs a unique non-null e-mail (an anonymous seat needs a placeholder one), and deleting a user leaves its passkeys behind |
| to write | Amazon SES sends account e-mails | Domain identity in `infra/shared`, sandbox exit in `docs/operator-backlog/ses-production-access-for-archipel.md` |
| to write | A game is a seeded action log reduced by pure rules, with a revision per game | Every rule is a pure function in `apps/archipel/domain/`. Bots, replay and tests read the same reducer |
| to write | Clients wake the server at each deadline, the server alone decides | No scheduler and no always-on process. One request per action, to stay under the 10 concurrent runs of a function |
| to write | Game icons come from the game-icons.net set | New dependency and third-party assets. A credits screen names game-icons.net (CC-BY-3.0) |
| to write | Bot heuristics are ported from the MIT-licensed `jvstokes/catan` scripted bots | The license notice ships with the port |

## Changes

### Types / domain model

```ts
type Mode = 'classic' | 'rush';
type Expansion = 'sea' | 'cities';
type BotLevel = 'beginner' | 'casual' | 'solid' | 'expert';
type Dice = 'random' | 'balanced';

type GameSettings = {
  mode: Mode;
  expansions: Expansion[];
  dice: Dice;                 // screen shows 'random'
  pointTarget: number;        // screen shows 10, or 13 with 'cities'
  friendlyBlocker: boolean;   // screen shows off
  rushClockSeconds: number;   // screen shows 30
  seatCount: 2 | 3 | 4 | 5 | 6; // screen shows 4
};

type Seat = { index: number; kind: 'human' | 'bot'; playerId?: string; botLevel?: BotLevel; botStyle?: string; nickname: string; colour: string; absentSince?: string };

// The whole game is reduce(initialState(settings, seed), actions).
type GameState = { revision: number; phase: Phase; board: Board; seats: SeatState[]; deadlineAt?: string; /* decks, awards, expansion state */ };
type Action = { seat: number; type: string; payload: unknown; revisionSeen: number };
type SeatView = { /* GameState with other seats' hands and the decks hidden */ };

// POST /api/games            { settings, botSeats } -> { code, seatToken }
// POST /api/games/:code/seats { nickname }          -> { seatToken, view }
// POST /api/games/:code/actions Action               -> { view } | { refused: Reason }
// POST /api/games/:code/advance { revisionSeen }     -> { view }
// GET  /api/games/:code                              -> { view }
// GET  /api/games/:code/replay                       -> { settings, seed, actions }  (finished games)
// GET  /api/me/history, GET /api/groups/:id/leaderboard
```

### Database changes

```sql
CREATE TABLE game (code text PRIMARY KEY, settings text, seed text, status text, revision integer, snapshot text, group_id text, created_at timestamptz, finished_at timestamptz);
CREATE TABLE seat (game_code text, seat_index integer, kind text, player_id text, token_hash text, nickname text, bot_level text, bot_style text, PRIMARY KEY (game_code, seat_index));
CREATE TABLE game_action (game_code text, revision integer, seat_index integer, action text, created_at timestamptz, PRIMARY KEY (game_code, revision));
CREATE TABLE friend_group (id text PRIMARY KEY, name text, created_at timestamptz);
CREATE TABLE friend_group_member (group_id text, player_id text, PRIMARY KEY (group_id, player_id));
```

The player is the user record Better Auth owns. Its tables are named in the Better Auth ADR.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| game | own record | "Créer une partie" and "Solo rapide" | own record, 2026-12-19 |
| seat | part of a game | the invite link with a nickname, or the host adding a bot in the lobby | part of a game, 2026-12-19 |
| game_action | part of a game | every action on the board | part of a game, kept for replay, 2026-12-19 |
| friend_group | own record | "Mes groupes" | own record, 2026-12-19 |
| friend_group_member | part of a friend group | "Mes groupes" | part of the group the operator asked for, 2026-12-19 |
| seat_token | part of a seat | a browser taking a seat, or the same player opening the game on another device | part of the seat, one row per device so that both stay open, kept with the game and removed when the player leaves the table before the start, 2026-12-22 |
| seat_absence | part of a seat | a player leaving a running game | part of the seat, kept with the game for audit and closed with an end date when the player is back, 2026-12-21 |
| socket_connection | part of a seat | a browser opening a game | part of the seat, kept with the game for audit and closed with a date on disconnect, 2026-12-21 |
| auth_user | own record | the account screen, or a guest taking a seat | own record, kept as long as the account exists, 2026-12-21 |
| auth_account | part of a player account | a sign-in method added on the account screen | part of the account, kept as long as the account exists, 2026-12-21 |
| auth_passkey | part of a player account | a passkey created on the account screen | part of the account, kept as long as the account exists, 2026-12-21 |
| auth_session | part of a player account | a sign-in or a guest session | part of the account, kept as long as the account exists, expired sessions included, 2026-12-21 |
| auth_verification | part of a player account | a password reset request | part of the account, kept as long as the account exists, expired links included, 2026-12-21 |
| auth_signing_secret | part of the app | the first sign-in after a deploy | part of the app, one row that signs the sessions, kept, 2026-12-21 |
| account_attempt | part of the app | a sign-in, sign-up or password reset request | not answered yet. Default taken by the session: part of the app, one counter per route and hashed client address, reset in place when its window ends, never the address itself, 2026-12-21 |
| seat.ready_at | part of a seat | « Je suis prêt » in the lobby, the guest's ready mark shown to the table | not answered yet. Default taken by the session: part of the seat, a nullable date set and cleared by that seat alone, cleared at a rematch, and it does not gate « Lancer », 2026-12-21 |
| seat_departure | part of a seat | « Quitter le salon », a human leaving a lobby that keeps another human | not answered yet. Default taken by the session: part of the seat, the past holder kept with the game for audit with the date they left, as `seat_absence` and `socket_connection` are, while the seat itself is free for the next guest, 2026-12-21 |
| game.closed_at | part of a game | « Quitter le salon » by the last human of a lobby | not answered yet. Default taken by the session: part of the game, a nullable date that closes the lobby instead of deleting it, so its seats and records stay for audit and its link answers as a game that no longer exists, 2026-12-21 |

### Files to change

```
apps/archipel/                         // NEW app, copied from the full-stack blueprint (docs/adding-a-fullstack-app.md)
apps/archipel/domain/                  // NEW: board, rules reducer, modes, expansions, bots, views (pure)
apps/archipel/api/                     // NEW: games, seats, realtime, accounts, groups
apps/archipel/site/                    // NEW: PWA
apps/archipel/cdk/                     // NEW: stack with PreviewableApp and WebSocketChannel
infra/shared/                          // UPDATE: SES domain identity
.github/path-filters.yml, commitlint.config.js, CLAUDE.md scope list   // UPDATE: register the app
docs/adr/, docs/operator-backlog/      // NEW entries
```

### Test strategy

- **Scenario tests on pure rules.** Every rule of every mode and expansion has a test on a named position, in `apps/archipel/domain/**/*.core.test.ts`, at 100% coverage with the repository's mutation gate. Each bot level has decision fixtures ("a city beats a settlement here").
- **Concurrency.** Tests cover two actions on one revision, two rush builds on one spot, a repeated `advance`, and a seat claimed twice.
- **Visual validation.** `/visual-validation` drives the happy path, the rush path and each edge case above on the local server, with bots in the other seats. It proves the input metrics only, never that the group adopted the app.
- **Technical validation.** `/technical-validation` on the diff.
- Bot against bot tournaments run locally to tune weights. They are not a CI gate (operator's decision).

## Production strategy

### Analytics

**Input metrics**: `game_created`, `seat_claimed`, `game_started`, `game_finished`, `seat_taken_over_by_bot`, `seat_resumed`, each with mode and expansions. Thresholds: action round trip p75 and resume time p75, with targets set after the prototype measures them (unknown today).

**Output metric**: the operator says monthly whether the group played on Archipel. Out of band, not a CI gate.

### Zero-defect strategy

- `IllegalStateError` (the reducer reached an impossible state): Sentry, alert on the first occurrence, with the game code and revision so the log replays it.
- `StalledGameError` (a live game with a connected human and a deadline passed for more than 60 s): alert on the first occurrence.
- Lambda throttles and DSQL conflict aborts above the retry budget: alert, then look for the burst that caused it before any limit is raised.
- Account e-mail bounces and SES refusals: logged with the SES message id.

## Departures from the artboards

The artboards are the reference for every screen. The app departs from them here, on purpose. A departure "from this spec" follows a decision recorded above. A "session default" was taken without the operator on 2026-12-21 and is open to his reversal.

| Artboard | Departure | Source |
|---|---|---|
| J-tour-autre | The « étal » button is not built. A player offers a trade by lifting cards from the hand, on their turn, or at any time in rush | session default, the trade decision of 2026-12-20 says no trade button and nothing above describes an « étal » |
| J-tour-autre | During another player's turn the last row keeps the player's own block and the build tiles of the own-turn artboards, marked as planning, where the artboard draws one band with a single « préparer » button | session default, one row to learn for both turns and no new text button in the game |
| A-invitation | The host is marked by a crown and the visitor picks among the free colours, where the artboard draws emblems | from this spec, colour only |
| A-creer-sieges | The host's row holds the nickname field, where the artboard shows a name | from this spec, the host names themselves on this step |
| A-salon-hote, A-salon-invite | The bottom row holds a colour block, the one place a seated player changes colour | from this spec, colour per player |
| A-salon-hote | The host's bottom row holds the leave control, « Quitter le salon » | from this spec, the host leaves and the oldest remaining human becomes host |
| P-statistiques | Seats are shown by their colour disc, where the artboard draws emblems | from this spec, colour only |
| C-groupe | The page adds the live game banner, the invite action and the members panel | from this spec, friend groups |
| C-compte | The guest's screen adds its two sentences | session default |
| P-victoire | The row of actions starts with a home button, because the screen has no header and no bottom bar. The board and replay buttons the artboard does not draw are on the summary only | session default |
| P-replay | The board fills the height, where the artboard leaves an empty band under the controls | session default |
| C-reglages | The credit row of the game icons shows the app's island icon, because the installed icon sets hold no owl | session default |
| P-resume | The header holds a group button, which keeps a group from this table, or opens it once the table has one | from this spec, a group is kept from the game's table |
| A-creer-sieges | Each guest seat row holds « Retirer ce siège » while the table has more than two seats | from this spec, 2 to 6 players |
| C-groupes | A row gains a third line, « Une partie est en cours » or « Une partie attend des joueurs », while a game of the group is open | from this spec, members see the group's new game on their groups screen |

