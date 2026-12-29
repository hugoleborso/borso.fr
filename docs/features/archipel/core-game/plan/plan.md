# Plan — Archipel, the core game

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

The plan ships `apps/archipel` as one pull request in slices that each leave the branch green, on the banana-rush and skull-king base (push-only WebSocket, writes over HTTP, a revision per game) plus the Better Auth factory of pull request #532. Implementation is blocked until the operator answers *Open questions*.

Every existing path and helper named here was read in this checkout on 2026-12-20, on `claude/festive-knuth-c5cowa` at `d063bf795`, or with `git show FETCH_HEAD:<path>` on `claude/better-auth-migration` at `7231e14f8`.

## Data shapes, named before any code row

### Domain types (`apps/archipel/domain/`, read by `api/` and `site/` through `@domain/*`)

The spec's `Action = { type: string; payload: unknown }` and `botStyle?: string` become closed unions, so the compiler lists every case the reducer, the Zod schema and the screen must handle.

```ts
// domain/game-settings.types.ts
type Mode = 'classic' | 'rush';
type Expansion = 'sea' | 'cities';
type BotLevel = 'beginner' | 'casual' | 'solid' | 'expert';
type BotStyle = 'merchant' | 'builder' | 'cautious';
type DiceKind = 'random' | 'balanced';
type SeatCount = 2 | 3 | 4 | 5 | 6;
type GameSettings = { mode: Mode; expansions: readonly Expansion[]; dice: DiceKind; pointTarget: number;
  friendlyBlocker: boolean; rushClockSeconds: number; seatCount: SeatCount; mapSeed: string };

// domain/board/board.types.ts
type TileId = number; type VertexId = number; type EdgeId = number;   // stable ids from the layout
type Resource = 'wood' | 'brick' | 'wheat' | 'wool' | 'ore';
type Commodity = 'paper' | 'cloth' | 'coin';                          // cities expansion
type Terrain = Resource | 'desert' | 'sea' | 'gold';
type Board = { tiles: readonly Tile[]; vertices: readonly Vertex[]; edges: readonly Edge[]; ports: readonly Port[] };

// domain/game-state.types.ts  (the whole game is reduceAll(initialState(settings, mapSeed), records))
type Phase = 'lobby' | 'setup' | 'roll' | 'main' | 'build-window' | 'discard' | 'move-blocker'
  | 'steal' | 'rush-live' | 'rush-paused' | 'finished';
type GameState = { revision: number; phase: Phase; settings: GameSettings; board: Board;
  seats: readonly SeatState[]; turn: TurnState | null; rush: RushState | null;
  decks: DeckState; awards: AwardState; trades: readonly TradeOffer[];
  sea: SeaState | null; cities: CitiesState | null; deadlines: readonly Deadline[];
  diceHistory: readonly DiceRoll[]; winner: number | null };
type Deadline = { kind: 'rush-roll' | 'bot-due' | 'takeover' | 'build-window' | 'trade-expiry'; seat: number | null; at: string };

// domain/action.types.ts
type Action = PlaceSettlement | PlaceRoad | PlaceCity | PlaceShip | MoveShip | BuyDevelopmentCard
  | PlayDevelopmentCard | Roll | Discard | MoveBlocker | Steal | OfferTrade | AnswerTrade
  | ConfirmTrade | WithdrawTrade | TradeWithBank | EndTurn | VoteDone | PassBuildWindow
  | ImproveCity | BuildDefender | ActivateDefender | PromoteDefender | PlayProgressCard;  // full list fixed in slice D0
type Actor = { kind: 'seat'; seat: number } | { kind: 'clock' };      // clock = dice at a rush deadline, takeover, expiry
type RandomOutcome = { dice?: [number, number]; eventDie?: EventFace; drawnCard?: CardId; stolenResource?: Resource; revealedTile?: Terrain };
type ActionRecord = { revision: number; actor: Actor; action: Action | ClockEvent; outcome: RandomOutcome | null; at: string; revisionSeen: number };
type Refusal = 'wrong-phase' | 'not-your-turn' | 'insufficient-resources' | 'spot-taken' | 'distance-rule'
  | 'not-connected-to-network' | 'no-pieces-left' | 'card-not-playable' | 'trade-closed' | 'game-finished' | 'seat-not-yours';

// domain/views/seat-view.types.ts  (what a seat, a spectator or a bot may see)
type Viewer = { kind: 'seat'; seat: number } | { kind: 'spectator' } | { kind: 'replay' };
type SeatView = Omit<GameState, 'seats' | 'decks'> & { viewer: Viewer; seats: readonly SeatPublicState[];
  ownHand: Hand | null; deckCounts: DeckCounts; connectedSeats: readonly number[] };
```

`RandomOutcome` is the key choice. The server draws dice, cards, steals and hidden tiles with `node:crypto` and writes the outcome into the record. The reducer stays pure and replays the log exactly, and no client can predict a roll from the public map seed (see *Risk register* and *Open questions*).

### HTTP payloads (`api/src/**/<context>.schema.ts`, Zod, router type shared through `@api/app`)

| Route | Body | Answer |
|---|---|---|
| `POST /api/games` | `{ settings, bots: { seat, level, style }[] }` | `{ code, seatToken, view }` |
| `POST /api/games/solo` | `{}` | `{ code, seatToken, view }` (three bots, defaults) |
| `POST /api/games/:code/seats` | `{ nickname }` | `{ seatToken, view }` or `{ spectator: true, view }` when full or started |
| `PATCH /api/games/:code/lobby` | `{ settings?, bots? }` host only | `{ view }` |
| `POST /api/games/:code/start` | `{ revisionSeen }` host only | `{ view }` |
| `POST /api/games/:code/actions` | `{ action, revisionSeen }` + `Authorization: Bearer <seatToken>` | `{ view }` or 409 `{ refused: Refusal, view }` |
| `POST /api/games/:code/advance` | `{ revisionSeen }` | `{ view }` (idempotent, the server decides what is due) |
| `POST /api/games/:code/seats/:seat/resume` | seat token | `{ view }` |
| `POST /api/games/:code/reactions` | `{ reaction: ReactionId, target: number \| null }` | 204, pushed, not stored |
| `POST /api/games/:code/rematch` | host only | `{ code }` |
| `GET /api/games/:code` | optional seat token | `{ view }` |
| `GET /api/games/:code/replay` | finished games only | `{ settings, records: ActionRecord[] }` |
| `GET /api/me/history?cursor=` | session | `{ games: HistoryEntry[], next }` |
| `POST /api/groups`, `GET /api/groups`, `GET /api/groups/:id/leaderboard`, `POST /api/groups/:id/games` | session | group rows, leaderboard rows, `{ code }` |
| `/api/auth/*` | Better Auth handler from the shared factory | Better Auth's own |

### WebSocket messages (pushes, and one entry frame, `api/src/realtime/realtime.types.ts`)

`{ kind: 'view'; view: SeatView }` per connection, `{ kind: 'presence'; connectedSeats; absentSince }`, `{ kind: 'reaction'; seat; reaction; target }`. Connect query string `?code=&token=` (token optional, absent means spectator), as in `apps/banana-rush/api/src/realtime/socket-route.core.ts`.

`$connect` only checks the code and the token. It writes nothing, because API Gateway refuses a post to a connection until `$connect` has returned ([`a-websocket-connection-is-not-writable-inside-connect.md`](../../../../knowledge/a-websocket-connection-is-not-writable-inside-connect.md)). On `open`, the phone sends its one frame, `{ kind: 'enter'; code; token }` (`token` is null for a spectator, `domain/table-entry.core.ts`). The `$default` route writes the connection, ends the seat's absence and pushes `presence` to the whole table, the phone included. `$default` replies never reach the phone, so the first message it receives confirms the entry, and it then refetches the game. With no message within `ENTRY_TIMEOUT_MILLISECONDS` it closes the socket and reconnects.

### Tables (DSQL, no foreign keys, no `jsonb`, uniqueness only by primary key, `docs/standards/11-database.md`)

```sql
game          (code text PK, settings text, map_seed text, status text, revision integer, snapshot text,
               group_id text, host_seat integer, rematch_code text, created_at timestamptz, finished_at timestamptz)
seat          (game_code text, seat_index integer, kind text, player_id text, token_hash text, nickname text,
               colour text, bot_level text, bot_style text, PRIMARY KEY (game_code, seat_index))
game_action   (game_code text, revision integer, actor text, action text, outcome text, revision_seen integer,
               created_at timestamptz, PRIMARY KEY (game_code, revision))
socket_connection (connection_id text PK, game_code text, seat_index integer, connected_at timestamptz)
seat_absence  (game_code text, seat_index integer, since timestamptz, PRIMARY KEY (game_code, seat_index))
friend_group  (id text PK, name text, created_at timestamptz)
friend_group_member (group_id text, player_id text, joined_at timestamptz, PRIMARY KEY (group_id, player_id))
auth_*        (from packages/shared/account-handling/account-handling.schema.ts on #532, plus the anonymous plugin's is_anonymous column)
CREATE INDEX ASYNC on seat (player_id), game (group_id), socket_connection (game_code)
```

`game.code` is the invite code and the primary key, so a free code is claimed by the insert itself (banana-rush needed `join_code_claim` because its game has a uuid id). The claim of a seat is the `seat` primary key. The order of writes is the `game_action` primary key.

### Browser storage (`@borso/shared/persistence/browser/browser-storage`)

`archipel.seat.<code>` holds the seat token, `archipel.preferences` holds `{ harvestScores, haptics, language }`.

## Prototypes, scheduled before the slices that depend on them

| # | Question | Runs when | How | Pass criterion | If it fails |
|---|---|---|---|---|---|
| P1 | Does the shared factory carry anonymous plus passkey on DSQL? | First, on a scratch copy of #532's branch (or on main once #532 merged) | `createAccountHandling` with Better Auth's `anonymous` plugin and `buildPasskeyPlugin`, local Postgres from `scripts/local-postgres.sh`, the software authenticator of `apps/skull-king/test/software-authenticator.ts` (#532) | (1) an anonymous sign-in writes one `auth_user` with a non-null unique placeholder e-mail and sets the session cookie. (2) a passkey registered by that session signs in to the same `auth_user.id`, or `onLinkAccount` moves its `seat.player_id` rows to the new id. (3) the generated migration has no foreign key, no `jsonb`, no array, and passes `@aws/dsql-lint` (ADR-2026-12-19T1235 on #532). (4) the result of #532's first preview deploy answers whether DSQL enforces the inline `UNIQUE` on `auth_user.email` (ADR-2026-12-19T1234 revision) | Escalate to the operator before slice A1. Slices that need only seat tokens go on |
| P2 | Where does the Expert bot compute? | Right after slice B1, because a search needs the classic reducer | `api/src/bots/bot-timing.dev.ts` runs Expert on fixture positions (4 and 6 seats, early, mid and late game), once in the API Lambda of the draft PR's preview (512 MB arm64, `DEFAULT_MEMORY_MIB` in `lambda-api.ts`) and once in Chromium through `agent-browser` with CPU throttling | API passes when depth 2 completes before the Expert deadline constant in at least 95% of fixture positions and no decision pushes the request past the 10 s Lambda timeout (`DEFAULT_TIMEOUT_SECONDS`). Browser passes on the same rule under throttling, with the throttle factor written beside the result. The API is chosen if it passes. The browser is chosen only if the API fails and the browser passes, because a bot computed in a player's browser can be steered by that player and the server can check only legality | Lower the Expert depth to 1 with a sampled reply, record it, and ask the operator |
| P3 | Is one action fast enough for rush? | After slice G1 is on the draft PR's preview | A script plays 200 actions from two clients on the preview and timestamps HTTP send, HTTP answer and the other client's WebSocket push. Read `Throttles` with `aws cloudwatch get-metric-statistics` (read-only) | (1) p50, p75 and p95 of send-to-push are measured warm and cold and written into the spec's Analytics thresholds (unknown today). (2) the action write costs exactly one transaction of one read, one insert and one update, counted in the wide event's database spans. (3) `Throttles` stays 0 while six clients and three bots act at once | Look at the logs for the burst before any limit moves (CLAUDE.md, lower the water) |

## Slices, order and parallel work

Each slice ends green on the hooks (`pre-commit`, `pre-push`) and is committed by the main session. A parallel slice runs as a sub-agent with `isolation: "worktree"` and owns the folders listed, and no other slice writes them.

| Order | Slice | Owns | Reads | Parallel with |
|---|---|---|---|---|
| 0 | S0 Scaffold and registration | `apps/archipel/{package.json,tsconfig*.json,vite*.config.ts,vitest*.config.ts,stryker.config.js,drizzle.config.ts,cdk.json,cdk/,test/,VOCABULARY.md,CREDITS.md}`, `.github/path-filters.yml`, `commitlint.config.js`, `CLAUDE.md` scope list, `knip.json`, `docs/VOCABULARY.md`, `README.md` hero alt text, `docs/adding-an-app.md` (its `biome.jsonc` line and its "no app uses a DB yet" paragraph are stale) | `apps/skull-king/` as the copy source | P1 |
| 1 | D0 Data shapes | `domain/*.types.ts`, `domain/board/board.types.ts`, `domain/views/seat-view.types.ts`, the full `Action` and `Refusal` unions, `api/src/**/*.schema.ts` tables, migration `0000` | spec | none |
| 2 | R1 Board | `domain/board/` (hex layout, vertex and edge ids, base and 5-6 maps, generated maps, ports, harvest score), `packages/shared/random/seeded-generator.utils.ts` (moved from borso-fr's `mulberry32`, see *How each spec decision becomes code*) | D0 | none |
| 3 | R2 Classic rules | `domain/rules/` (setup snake order, production, blocker, discard, steal, build, trades, development cards, awards, victory, 5-6 build window), `domain/reduce.core.ts` with stub handler files `domain/{rush,sea,cities}/*-handlers.core.ts` that refuse `wrong-phase` | R1 | none |
| 4 | R6 Views | `domain/views/` (`buildSeatView`, spectator and replay views, `foldReplay`) | R2 | none |
| 5 | Wave A | R3 `domain/rush/`, R4 `domain/sea/`, R5 `domain/cities/`, B1 `api/src/bots/` (Débutant and Amateur, the MIT port), G1 `api/src/{games,play,realtime,database,helpers}`, `api/src/app.ts` with stub routers for `accounts`, `history`, `groups`, `cdk/lib/stack.ts`, U1 `site/` shell, tokens, fonts, icon registry, i18n namespaces, board renderer | R2, R6 | all six with each other |
| 6 | P2 then P3 | `api/src/bots/bot-timing.dev.ts`, a draft pull request for the preview | B1, G1 | none |
| 7 | Wave B | R7 `domain/combinations/` (rush with each expansion, sea with cities), G2 `api/src/play/` deadlines, bot driver, takeover, reactions, spectators, rematch, host transfer, B2 Confirmé and Expert, U2 `site/src/components/**/game/` classic screen, trade by tapping, A1 accounts (`api/src/accounts/`, `site/src/components/**/account/`, SES adapter, `infra/shared` identity), gated on #532 | wave A, P2, P3 | R7, B2, U2 and A1 with each other. G2 after R7 because it reads the combined reducer |
| 8 | Wave C | U3 `site/src/components/**/rush/`, `**/sea/`, `**/cities/`, H1 `api/src/{history,groups}/` and `site/src/components/**/{history,groups,replay}/` | wave B, A1 for H1 | U3 with H1 |
| 9 | Close | hero image `docs/assets/readme/hero.jpg`, `/technical-validation`, `/visual-validation`, `/open-pr` | everything | none |

The pure-rules modules come first because every other slice reads them. They are D0, R1, R2 and R6. Bots, API and site start only once `reduceAll`, `listLegalActions` and `buildSeatView` exist. The three expansion and mode folders run in parallel because R2 already created their stub handler files and D0 already holds their state and action types, so no shared file needs an edit. The i18n catalogues are one namespace file per area, created empty by U1, so U2, U3, A1 and H1 never edit the same JSON file. The migration is generated once, in D0, because drizzle-kit snapshots collide when two worktrees generate one. A1 adds `0001` for the auth tables after #532 is on main.

## Dependency on pull request #532 (`claude/better-auth-migration`)

Pull request #532 merged on 2026-12-20 (read with `gh api`), and `main` is merged into this branch. Slices A1 and H1 no longer wait. The text below describes what Archipel takes from it and the three places where A1 extends the shared factory.

What Archipel needs from it:
- `createAccountHandling`, `buildPasskeyPlugin`, `sharedAccountHandlingTables` and `jsonText` from `packages/shared/account-handling/` (read on `FETCH_HEAD`).
- The `better-auth`, `@better-auth/passkey` and `@simplewebauthn/browser` catalog entries in `pnpm-workspace.yaml`.
- `@aws/dsql-lint` as the migration gate (ADR-2026-12-19T1235).

What the factory lacks today, so A1 extends it in `packages/shared/account-handling/account-handling.core.ts`:
- `buildEmailAndPassword` hard-codes `disableSignUp: true` and passes no `sendResetPassword`. Archipel needs sign-up and reset, through a `sendAccountEmail` callback the app injects (the SES adapter). Address verification was dropped on 2026-12-23 (spec, "Does a player confirm their e-mail address?").
- No builder for Better Auth's `anonymous` plugin and no `is_anonymous` column in the shared schema.
- `account.accountLinking` is disabled, so linking Google to an anonymous user goes through the anonymous plugin's `onLinkAccount`, which P1 proves.

If #532 merges before A1 starts, A1 rebases on main and extends the factory in this pull request. Every app that imports `@borso/shared` becomes a deploy candidate (`scripts/deploy/apps-importing-shared.sh`), and `pnpm exec tsx scripts/pr/deploy-fanout.ts` says which ones really deploy.

If #532 has not merged when wave B starts, A1 and H1 wait. Every other slice identifies a player by the seat token, as banana-rush does, and `seat.player_id` stays null. The branch never merges #532 into itself, because a merge of someone else's branch is the operator's call.

If #532 merges while Archipel is mid-way, the conflict surface is `pnpm-workspace.yaml`, `pnpm-lock.yaml` and `packages/shared/package.json` exports. The main session rebases, runs `pnpm install`, and commits the lockfile once, after the last slice that adds a dependency.

If #532 is abandoned or reshaped, A1 stops and the question goes to the operator, because the spec's account decision rests on it.

## ADRs to write (main session, with `/adr`)

| ADR | Rows that depend on it |
|---|---|
| A game is a seeded action log plus a snapshot at the current revision, random outcomes drawn by the server and stored in the record | D0, R2, R6, G1, H1 replay |
| Clients wake the server at each deadline and the server alone decides, with one designated waker per game | G1, G2, U2 deadline hook, P3 |
| Game icons from game-icons.net (CC-BY-3.0) with a credits screen, and the Fraunces and Figtree font packages (ADR-2026-12-23T1815) | U1 icon registry and fonts, `CREDITS.md`, the credits screen |
| Bot heuristics ported from the MIT-licensed `jvstokes/catan` scripted bots, with SPDX headers and the licence text in `CREDITS.md` | B1, B2 |
| Amazon SES sends account e-mails from a domain identity in `infra/shared` | A1, `infra/shared/lib/shared-stack.ts`, the operator backlog |

## How each spec decision becomes code

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Result, Why | Original game named Archipel, free, no ads | `apps/archipel/site/index.html` `<title>Archipel</title>`, no ad or payment code | `grep -rIi "stripe\|adsbygoogle\|paywall" apps/archipel` prints nothing (nothing exists today, so it prints nothing now) |
| Q.O.D. what ships first | Everything in one pull request | Slices S0 to Close above, one branch | `/open-pr` body lists every slice; `git log origin/main..HEAD --oneline` shows one commit per slice |
| Q.O.D. classic | 2-6 players, snake setup, production, blocker on 7, bank, ports, player trades, development cards, two awards, target configurable | `domain/rules/{setup,production,blocker,trade,build,development-card,award,victory}.core.ts` | one `*.core.test.ts` scenario per rule, 100% coverage and no surviving mutant (`pnpm --filter <pkg> test:core --coverage`) |
| Q.O.D. classic 5-6 | Larger map and a build window between turns | `domain/board/map-layout.core.ts` (`selectMapLayout(seatCount)`), `domain/rules/build-window.core.ts` | scenario test: seat 3 builds during seat 2's build window, seat 4 cannot roll |
| Q.O.D. rush | Real time, clock, early roll when all active seats voted done, pause only on 7, rotating blocker right, open offers that expire | `domain/rush/{rush-clock,rush-vote,rush-blocker-rotation,rush-offer}.core.ts`, `Deadline` kind `rush-roll` and `trade-expiry` | scenario tests for each, plus "two builds on one vertex, the first record wins and the second is refused `spot-taken` with resources kept" |
| Q.O.D. rush, first build wins | Server commit order decides | `game_action` primary key `(game_code, revision)` plus the update of `game.revision` in one transaction, retried by `retryOnConflictAbort` from `@borso/shared/persistence/database/conflict-abort` with `MAXIMUM_SEATS - 1` retries (the skull-king shape in `apps/skull-king/api/src/games/games.service.ts`) | back-e2e test fires two builds on one vertex with `Promise.all` and asserts one 200, one 409 `spot-taken`, and one new record |
| Q.O.D. expansions | Sea and cities, combinable with both modes | `domain/sea/`, `domain/cities/`, `domain/combinations/` | scenario test per rule, and one per pairing (rush+sea, rush+cities, sea+cities, all three) |
| Q.O.D. bots, four levels | Débutant random-weighted, Amateur greedy port, Confirmé greedy plus a weighted opening, a build plan and the points a move takes, Expert a planned opening and a bounded search of its own turn | `api/src/bots/{bot-policy,greedy-value,opening,solid-bot,build-plan,expert-search}.core.ts`, decision fixtures per level | fixture tests ("a city beats a settlement here"), and `grep -L "SPDX-License-Identifier: MIT" apps/archipel/api/src/bots/greedy-value.core.ts` prints nothing |
| Q.O.D. bots see what a human sees | Bots take a `SeatView`, never a `GameState` | `decideBotAction(view: SeatView, now, draw)` signature, expectimax samples hidden hands from public counts | `grep -rn "GameState" apps/archipel/api/src/bots/*.core.ts` prints only `import type` lines of the reducer the search calls on sampled states (named at review) |
| Q.O.D. bot styles | Merchant, builder, cautious, mapped onto `BotStyle` weight vectors | `api/src/bots/bot-styles.core.ts` | test asserts three named weight sets; mapping is an open question |
| Use case, bot answers a trade | Within its think time, never a trade that lets the partner win | `api/src/bots/turn-gain.core.ts` `canWinInATurn`, read by `canPartnerWinAfter` in `api/src/bots/bot-trade.core.ts` when a bot answers, offers and confirms | scenario tests: at every level, a partner three points from the target with a city and the longest road ready is refused, and the same partner far from the target is accepted. One test per kind of gain in `turn-gain.core.test.ts` |
| Q.O.D. Expert placement | Decided by P2 | `api/src/bots/` if the API wins. A `site/src/workers/expert-bot.worker.ts` and a `domain/bots/` move if the browser wins (the domain folder admits a module only with callers on both sides) | P2 result written into the spec's Q.O.D. row before B2 |
| Q.O.D. identity | Anonymous by default, then Google, passkey, e-mail and password, on Better Auth with SES | `api/src/accounts/account-handling.adapter.ts` (copy of skull-king's on #532), `api/src/accounts/account-email.adapter.ts` (SES `SendEmail`), `site/src/components/organisms/AccountSheet.tsx` | back-e2e: anonymous session, then passkey with the software authenticator keeps `seat.player_id` |
| Use case, anonymous creates an account | History and groups follow | anonymous plugin `onLinkAccount` calls `api/src/history/history.service.ts` `movePlayerRecords(fromId, toId)` updating `seat.player_id` and `friend_group_member` (no foreign key, explicit move, ADR-2026-06-06T1326) | back-e2e asserts the rows moved and none stay on the old id |
| Error case, reset e-mail not sent | Same answer on screen, refusal logged, play continues | `ses-account-email.adapter.ts` returns an outcome (blueprint `adapter-outcome-instead-of-a-throw`), logged as `account.email_refused` | adapter test with an SES client double answering `MessageRejected` |
| Q.O.D. dropped player | Bot takes over after grace, hands back | `api/src/realtime/realtime.service.ts` writes `seat_absence` on the last `$disconnect`, pushes `presence`, `domain/rules/takeover.core.ts` adds a `takeover` deadline, the clock record `seatTakenOver` makes an Amateur play it, `POST .../resume` clears it | back-e2e: disconnect, advance after grace, a bot record appears, resume, the next action by the human is accepted |
| Q.O.D. where clock and bots run | Repository base, clients wake the server | `site/src/lib/deadline-wake.hook.ts` (clock through an external store, blueprint `hook-clock-through-an-external-store`) calls `POST /advance`, `site/src/lib/designated-waker.core.ts` picks the lowest connected human seat, others wait a stagger and cancel on the pushed revision. `api/src/play/due-work.core.ts` `selectDueWork(state, connectedSeats, now)` | core test: six connected seats produce one waker. back-e2e: three `advance` calls at once append one record |
| Edge case, everyone disconnected | Game freezes until a human returns | nothing runs. The first `GET` or `resume` replays what is due | back-e2e: no client for a stretch, then one `advance` applies every due record in order, bounded by `MAXIMUM_DUE_RECORDS_PER_REQUEST` |
| Q.O.D. dice | Random by default, balanced as an option | `api/src/play/random-outcome.adapter.ts` (`node:crypto` `randomInt`) writes `outcome.dice`. Balanced keeps a 36-card deck in `DeckState`, drawn by the same adapter | core test: balanced deck yields each of the 36 pairs once per cycle |
| Q.O.D. storage | Seeded action log plus snapshot | `game.snapshot` (JSON text), `game_action` rows, `domain/reduce.core.ts` `reduceAll` | core test: `reduceAll(initialState, records)` equals the stored snapshot for every scenario fixture. back-e2e: same on a played game |
| Q.O.D. history, leaderboard, replay | Kept after a game | `api/src/history/`, `api/src/groups/leaderboard.core.ts`, `site/src/routes/ReplayPage.tsx` folding records with `foldReplay` | back-e2e on history paging (blueprint `core-history-paged-rather-than-listed`), core test on leaderboard ranks |
| Q.O.D. talk | Quick reactions only | `POST /reactions` pushes, nothing stored, `api/src/play/reaction-rate.core.ts` limits per seat | `grep -rn "reaction" apps/archipel/api/src/database/migrations` prints nothing |
| Q.O.D. friend groups | Own record, leaderboard, restart without a new link | `friend_group`, `friend_group_member`, `POST /api/groups/:id/games` creates a game with `group_id` that members see on the groups screen | back-e2e: a member lists the group's live game without the code |
| Q.O.D. proof | One scenario test per rule, no simulated-games CI gate | `domain/**/*.core.test.ts`, `api/scripts/bot-tournament.ts` run locally only, not in any `vitest` include | `grep -n "tournament" apps/archipel/vitest.config.ts` prints nothing |
| Q.O.D. visual direction "Table" | Oak table, painted sea in a wood frame, parchment, Fraunces titles and Figtree text, radius 18/14/6/4 px, quiet board | `site/src/styles/tokens.css` (radius tokens), `@fontsource/fraunces`, `@fontsource/figtree`, `site/src/components/organisms/Board.tsx` SVG | `grep -n "radius" apps/archipel/site/src/styles/tokens.css` shows the four values. `/visual-validation` against the canvas descriptions in the spec |
| Q.O.D. no words in the game interface | Only names, numerals and log entries | `site/src/components/**/game/**` take no `t()` call except in `GameLog.tsx` and `PlayerName.tsx` | `grep -rln "t('" apps/archipel/site/src/components/organisms/game` prints only those two files |
| Q.O.D. icons | game-icons.net, Lucide, composed geometry for pieces, tiles, ports | `site/src/components/atoms/GameIcon.tsx` (blueprint `atom-icon-registry`, SVG bodies kept in an `as const` map), `lucide-react` from the catalog, `site/src/components/atoms/{Settlement,City,Road,Ship,Tile,PortCoin}.tsx` | credits screen test finds "game-icons.net" and "CC BY 3.0" |
| Q.O.D. player colours | Colour only, same shapes, dark outline and cream keyline, 4.46:1 at worst | `site/src/styles/player-colours.utils.ts`, `palette.utils.test.ts` computing contrast of six colours against every tile colour (skull-king's `palette.test.ts` shape) | test asserts the minimum ratio is at least the 4.46 the spec measured |
| Q.O.D. screen sizes | 375 x 667 with no scroll, board full width | `site/src/components/organisms/GameScreen.tsx` (blueprint `organism-screen-that-cannot-scroll`) | `/visual-validation` at 375 x 667 and 390 x 844: `document.scrollingElement.scrollHeight <= innerHeight` |
| Q.O.D. mockup choices | Harvest score with best three gold, rates on hand cards, rush ready vote, offer badge, ghosts, two-row panels at 5-6, 2 x 2 spectator grid, three styles, progress cards and defender tile in cities, Google's own button, four-entry bottom bar | `domain/board/harvest-score.core.ts`, `domain/rules/trade-rate.core.ts`, `site/src/lib/planned-pieces.store.ts` (ghosts are local only), `site/src/components/organisms/{OpponentPanels,BottomBar}.tsx`, Google button per ADR-2026-12-11T1737 | core tests for harvest score and best rate. `/visual-validation` per artboard |
| Q.O.D. trade by tapping | Tap hand card to give, tap resource to receive, offer bar, bank or port when a rate is met, answers on panels | `site/src/lib/trade-draft.core.ts` (pure draft state), `site/src/components/organisms/game/OfferBar.tsx`, `domain/rules/trade-rate.core.ts` decides bank versus players | core test: four wood with no port turns the bar into a bank trade; a 2:1 wool port does it at two |
| Q.O.D. opponent panels | Essentials at rest, sheet on tap, 10 letters before the ellipsis | `site/src/components/molecules/OpponentPanel.tsx`, `NICKNAME_VISIBLE_LETTERS = 10` in `site/src/lib/nickname.utils.ts` | utils test on 10 and 11 letters |
| Q.O.D. sea drawing | Lagoon: bands that clear towards the coast, foam, an irregular shore, mist as the only sea tiles | `site/src/lib/board/board-shore.utils.ts` (`formatShore`, a pure function of the hex grid), `site/src/components/atoms/Shoreline.tsx` (one path per band), colours in `site/src/styles/tokens.css` | `board-work.test.tsx` counts no shore drawn again when a piece is placed |
| Q.O.D. port drawing | Coin in resource colour, rate beside it, wake to two dotted corners, coin steps aside | `site/src/components/atoms/PortCoin.tsx`, `domain/board/port-placement.core.ts` `selectPortCoinOffset(occupiedCorners)` | core test: a piece on a served corner shifts the coin |
| Q.O.D. known gaps | Rates computed from ports, one offer with a count badge in rush | `trade-rate.core.ts`, `site/src/components/molecules/RushOfferBadge.tsx` | core test for rates. `/visual-validation` on the rush offer |
| Q.O.D. names | Colonie, Ville, Route, Carte de développement, le Voleur, Chevalier, usual resource names, "Extension maritime", "Extension villes" | `site/src/i18n/{fr,en}/*.json` only, identifiers in English (`settlement`, `blocker`) | `grep -rniE "hameau\|bourg\|almanach\|brume\|vigie\|haute mer\|remparts" apps/archipel` prints nothing |
| Q.O.D. out of scope | Matchmaking, ranked, chat, trained model, map editor, scenarios, landscape and desktop beyond "works", store apps, payments | (out of scope) | none of these routes exist in `api/src/app.ts` |
| Architectural choices, Better Auth | Factory from #532 | see *Dependency on pull request #532* | P1 passes |
| Architectural choices, SES | Domain identity in `infra/shared` | `infra/shared/lib/shared-stack.ts` adds an `EmailIdentity` for the Archipel domain with Easy DKIM, `infra/shared/test/unit/shared-stack.test.ts`, the snapshot | `pnpm --filter @borso/shared-infra exec vitest run` passes at 100% coverage. After merge, the operator dispatches `shared-deploy` |
| Changes, Files to change, `apps/archipel/` | Copied from the full-stack shape | copy source is `apps/skull-king/` (it already has `domain/`, WebSocket, passkey and `CREDITS.md`), not `apps/pragma/` as `docs/adding-a-fullstack-app.md` says, because pragma has no WebSocket channel and no `domain/` | `pnpm --filter <pkg> run synth` produces `archipel-cluster` and `archipel-pr-<n>` |
| Changes, registration | `.github/path-filters.yml`, `commitlint.config.js`, `CLAUDE.md` scope list, `knip.json`, `docs/VOCABULARY.md`, README hero | S0 | `scripts/gates/app-registration.gate.ts` passes (it failed with three problems on a stub, see *Pre-flight gates*) |
| Changes, Test strategy, concurrency | Two actions on one revision, two rush builds on one spot, repeated advance, a seat claimed twice | `apps/archipel/api/src/play/play.controller.test.ts`, `api/src/games/games.controller.test.ts` | the four tests exist by name and pass in `test:e2e` |
| Production strategy, analytics | Six events with mode and expansions | fields of the wide event (`api/src/helpers/observability/wide-event.core.ts`, copied) named `game_created` and so on | controller tests assert the event field per route |
| Production strategy, `IllegalStateError` | Sentry with code and revision | `domain/illegal-state.core.ts` thrown by `reduce.core.ts`, reported by `error-reporting.adapter.ts` with `game_code` and `revision` tags | core test throws it; adapter test reads the tags |
| Production strategy, `StalledGameError` | Deadline passed by more than 60 s with a connected human | `api/src/play/due-work.core.ts` `isStalled(deadline, now)` with `STALL_THRESHOLD_SECONDS = 60`, raised in `advance` and `GET`, and the browser reports a wake that failed | core test at 60 s and 61 s |
| Production strategy, throttles and conflicts | Alert, then find the burst | wide event field `conflict_retries`, Sentry alert rules logged in `docs/operator-backlog/archipel-sentry-alerts.md` | backlog file exists in the pull request |
| Production strategy, SES bounces | Logged with message id | `account-email.adapter.ts` logs `MessageId` | adapter test |

### Pattern coherence pass

- State on the site: the game view lives in the TanStack Query cache fed by the socket (blueprint `hook-socket-feeding-the-query-cache`, `apps/banana-rush/site/src/lib/game-socket.hook.ts`), newest revision wins (blueprint `core-newest-view-wins`, `apps/skull-king/site/src/lib/game-cache.core.ts`). The trade draft and planned ghost pieces are local interface state in one store each. No second game-state store.
- Dependencies the spec justifies: Better Auth through `@borso/shared`, `@simplewebauthn/browser` (catalog), `lucide-react` (catalog), game-icons SVG bodies and `@fontsource/modern-antiqua` (ADR). Not carried from skull-king: `@dicebear/*`, `@tanstack/react-table`, `@tanstack/react-form` unless a form needs it. No board, zoom or canvas library is added, because the board is SVG.
- `mulberry32` exists once, in `apps/borso-fr/site/src/art/mondrian/painting.utils.ts`. Archipel needs it for generated maps and bot tie-breaks, so it moves to `packages/shared/random/seeded-generator.utils.ts` and borso-fr imports it from there, which `scripts/quality/check-shared-package-admission.ts` then accepts with two importers. borso-fr becomes a deploy candidate, and `scripts/pr/deploy-fanout.ts` says whether its output changed.

## Mount-time contract

| State | External system | Call | History mode | When |
|---|---|---|---|---|
| Seat token after a join | `localStorage` `archipel.seat.<code>` through `deviceStorage` | `deviceStorage.setItem` | N/A | the join answer, before the lobby renders |
| Game code | URL `/g/<code>` | router navigation | push on join and create, replace on rematch | the create or join answer |
| Language | `document.documentElement.lang` | `applyDocumentLanguage` (skull-king's `i18n.setup.ts`) | N/A | i18n setup, before first paint |
| Preferences | `localStorage` `archipel.preferences` | `deviceStorage.getItem` | N/A | initial render |
| Live connection | WebSocket to `WEBSOCKET_CLIENT_URL` | opened by the game route (blueprint `route-owning-its-live-connection`) | N/A | game route mount, reopened on `visibilitychange` to visible, with a refetch |

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| A client recovers the RNG seed from the public map and predicts dice or draws | high | random outcomes drawn by `node:crypto` on the server and stored in the record. `mapSeed` only shapes the public map. Hidden tiles of the sea expansion are outcomes too | core test: two games with the same `mapSeed` and different outcomes diverge. Review greps `Math.random\|mulberry32` under `api/src/play` |
| A hidden hand, deck or hidden tile leaks in a push or a GET | high | `buildSeatView` is the only function that turns state into a payload, the controller and the broadcast take only `SeatView` by type (blueprint `core-view-hiding-what-only-one-reader-may-see`) | core test per viewer: other seats' hands are counts. back-e2e reads a push as a spectator |
| All writes of a rush game serialize on one `game` row, so conflict aborts grow with six seats and three bots | high | one transaction per action, re-read and re-validate on retry, `MAXIMUM_SEATS - 1` retries, refusal when the action is no longer legal. P3 measures it | wide event `conflict_retries`, Sentry on retries exhausted, CloudWatch `Throttles` |
| Wake requests burst against the 10 reserved concurrent runs (`DEFAULT_RESERVED_CONCURRENCY` in `infra/cdk/src/constructs/lambda-api.ts`, `docs/dantotsus/forty-requests-at-a-ten-seat-function.md`) | high | one designated waker, staggered fallbacks that cancel on the pushed revision, no polling, no retry loop in the query client for `advance` | P3 `Throttles = 0`. `eslint-rules/no-request-fan-out-in-site.js` stays on |
| An Expert decision holds a Lambda run long enough to starve other games | high | P2 decides placement, a deadline constant ends the search, `bot-due` work is one decision per request | wide event `bot_decision_ms` per level, Lambda `Duration` p95 |
| A stall nobody wakes is invisible, because no scheduler runs | medium | `StalledGameError` raised on the first late request and reported from the browser when its own wake fails | Sentry issue count. The operator's monthly report |
| `$disconnect` arrives late or never for a locked phone, so takeover starts late | medium | takeover also starts when a client sees a seat silent past grace through `presence`, and resume is one tap | unknown latency, a device check listed as a gap under *Validation* of the pull request |
| Snapshot or seat view grows past a DSQL row limit or an API Gateway WebSocket message limit | medium | core test serializes the worst case (6 seats, both expansions, late game) and asserts under a named constant set from the AWS quota pages read during P3 (both limits unknown in this session) | the test fails, or a push returns 413 in the logs |
| The whole new domain is more mutation work than one CI `mutation` job grades inside its `timeout-minutes: 10` (`.github/workflows/ci.yml`). CI runner speed unknown | medium | `scripts/mutate-changed.sh --shards` splits the gated files over runners by weight, 30 kB each. A batch of that weight took 1 to 5 minutes on a 4-core machine (measured) | a `mutation` shard that the ten-minute cap cancels |
| Rules interplay between rush and expansions has no source to copy | medium | R7 owns pairings, one scenario test per pairing, open question on per-turn limits in rush | a rule test per pairing, `/visual-validation` rush path with each expansion |
| No CI test proves a higher bot level beats a lower one (the operator chose scenario tests only) | medium | decision fixtures per level, `api/scripts/bot-tournament.ts` run locally by the main session with results in the pull request body | none in CI. Known gap, accepted by the operator 2026-12-19 |
| #532 changes or does not merge | medium | A1 and H1 last, seat-token identity until then, no merge of #532 into this branch | `git log origin/main --oneline -- packages/shared/account-handling` empty when wave B starts |
| Factory extension for sign-up and e-mail redeploys every app on `@borso/shared` | medium | change only additive options, defaults unchanged, run `scripts/pr/deploy-fanout.ts` | its output lists more than archipel and borso-fr |
| SES sends from a subdomain under a strict `_dmarc` (`adkim=s; aspf=s; sp=reject`) and `v=spf1 -all` on the apex (`infra/shared/lib/shared-stack.ts`) | medium | send `From` the exact domain of the Easy DKIM identity, so DKIM aligns strictly | the operator backlog's "Done when" password reset reaches an unverified mailbox |
| SES stays in its sandbox (200 a day, verified recipients only, `docs/operator-backlog/ses-production-access-for-archipel.md`) | medium | only a password reset sends an e-mail, and a refused one is logged while play continues | the backlog file's "Done when" |
| `infra/shared` coverage gate at 100% (`coverageGate({ include: ['lib/**/*.ts'] })`) | low | the SES identity gets its assertions in `shared-stack.test.ts` | `pnpm --filter @borso/shared-infra exec vitest run --coverage` |
| Board targets below 44 px at 375 px | medium | only legal targets respond, `domain/board/nearest-legal-target.core.ts` snaps a tap to the closest legal one | core test on two adjacent legal edges. `scripts/phone.sh touch` on a vertex during `/visual-validation` |
| A bot sees more than a human | medium | `decideBotAction` takes `SeatView` by type, sampled hidden hands | type error at compile time if a bot reads `GameState.seats[i].hand` |
| A browser-computed Expert lets a player steer a bot | medium (only if P2 picks the browser) | the API is preferred by the P2 rule | P2 row records the reason |
| The README hero check passes on alt text alone while the image lacks Archipel | low | Close slice recomposes `docs/assets/readme/hero.jpg` with an Archipel phone, as #400 did | the image diff is in the pull request |
| Better Auth's inline `UNIQUE` is not enforced by DSQL from the first row | medium | P1 point 4 reads #532's preview result | duplicate placeholder e-mail error in Sentry |
| Lockfile collisions between worktrees | low | dependencies added only by U1 and A1, lockfile committed once | `pnpm install --frozen-lockfile` in CI |

## Code-quality self-check

- [ ] Type assertions are only `as const` and `as unknown`.
- [ ] No `any`.
- [ ] No abbreviations or one-letter locals outside trivial loop indices (hex math names `column`, `row`, never `q`, `r`).
- [ ] Magic numbers and strings extracted to named constants (costs, hand limit, target, clock bounds, grace delay, think times, deadlines).
- [ ] No prose comments. The bot port carries only `SPDX-License-Identifier` and `SPDX-FileCopyrightText` lines, which `eslint-rules/no-comments.js` accepts as machine-read, and the licence text sits in `apps/archipel/CREDITS.md`.
- [ ] Function names describe the result, not the mechanism.
- [ ] Conventional-commit scope is `archipel` for the app, `shared` for `packages/shared/`, `infra` for `infra/shared`, `docs` for docs, and `meta` for ADRs.
- [ ] Every pure helper lives in `<name>.core.ts` or `<name>.utils.ts` with a sibling test at 100% coverage and no surviving mutant.
- [ ] `domain/` holds only modules with a caller in both `api/` and `site/` (ADR-2026-08-13T0026). Bots stay in `api/src/bots/` unless P2 picks the browser.
- [ ] Every new file in `apps/` carries `// @FollowsBlueprint <id>` from `.claude/skills/blueprint/blueprint-index.md` after `scripts/reports.sh blueprints`.
- [ ] No `useEffect` (`docs/standards/07-state-and-effects.md`). Clocks through an external store.
- [ ] Every visible string goes through i18next in `fr` and `en`, and the parity test covers every namespace file.
- [ ] Every query goes through a `*.repository.ts`, and the client is `drizzle(retryingConflictAbortsOf(client, waitFor), { schema })` (checked by `scripts/gates/app-registration.gate.ts`).
- [ ] `apps/archipel/VOCABULARY.md` names game, seat, record, snapshot, view, deadline, waker, takeover, offer, group, and each folder's `INVARIANTS.md` names the test that holds each rule.
- [ ] Layout is mobile first with `sm:`/`md:`/`lg:` on layout classes, and works at 375 px.

## Pre-flight gates

`<pkg>` is the workspace that slice S0 creates, named `@borso-app/archipel`.

Run, in order, before push:

1. `pnpm --filter <pkg> build`. Not run, because the package does not exist yet.
2. `pnpm --filter <pkg> run test:e2e` for the four concurrency tests and the takeover test. Not run, because the package does not exist yet.
3. `pnpm --filter <pkg> run synth`, expecting `archipel-cluster` and `archipel-pr-<n>` in `cdk.out`. Not run, because the package does not exist yet.
4. `scripts/gates/app-registration.gate.ts`. On the tree as it stands it prints `every app is declared in the workflows and the commit gate`. Run on a scratch copy with a stub `apps/archipel/site/index.html` titled Archipel it reports three problems (no path filter, no commitlint scope, no README hero title) and exits 1. S0 fixes all three.
5. `pnpm --filter @borso/shared-infra exec vitest run --coverage` once the SES identity lands. Run without `--coverage` on the tree as it stands, 2 files and 46 tests passed.
6. `pnpm --filter @borso/shared exec vitest run --coverage` once A1 extends the factory. Not run, because the factory is not on this branch.
7. `pnpm exec tsx scripts/pr/deploy-fanout.ts origin/main HEAD`, whose output goes in the pull request. Run with `--candidates-only` on the tree as it stands, it printed `None — no application path changed.`
8. `scripts/mutate-changed.sh origin/main` before each slice commit, so the CI mutation job stays under its timeout.
9. `human:` the main session runs `pnpm --filter <pkg> exec tsx api/scripts/bot-tournament.ts` and pastes the level-against-level table into the pull request. Not a CI gate, by the operator's decision.
10. `/visual-validation docs/features/archipel/core-game/spec/spec.md` on `scripts/dev-server.sh start archipel`, the happy path, the rush path and each edge case, at 375 x 667 and 390 x 844.
11. `/technical-validation docs/features/archipel/core-game/spec/spec.md`.

## Open questions / unknowns

The recommendation of each is taken as the default (main session, 2026-12-20) and recorded in the spec, so none blocks `/implementation`. The operator can overturn any of them; each lives behind a named constant or one module.

- **Where do dice and card draws come from?** The spec says "seeded action log". Recommended: the map comes from a public seed, and every dice roll, card draw, steal and hidden tile is drawn by the server and written into the log. Replay stays exact and nobody can predict a roll. The other option, every draw from one secret seed, lets anyone who learns the seed (it is revealed for replay) recompute every hand.
- **How long is the grace delay before a bot takes a dropped seat, and how long does a bot think?** Recommended: grace 30 s, think 2 s for Débutant and Amateur, up to the Expert deadline that P2 measures. These are guesses to tune, so they live as named constants in `domain/rules/takeover.core.ts` and `api/src/bots/bot-policy.core.ts`.
- **Does classic have a turn timer?** Without one, a connected player who stops playing stalls the table, which the input metric "a game never stalls" does not cover. Recommended: off by default, the host can set one at creation, and a seat whose timer runs out is played by its bot for that turn.
- **What range does the host's rush clock allow, and when does a rush offer expire?** Recommended: clock from 20 to 45 s, as the mockup rationale drew. An offer expires at the next roll.
- **How do per-turn rules translate in rush?** Example: "one development card per turn". Recommended: in rush one turn means one interval between two rolls for every seat at once.
- **Can rush offers be countered?** The spec says a counter is made by tapping one's own cards, and the rush rule says offers expire alone. Recommended: no counter in rush, take as is or publish your own.
- **Do bots propose trades to humans, or only answer?** Recommended: they answer every offer, and propose at most one offer to players per turn.
- **How do the three styles map onto the source's weight vectors?** Recommended: builder on `BOT_CITY`, cautious on `BOT_ROAD` with a stricter trade filter, merchant on `BOT_GREEDY` with a higher trade eagerness. Merchant's trading has no source counterpart and is our own design.
- **How is a refusal shown when the game interface has no words?** The spec says the screen translates a typed reason, and that the game interface shows no words except names and log entries. Recommended: a shake and an icon on the refused spot, and the translated reason as a log entry.
- **Who is a member of a group, and how are members told about "Rejouer avec ce groupe"?** Recommended: members are the human seats of the game where "Garder ce groupe" was toggled, anonymous players included. They see the new game on their groups screen, with no push notification, because the spec asks for none.
- **Can spectators send reactions?** Recommended: yes, at the same rate limit as seats.
- **Which level plays in "Solo rapide"?** Recommended: Amateur, as the takeover bot and the mockup rationale.
- **Which domain sends account e-mails?** Recommended: `archipel.borso.fr`, the site's own host, so the DKIM identity and the `From` align under the strict apex DMARC.
- **What does `StalledGameError` cover?** The spec defines it as "a connected human and a deadline passed for more than 60 s". Without a scheduler the server sees that only when a request arrives late. Recommended: raise it on the first late request, and have the browser report a wake that failed.
- Unknown until measured: Expert decision time (P2), action round trip (P3), `$disconnect` latency for a locked phone, the DSQL row size limit and the API Gateway WebSocket message limit.

## Missing technical skills

- A `/hex-board` skill: axial coordinates, vertex and edge ids, distance rule, longest road, SVG rendering at 375 px.
- A `/game-engine` skill for a pure reducer over an action log with server-drawn outcomes, views per viewer, and replay.
- A `/realtime-game` skill gathering the banana-rush and skull-king WebSocket, revision and wake patterns, which this plan re-derived from four files.
- A `/better-auth` skill for the shared factory once #532 merges.
