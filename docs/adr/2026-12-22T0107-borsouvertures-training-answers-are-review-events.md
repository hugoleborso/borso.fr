# ADR-2026-12-22T0107: Every training answer is a review event with a new card kind

- **Status:** proposed
- **Date:** 2026-12-22
- **Deciders:** the agent, delegated by hugoleborso
- **Tags:** coach, borsouvertures, data

## Context

The coach adds problems, endgames, position types, strategy, words, vision and replayed blunders to the opening cards ([spec](../features/borsouvertures/coach/spec/spec.md)). Each answer has to feed a rating, points, a flame and a daily mission, and follow the operator from his phone to his laptop. The app already stores one immutable event per answer and merges the logs of two devices by id (ADR-2026-11-13T0000). The question is where the new answers go.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | He asked for a followed progression, points and flames. | His flame and points are equal on two signed-in devices |
| Works offline | operator | high | He trains on the metro (PRODUCT.md). | A session with the network off keeps its answers |
| One truth for progress | author | high | Two stores can disagree on the flame. | The number of stores a flame reads |
| Cost of a new drill | author | medium | Seven skills arrive at once and more may follow. | Files touched in the API to add one |

## Decision

**New card kinds in the review event log.** `CardKind` gains `tactic`, `endgame`, `pattern`, `strategy`, `word`, `vision`, `reflex`, `blunder` and `game`. The skill of an answer is read from its card id. Ratings, points, levels, the flame and the missions are replayed from the log and never stored.

## Consequences

- `+` No table, no migration and no new route. Sync works for the new answers as it does for the old ones.
- `+` The scheduler already replays any card id, so a missed problem returns on its due day.
- `-` A card id is permanent. Renaming a content id orphans its answers.
- `-` An event holds only recalled or missed, so the time taken and the wrong answer given are not kept.
- `-` Changing a rating or points formula rewrites the past.
- `~` A device on an older version drops the kinds it does not know until it updates, and pulls them again only from a fresh cursor.

## Alternatives considered

### Option A — new card kinds in the event log (chosen)

- **Raised by:** author
- **Summary:** as in the Decision.
- **Strengths:**
  - one store, already synced and already offline
  - a drill is a content file and a provider in the site
- **Costs:**
  - no detail beyond the outcome
- **Rationale:** it wins on the three high criteria and costs nothing in the API but a parser.

### Option B — a `training_answer` table (rejected)

- **Raised by:** author
- **Summary:** a richer event with the time taken and the answer given, in its own table and its own sync stream.
- **Strengths:** detail for later analysis.
- **Costs:** a table, a migration, a route, a store and a third sync stream. The flame would read two logs.
- **Rejection rationale:** it loses on one truth and on the cost of a drill. It becomes right if the coach needs the time taken.

### Option C — do nothing (rejected)

- **Raised by:** author
- **Summary:** the drills run and keep nothing.
- **Strengths:** no change to the data.
- **Costs:** no rating, no points and no return of a missed card.
- **Rejection rationale:** the operator asked for a followed progression.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Changes the app for its users | ✓ progress follows him | ✓ progress follows him | ✗ nothing is kept |
| Works offline | ✓ the log is local first | ✓ with a second local store | ✓ nothing to store |
| One truth for progress | ✓ one log | ✗ two logs | ✗ none |
| Cost of a new drill | ✓ no API file | ✗ a second stream to keep | ✓ none |

## Implementation pointers

- Spec: `docs/features/borsouvertures/coach/spec/spec.md`
- Plan: `docs/features/borsouvertures/coach/plan/plan.md`, slice Foundation
- Files: `apps/borsouvertures/domain/review-event.core.ts`
- Related ADRs: ADR-2026-11-13T0000 (builds on), ADR-2026-11-13T0001
