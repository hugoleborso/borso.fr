---
date: 2026-10-10
introduced-at: conception
detected-at: review
severity: high
related-pr: '#110'
fix-commits: [self]
eradication-level: 1
time-to-detect: weeks
tags: [last-loop-lepin, banana-rush, dsql, concurrency, blueprints, review, testing]
blueprints: [service-orchestration, schema-dsql-constraints]
eradication-paths: [apps/banana-rush/api/src/games/games.repository.ts, apps/banana-rush/api/src/games/game-creation.repository.ts, apps/banana-rush/api/src/games/games.schema.ts, packages/shared/persistence/database/conflict-abort.core.ts, apps/last-loop-lepin/api/src/runner/runner.repository.ts, apps/last-loop-lepin/api/src/edition/edition.repository.ts, docs/standards/04-backend-architecture.md]
zone: apps/banana-rush/api/src/games
recurs: none (no key held the seat count, so concurrent joins overfilled it; the voided punch was a key that refused too much)
---

# Five monkeys at a three seat table

## User impact

A host opens a `banana-rush` game for three players and reads the code out loud. The others type it at the same moment.

| | Seen | Expected |
| --- | --- | --- |
| Four players join a three-seat table with two seats free | The lobby shows five monkeys, and two share a seat number. Two friends who both tap the lemur both get it. | Two join, the other two are told the game is full |
| A `last-loop-lepin` runner taps *Punch* twice on a slow network | Two punches recorded for the same loop | One punch |

Both reproduce every time once the requests overlap (measured by the back-e2e cases written for the fix):

```
FAIL  the refusals a player can hit > seats exactly as many players as the table holds when they all arrive at once
AssertionError: expected [ 201, 201, 201, 201 ] to deeply equal [ 201, 201, 409, 409 ]

FAIL  punch.service > keeps one punch when the same runner is punched twice at the same instant
AssertionError: expected [ { status: 'fulfilled', …(1) }, …(1) ] to have a length of 1 but got 2
```

Found by a read-only third-party review. No user reported it.

## Causal chain

- Four players were seated at a table with two free seats.
  - Each `joinGame` read the players, counted two, asked `refuseJoin` whether there was room, was told yes, and inserted. All four reads happened before any insert.
    - The faulty line, from commit `9190e4e6c` (2026-09-19, the agent that wrote banana-rush):

      ```ts
      const player = await insertPlayer({ …, seatOrder: players.length, … });
      ```

    - The `player` table's only key was its surrogate `id`, so the database accepted every insert.
      - The agent copied the shape the repository taught for a rule checked before a write. The `service-orchestration` blueprint, on `registerPunch` at the parent commit, said "Use for a workflow that reads, decides, then writes". `docs/standards/04-backend-architecture.md` showed the same shape as its good service. `createGame` and `startRematch` beside `joinGame` carry that marker.
        - That blueprint was written about `registerPunch` after the database had stopped holding the punch rule. The `schema-dsql-constraints` blueprint said it "leaves the rules they would have held to the slice's own code, where `validatePunchTiming` keeps one punch per runner and loop". `registerPunch` had the same race.
      - The same commit `9190e4e6c` added `repository-write-refused-by-the-primary-key` for bids, where a natural key `(game, round, player)` existed. A seat limit is a count, and no column held it, so the agent did not see it as a key.

## Root cause of occurrence

*Thought a capacity limit is a decision a pure function makes over the rows just read, unlike a uniqueness that a key holds, actually a limit of N seats is a uniqueness over seat numbers 0 to N-1, and only a key the write claims can refuse the second request.* (Machine)

The blueprint the agent copied showed the racing shape as the canonical one, and it was in the agent's reach as the marked example. The agent knew key-refused writes, since it wrote one for bids in the same commit. What the codebase never showed was turning a count into a set of keys, as `seat_claim` now does.

## Detection failure causes

- **Typing and linting:** a read followed by a write is ordinary code. The defect is in the time between two correct lines.
- **CI:** every back-e2e case sent one request and waited. A first concurrent punch test passed on the old code too. It failed on every run once the test opened the pool's connections before firing (inferred reading: the first request committed on a warm connection while the second was still connecting).
- **Code review:** `/technical-validation` asked whether the code matches the spec, follows the rules, passes its tests and is covered. A check-then-write race does all four.
- **Blueprints:** the pattern a reviewer compares against was the defect.

## Countermeasure

Each rule now lives in a primary key the write claims inside its own transaction, with `onConflictDoNothing`, and losing the claim is the refusal.

- `last-loop-lepin`: `loop_punch_claims` keyed on `(edition_slug, runner_slug, loop_index)`, claimed by every path that writes a punch and released by the void.
- `banana-rush`: `seat_claim` keyed on `(game_id, seat_order)` and `avatar_claim` keyed on `(game_id, avatar)`. `seatPlayer` claims the monkey, then the first open seat from `listOpenSeats`, then inserts the player, in one transaction. `refuseLostSeating` turns a lost claim into `avatar-taken` or `game-full`.

The pure checks stay, so the ordinary case still gets its named reason without touching a key. Each new concurrent back-e2e case failed on the code before the fix.

## Eradication

**Type:** structural impossibility (level 1), for seats, monkeys and punches

**Reference:** the commit adding this file, `5ea2a2dbc` (PR #161).

```diff
+export const seatClaimTable = pgTable(
+  'seat_claim',
+  { gameId: uuid('game_id').notNull(), seatOrder: integer('seat_order').notNull() },
+  (table) => [primaryKey({ columns: [table.gameId, table.seatOrder] })],
+);
```

A sixth seat cannot be written for a game of five, because `listOpenSeats` never offers it and the key refuses a second claim on any seat that exists.

The same commit repaired what taught the race. `service-orchestration` says a rule depending on rows other requests can write is never decided from a read, and shows the claim. `schema-dsql-constraints` describes the claim table. `04-backend-architecture.md` adds *A rule about rows another request can write is held by a key*. `/technical-validation` gained a required **E. Scale** category (`.claude/agents/technical-validator.md`), which asks what two concurrent requests do to every write path in the diff. The concurrent back-e2e cases open their connections first, through `openConnectionsForConcurrentRequests` in `apps/banana-rush/test/database-utils.ts` and `apps/last-loop-lepin/test/database-utils.ts`.

The siblings found on 2026-11-27 are now held by a key or a conditional write, in the commit adding the shared package:

- `startRematch` checked `game.rematchJoinCode !== null` and then created a game, so a host's double tap created two rematch games. It now runs `startRematchUnlessAnnounced`, whose first write is `UPDATE game SET rematch_join_code = … WHERE id = $1 AND rematch_join_code IS NULL`. The second tap matches no row and writes nothing.
- `joinGame` checked the status before seating, so a join that overlapped the host's start was seated in a started game. `seatPlayer` now claims the lobby first with `UPDATE game … WHERE status = 'lobby'`, and the start is `startGameInLobby`, the same condition. The join and the start write one row, so one of them goes second and sees the other.
- `reserveJoinCode` checked that a code was free and then inserted the game, so two games created at once could draw the same code. It is deleted. A code is the primary key of `join_code_claim`, inserted in the game's own transaction by `insertGameUnlessCodeTaken` and `startRematchUnlessAnnounced`, and released by `didCommitRound` in the transaction that finishes the game. `claimFreeJoinCode` draws again when the claim is lost.
- On Aurora DSQL the loser of each of these claims is not told "no row": its commit is aborted with `OC000` or `40001`. `banana-rush` had no answer to that, so a join that lost a seat to a simultaneous join was a 500 rather than the next free seat (inferred from the DSQL behaviour `docs/knowledge/a-race-test-must-prove-the-race-happened.md` records; not observed in Sentry). It now runs every claimed write under `retryOnConflictAbort`, which `skull-king` already used and both now import from `@borso/shared/persistence/database/conflict-abort`.
- `last-loop-lepin`'s `createEdition` and `createRunner` read the slug and then inserted. The primary key held, but the second of two simultaneous creates was a raw 500. The read is deleted: `didInsertEdition` and `didInsertRunner` insert with `onConflictDoNothing`, and no row back is the 409.
- `pragma`'s `bootstrapAuth` had the same 500 on a simultaneous second call. `didInsertInitialAppConfig` now refuses quietly. Its read stays as the fast path, because the route is public and the read spares an argon2 hash.

Left, with the reason:

- `pragma`'s `createCredentialForMember` reads the username and then inserts, with no key on the username. Only test seeds and scripts call it (`grep -rn createCredentialForMember apps/pragma`), so no two requests can reach it at once.
- `talos`'s `addRelationOperation` reads the last relation position and then inserts the next. Two simultaneous adds can share a position. Talos has one user, the operator, and the position only orders a list.
- No lint rule was added. The scan written to find these, a function that awaits a `find`, `list` or `get` and then an `insert` or `create`, matched 29 functions, and 22 were not races (measured by the session that wrote the fix). The rule is in `docs/standards/04-backend-architecture.md` instead, beside the claim primitives.

**Similar instances:** `grep -rn 'FollowsBlueprint service-orchestration' apps/*/api/src` lists the services marked with the shape (64, counted 2026-11-27).

Related entries: [`a-voided-punch-still-held-its-loop`](./a-voided-punch-still-held-its-loop.md), the other property the dropped partial index carried, and [`optimistic-reorder-reverted-by-stale-dsql-read`](./optimistic-reorder-reverted-by-stale-dsql-read.md), another read and write assumed to be one moment. DSQL's limits are in [`dsql-postgres-compat-gaps.md`](../knowledge/dsql-postgres-compat-gaps.md) §6 and §11.
