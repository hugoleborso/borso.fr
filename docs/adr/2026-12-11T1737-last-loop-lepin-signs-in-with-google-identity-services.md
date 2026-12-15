# ADR-2026-12-11T1737: last-loop-lepin signs everyone in with Google Identity Services, checked by its own API

- **Status:** proposed
- **Date:** 2026-12-11
- **Deciders:** hugoleborso
- **Tags:** edition-2027-registration-and-live, auth

## Context

The 2027 edition needs accounts for the first time.
- Runners win a bib, pay, sign a waiver and punch their own loop.
- Organisers mark payments and correct punches.
- Today the only role is an admin holding a shared PIN (`auth.service.ts:54-60`), and runners have no account.
- The operator asked for Google sign-in on the approved canvas and chose it in the spec (Q.O.D. row 5, 2026-12-11).
- The other apps in this repository use passkeys; none signs in with Google (measured: `rg simplewebauthn apps/*/package.json`).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A runner signs in with one tap, during a shotgun where seconds count | Screens from the button to signed in |
| Infrastructure added | author | medium | One person runs the whole repository | AWS resources added to the stack |
| Room for other providers later | author | low | Apple or e-mail sign-in may be wanted one day | Work needed to add one |

## Decision

**Google Identity Services, with the ID token checked by our API.** The site shows Google's button. The API verifies the token with `google-auth-library`: signature, `aud`, `iss` and `exp`, with `sub` as the account key. The API then sets its own httpOnly session cookie, the way `admin_sessions` works today. It wins on the user's path (no redirect) and adds no AWS resource.

## Consequences

- `+` A runner signs in without leaving the page.
- `+` Sessions stay in the app's database, so there is one session model for runners and organisers.
- `-` A new dependency, `google-auth-library`, and a Google Cloud OAuth client to create per stage. Each stage's origin must be listed on that client.
- `-` A second provider would need its own token check, where Cognito would add it by configuration.
- `~` Previews need an OAuth client that allows their origins. Otherwise sign-in is exercised locally only, with a test-only token verifier.

## Alternatives considered

### Option A — Google Identity Services, checked by our API (chosen)

- **Raised by:** author
- **Summary:** As in Decision.
- **Strengths:** one tap; no AWS resource; reuses the session table pattern.
- **Costs:** one dependency and one OAuth client per stage.
- **Rationale:** best on the highest-weight criterion.

### Option B — Cognito hosted UI with Google federation (rejected)

- **Raised by:** author
- **Summary:** Cognito holds the users. Its hosted page redirects to Google, then back with Cognito tokens.
- **Strengths:**
  - other providers by configuration;
  - 10,000 monthly active users free on Lite and Essentials (aws.amazon.com/cognito/pricing).
- **Costs:** an extra page and redirect; a user pool and a domain in the stack.
- **Rejection rationale:** it loses on the user's path and on infrastructure. A future need for many providers would flip it.
- **Operator's answer:** "Google direct (Recommandé)", 2026-12-11.

## Scores

|   | Option A | Option B |
|---|---|---|
| User path | ✓ one tap, no redirect | ✗ extra page and redirect |
| Infrastructure | ✓ none | ✗ user pool and domain |
| Other providers | ✗ code per provider | ✓ configuration |

## Implementation pointers

- Spec: docs/features/last-loop-lepin/edition-2027-registration-and-live/spec/spec.md (Q.O.D. rows 5 and 6)
- Plan: docs/features/last-loop-lepin/edition-2027-registration-and-live/plan/plan.md
- Related ADRs: ADR-2026-12-11T1738 (organisers sign in with Google only)
