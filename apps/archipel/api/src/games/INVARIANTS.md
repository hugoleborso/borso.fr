# Invariants of archipel, in `api/src/games`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Game

- Two games never share an invite code, because the code is the game's
  primary key and the insert itself claims it.
Held by: `games.schema.test.ts` › keys a game on its invite code, so the insert itself claims a free code

- Every answer carries the view and the log of its reader only, so seat A never reads the
  hand of seat B.
Held by: `api/src/play/play.controller.test.ts` › plays two seats to the end of setup, and seat A never sees the hand of seat B

- A finished game has at most one rematch, opened by its host, with the same seats and
  settings and a new map seed.
Held by: `games.controller.test.ts` › opens one rematch of a finished game for the host, with the same seats and settings

- A rematch lobby that closes tells every open phone of the finished game, so its end
  screen offers the rematch again without a reload, as it changed when the rematch opened.
Held by: `api/src/realtime/socket.service.test.ts` › tells every phone of a finished game that its rematch lobby closed, so the end screen offers the rematch again

## Seat

- One seat of a game is claimed once, however many guests ask for it at the same moment.
Held by: `games.controller.test.ts` › gives the last open seat to one of several guests joining at once, and the others watch

- One player holds at most one seat of a game, even when two of their phones claim at the
  same moment. Both phones open that seat.
Held by: `games.controller.test.ts` › gives one seat to one player who claims twice at the same moment, and both answers open it

- A player opens the seat they hold from another phone, in the lobby and in a live game,
  and the first phone keeps its own token.
Held by: `games.controller.test.ts` › opens the seat a player already holds on their second device, in the lobby and in a live game, and keeps the first device seated

- A reader who holds no seat writes nothing to the game row, so watching a game never
  makes a player's write wait or run again.
Held by: `games.controller.test.ts` › writes nothing to the game row for a reader who holds no seat

- A freed seat drops every token issued for it.
Held by: `games.controller.test.ts` › drops the tokens of a freed seat, so the second device does not open the seat of the next guest

- No token outlives its seat, even when a phone opens the seat while another leaves it.
Held by: `games.controller.test.ts` › leaves no token behind when a seat is opened on a second device while the first one leaves

- A rematch keeps every phone of a player seated.
Held by: `games.controller.test.ts` › keeps the second device seated in the rematch

- A guest sets and takes back the ready mark of their own seat in the lobby.
Held by: `games.controller.test.ts` › lets a guest say they are ready in the lobby and take it back

- A guest who leaves the lobby frees their seat for the next guest, and their token holds
  no seat after it. A seat stays taken once the game has started.
Held by: `games.controller.test.ts` › frees the seat of a guest who leaves the lobby, so the host sees it open and the guest holds no seat

- A host who leaves the lobby frees their seat too, and the host passes to the remaining
  human who claimed a seat first, never to a bot.
Held by: `games.controller.test.ts` › frees the seat of a host who leaves the lobby and hands the host to the oldest remaining human

- A lobby whose last human leaves closes with a date and keeps its seats and records, so
  its link answers as a game that no longer exists and its host may open a new rematch.
Held by: `games.controller.test.ts` › closes a lobby once its last human leaves, so its link answers as a game that no longer exists

- When the last two humans leave a lobby at the same moment, the lobby closes whichever
  leave the database applies first.
Held by: `games.controller.test.ts` › closes the lobby when its last two humans leave at the same moment, whichever goes first

- Each seat wears the colour of its place unless a player's profile colour or an earlier
  seat took it, so the seats step, the lobby and the robots sheet show one colour per seat.
Held by: `games.controller.test.ts` › gives each seat the colour of its place, so the seats step, the lobby and the robots sheet agree

- A rematch clears every ready mark, so each player says again that they are ready at the new table.
Held by: `rematch.core.test.ts` › asks every player to say again that they are ready at the new table

## Seat departure

- A human who leaves a lobby another human keeps is kept with the date they left.
Held by: `games.controller.test.ts` › frees the seat of a guest who leaves the lobby, so the host sees it open and the guest holds no seat

- A closed lobby is listed in no player's history.
Held by: `api/src/history/history.controller.test.ts` › lists no lobby its player left, whether the seat was freed or the lobby closed

- A closed lobby is listed in no group, and no group is made from it.
Held by: `api/src/groups/groups.controller.test.ts` › drops a group game from the group once its lobby closes, and makes no group from it

- Every past holder of a freed seat is kept, however often the seat changes hands.
Held by: `games.schema.test.ts` › keys a seat departure on its game, its index and its claim, so every past holder of a freed seat is kept

## Record

- Two records of a game never take the same revision, so the first of two
  writes at once wins and the second is retried on the new state.
Held by: `games.schema.test.ts` › keys a record on its game and its revision, so two writes cannot take one revision

- Of two actions sent at the same revision, one is applied and the other is decided again
  on the new state, so it answers a typed refusal, never a 500.
Held by: `api/src/play/play.controller.test.ts` › applies one of two actions sent at the same revision and refuses the other

- The server draws every outcome when it applies the record, after the rules accepted it.
Held by: `api/src/play/record-draft.core.test.ts` › refuses before drawing when the seat may not play the action

- Every outcome a record requires has a drawer on the server, in every mode.
Held by: `api/src/play/outcome-draw.core.test.ts` › draws for every outcome the rules require of a record

- A game of each mode played through HTTP stores the outcomes the server drew.
Held by: `api/src/play/play.service.test.ts` › draws the event die, progress cards and hidden tiles in a rush with both expansions
