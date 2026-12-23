# ADR-2026-12-20T0957: An Archipel game is a public map seed plus an append-only log of server-drawn actions, with a snapshot at the current revision

- **Status:** accepted
- **Date:** 2026-12-20
- **Deciders:** hugoleborso
- **Tags:** archipel-core-game, data, game-engine

## Context

Archipel is a hex-board settling and trading game for 2 to 6 players, played on phones (`docs/features/archipel/core-game/spec/spec.md`). The operator asked that a finished game be kept with its history, its leaderboard and a move-by-move replay (spec Q.O.D., 2026-12-19). Dice fairness is the first complaint in the public reviews of the game it replaces (`docs/features/archipel/core-game/spec/research.md`). The game holds hidden information: each seat's hand, the development card deck, and the hidden tiles of the sea expansion. Bots, replay, the API and the tests must all agree on what a rule does. The store is Aurora DSQL, which aborts a transaction that loses an optimistic concurrency race and has no foreign keys and no `jsonb` (`docs/knowledge/dsql-postgres-compat-gaps.md`). In rush mode every seat acts at once, so several writes reach one game in the same instant. The question is how a game's state and its random draws are stored.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A player replays a finished game move by move, and sees the exact board of any revision | A replay of a played game folds back to the stored final snapshot, in a back-e2e test |
| Nobody can predict or recompute a draw | author | high | Dice fairness leads the reviews of Colonist.io, and a hand known in advance breaks the game | Two games with the same map seed and different draws diverge, in a core test. A review grep finds no `Math.random` or seeded generator under `api/src/play` |
| A production failure replays from stored data | author | medium | The zero-defect strategy reports an `IllegalStateError` with the game code and revision, so the failing step must be reproducible from what is stored | A core test rebuilds the state before the failing record and reapplies it |
| One write per action under concurrency | author | medium | Rush serializes every seat on one game row, and DSQL aborts the loser of a race | Database spans in the wide event show one transaction of one read, one insert and one update per action (plan prototype P3) |

## Decision

**A game is a public map seed plus an append-only action log, reduced by pure rules, with a snapshot stored at the current revision.** The map seed shapes only the public board. Every dice roll, card draw, steal and hidden tile is drawn by the server with `node:crypto` at the moment the action is applied, and the drawn outcome is written into that action's record. `reduceAll(initialState(settings, mapSeed), records)` gives the state at any revision, and the `game` row stores the snapshot at the current one for fast reads. This option alone gives an exact replay, an auditable dice history, and draws nobody can compute ahead of time.

## Consequences

- `+` Replay is exact. Folding the records reproduces every revision, and a test asserts that the fold equals the stored snapshot.
- `+` Every roll is in the log, so the dice histogram and any dispute about dice read stored facts.
- `+` Bots, replay, the API and the tests call the same reducer, so a rule is written and tested once.
- `+` An `IllegalStateError` carries the game code and revision, so the log replays the exact failure.
- `-` A hidden hand or a hidden tile must never leave the server. `buildSeatView` is the only function that turns state into a payload, and a leak there exposes the whole game. The plan's risk register rates it high.
- `-` Every action of a game writes the same `game` row, so in rush all seats contend on it. Each action is one transaction, re-read and re-validated on a DSQL conflict abort, retried by `retryOnConflictAbort` up to `MAXIMUM_SEATS - 1` times, then refused when it is no longer legal. Conflict aborts grow with six seats and three bots, and how much is unknown until prototype P3 measures it.
- `-` The snapshot and the log are two copies of one truth. A bug that writes one without the other makes them disagree, and only the fold-equals-snapshot test catches it.
- `~` A finished game's replay sends every record. Its size, and the size of a snapshot against the DSQL row limit, are unknown until measured, so a core test serializes the worst case under a named constant.
- `~` The choice to draw outcomes on the server, rather than from one secret seed, was taken as a default by the main session on 2026-12-20 and recorded in the spec, open to the operator's veto.

## Alternatives considered

### Option A. Public map seed, log of server-drawn outcomes, snapshot at the current revision (chosen)

- **Raised by:** author
- **Summary:** as in *Decision*. The spec's Q.O.D. row "How is a game stored?" chose a seeded log plus a snapshot. The plan's open question "Where do dice and card draws come from?" settled that the seed shapes only the map and that draws are server outcomes stored in each record.
- **Strengths:**
  - Replay and audit come from the log alone.
  - A client holding the public map seed learns nothing about the next roll.
  - Pure rules stay pure, because the reducer reads the drawn outcome from the record and never draws.
- **Costs:**
  - One extra `outcome` column per record, and the discipline that no rule draws on its own.
  - One snapshot write per action besides the record insert.
- **Rationale:** it is the only option that meets all four criteria.

### Option B. Mutable game state only (rejected)

- **Raised by:** author
- **Summary:** the `game` row holds the current state, and each action overwrites it. This is the do-nothing shape, what banana-rush and skull-king already do with a revision per game. The game still plays, still refuses stale actions by revision, and still hides hands through a view.
- **Strengths:**
  - One row, one update, the smallest write.
  - The repository already has this shape.
- **Costs:**
  - No replay, which the operator asked for.
  - No audit of dice. A dispute over a roll has nothing to read.
- **Rejection rationale:** it loses on the operator's replay criterion. No reweighting saves it, because replay is a product decision, not a weight.

### Option C. Action log reduced from one secret seed for every draw (rejected)

- **Raised by:** author
- **Summary:** the game stores one secret seed. A seeded generator draws every roll, card and hidden tile from it, so the log holds only the players' choices.
- **Strengths:**
  - The log is smaller, with no outcome per record.
  - Replay is still exact once the seed is known.
- **Costs:**
  - Replay needs the seed, so it must be revealed at the end of a game. Anyone who learns it, during the game by a leak or after by replay, recomputes every hand and every future roll from that point.
  - A seed that leaks mid-game breaks every remaining draw at once.
- **Rejection rationale:** it loses on "nobody can predict or recompute a draw". Reweighting would not flip it while fairness stays high.

### Option D. Action log only, no snapshot (rejected)

- **Raised by:** author
- **Summary:** the spec's Q.O.D. listed it. Every read folds the whole log from revision 0.
- **Strengths:**
  - One truth, no copy to drift.
- **Costs:**
  - Every action, push and GET reduces the full log. A late game holds hundreds of records (inferred from the rules, not measured), and the cost grows with each one inside a Lambda run capped at 10 seconds (`DEFAULT_TIMEOUT_SECONDS` in `infra/cdk/src/constructs/lambda-api.ts`).
- **Rejection rationale:** it loses on one write per action under concurrency, because the fold runs inside the transaction that every rush seat contends on, and a longer transaction loses more DSQL races.

## Scores

|             | Option A | Option B | Option C | Option D |
|---|---|---|---|---|
| Does it change the app for its users | ✓ exact replay | ✗ no replay | ✓ exact replay | ✓ exact replay |
| Nobody can predict or recompute a draw | ✓ draws exist only once made | ✓ draws not stored, not predictable | ✗ the seed recomputes every draw | ✓ if outcomes are stored as in A |
| A production failure replays from stored data | ✓ the records before the failure rebuild it | ✗ only the state after the last write is kept | ✓ seed plus choices rebuild it | ✓ the records rebuild it |
| One write per action under concurrency | ✓ one read, one insert, one update | ✓ one update | ✓ one read, one insert, one update | ✗ full fold inside each transaction |

## Implementation pointers

- Spec: `docs/features/archipel/core-game/spec/spec.md` (Q.O.D. "How is a game stored?" and "Rules the plan had to settle")
- Plan: `docs/features/archipel/core-game/plan/plan.md` (data shapes `ActionRecord` and `RandomOutcome`, rows "Q.O.D. storage", "Q.O.D. dice", "Q.O.D. rush, first build wins", risk register rows on seed recovery, hidden information and the serialized game row)
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/archipel/domain/reduce.core.ts`, `apps/archipel/domain/views/`, `apps/archipel/api/src/play/random-outcome.adapter.ts`, `packages/shared/persistence/database/conflict-abort.core.ts`, `apps/skull-king/api/src/games/games.service.ts` (the retry shape copied)
- Related ADRs: ADR-2026-12-20T0958 (who triggers the clock records this log holds), ADR-2026-12-20T1000 (bots read a seat view built from this state)
