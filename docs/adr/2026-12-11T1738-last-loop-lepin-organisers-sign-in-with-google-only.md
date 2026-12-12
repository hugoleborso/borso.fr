# ADR-2026-12-11T1738: last-loop-lepin organisers sign in with Google only, and the shared PIN goes

- **Status:** proposed
- **Date:** 2026-12-11
- **Deciders:** hugoleborso
- **Tags:** edition-2027-registration-and-live, auth

## Context

Today the admin is opened with one shared PIN.
- The PIN is checked against a scrypt hash in `admin_credentials`.
- Logins are rate-limited through `auth_attempts` (`auth.service.ts:31-60`).
- Nobody can tell which organiser did what.

With Google accounts arriving for runners (ADR-2026-12-11T1737), organisers can use the same sign-in. In 2027 organisers mark payments, which handles money, and correct punches. The operator chose "Tout en Google" (spec Q.O.D. row 6, 2026-12-11).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | Volunteers who punch need an account | Who can open the admin |
| Knowing who did an action | author | high | Marking a bib paid moves money | Each admin write records an account |
| Code and secrets kept | author | medium | Less to maintain | Tables and endpoints removed |

## Decision

**Google accounts listed as organisers, and no PIN.**
- The edition config holds the organisers' Google emails.
- Every admin route checks that the session's account is one of them.
- Admin writes record the account.
- `admin_credentials`, `auth_attempts`, the PIN endpoint and the PIN form are removed.

## Consequences

- `+` Every payment mark, punch and correction names its author.
- `+` One sign-in and one session model, with two tables and one endpoint less.
- `-` A volunteer without a Google account cannot punch. The organisers add each volunteer's email before race day.
- `-` A Google outage locks the admin out during the race. There is no fallback PIN.
- `~` The first organiser is seeded in a migration or through the config, because no one can sign in to add them otherwise.

## Alternatives considered

### Option A — Google only (chosen)

- **Raised by:** operator
- **Summary:** As in Decision.
- **Strengths:** full attribution; less code.
- **Costs:** every volunteer needs a Google account; no fallback.
- **Rationale:** the operator's choice. It wins on attribution.

### Option B — Google for organisers, PIN kept for punching devices (rejected)

- **Raised by:** author
- **Summary:** A shared PIN opens only the punching screen on a lent phone.
- **Strengths:** a volunteer with no account can punch; a fallback exists.
- **Costs:** two auth paths; punches by PIN are anonymous.
- **Rejection rationale:** it loses on attribution and code size.
- **Operator's answer:** "Tout en Google", 2026-12-11.

### Option C — Keep the shared PIN alone (rejected)

- **Raised by:** author
- **Summary:** Today's model.
- **Strengths:** no change.
- **Costs:** no attribution on payment marks.
- **Rejection rationale:** fails attribution.
- **Operator's answer:** "Tout en Google", 2026-12-11.

## Scores

|   | Option A | Option B | Option C |
|---|---|---|---|
| Volunteer access | ✗ Google account needed | ✓ PIN phone | ✓ PIN |
| Attribution | ✓ every write | ✗ PIN punches anonymous | ✗ none |
| Code kept | ✓ two tables removed | ✗ two auth paths | ✓ no change |

## Implementation pointers

- Spec: docs/features/last-loop-lepin/edition-2027-registration-and-live/spec/spec.md (Q.O.D. row 6)
- Related ADRs: ADR-2026-12-11T1737
