# ADR-2026-12-22T0108: Games are fetched by the browser and stay on the device

- **Status:** proposed
- **Date:** 2026-12-22
- **Deciders:** the agent, delegated by hugoleborso
- **Tags:** coach, borsouvertures, external-service

## Context

The coach reads the operator's games to find his blunders, his openings and his tilt ([spec](../features/borsouvertures/coach/spec/spec.md)). Chess.com and Lichess publish a player's games on public endpoints that need no key. Chess.com answered 403 to a fast series of 13 monthly archives and asked for a much lower rate (measured on 2026-12-22). It answers `access-control-allow-origin: *` on the player endpoint (measured the same day), and Lichess does on its API (measured). The question is who reads them and where they live.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | He asked to fetch all his games from Chess.com or Lichess. | Games listed after an import |
| Respects the sites' limits | author | high | One refusal stops every import from that address. | Requests in flight at once, and the gap between two |
| No recurring job | operator | high | CLAUDE.md refuses a job he did not order. | Scheduled rules added |
| Running cost | author | medium | Stockfish on a server is paid per game. | AWS resources added |

## Decision

**The browser fetches, stores and analyses.** One adapter per site asks for one month or one page at a time, waits between requests, and stops on the first refusal. Games and analyses live in two IndexedDB databases. The vendored Stockfish worker reads them on the device.

## Consequences

- `+` No AWS resource, no key and no job. The app keeps working without an account.
- `+` The requests come from the reader's own address, one reader at a time.
- `-` Each device imports and analyses for itself. A blunder card answered on the phone is skipped on a laptop that lacks the game.
- `-` The coach learns about a new game only when the app is open, so it cannot warn him during a losing run on another app.
- `-` An analysis costs battery on a phone.
- `~` A change of either site's format stops the import, reported as `GameImportFailedError`.

## Alternatives considered

### Option A — the browser does it all (chosen)

- **Raised by:** author
- **Summary:** as in the Decision.
- **Strengths:**
  - meets the ask with no server change
  - Stockfish already runs there (ADR-2026-11-13T0003)
- **Costs:**
  - one import per device
- **Rationale:** it meets the three high criteria.

### Option B — the API fetches and stores (rejected)

- **Raised by:** author
- **Summary:** a route reads the sites, a table keeps the games.
- **Strengths:** one import for every device, and a base for a notification.
- **Costs:** a table, an outbound call from a shared AWS address, and a scheduled job for any warning.
- **Rejection rationale:** it loses on the recurring job as soon as it brings its real benefit. It becomes right if the operator orders notifications.

### Option C — do nothing (rejected)

- **Raised by:** author
- **Summary:** the coach works from training answers only.
- **Strengths:** no external service.
- **Costs:** no game rating, no blunder card and no tilt advice.
- **Rejection rationale:** the operator asked for his games.

## Scores

|             | Option A | Option B | Option C |
|---|---|---|---|
| Changes the app for its users | ✓ his games feed the coach | ✓ his games feed the coach | ✗ no games |
| Respects the sites' limits | ✓ one request at a time per reader | ✗ one shared address for everyone | ✓ no request |
| No recurring job | ✓ none | ✗ needed for a warning | ✓ none |
| Running cost | ✓ none | ✗ a table and compute | ✓ none |

## Implementation pointers

- Spec: `docs/features/borsouvertures/coach/spec/spec.md`
- Plan: `docs/features/borsouvertures/coach/plan/plan.md`, slice Games
- Files: `apps/borsouvertures/site/src/games/`
- Related ADRs: ADR-2026-11-13T0003 (builds on), ADR-2026-12-22T0107
