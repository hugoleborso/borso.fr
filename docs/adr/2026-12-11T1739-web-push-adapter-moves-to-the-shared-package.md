# ADR-2026-12-11T1739: The Web Push adapter moves to the shared package, and last-loop-lepin sends Web Push

- **Status:** proposed
- **Date:** 2026-12-11
- **Deciders:** hugoleborso
- **Tags:** edition-2027-registration-and-live, shared, notifications

## Context

The 2027 edition alerts people at several moments:
- shotgun opening, seat won, payment reminder and bib confirmed;
- each passage of a followed runner, sent to spectators who have no account.

`talos` and `pragma` already ship their own `web-push.adapter.ts` (measured: `rg -l web-push apps/*/api/src`). See ADR-2026-10-23T0932. A third app importing the same module meets the shared-package admission rule (`scripts/quality/check-shared-package-admission.ts`).

The operator chose Web Push over e-mail (spec Q.O.D. row 10, 2026-12-11). Amazon SNS cannot send Web Push; it supports ADM, APNs, Baidu, FCM and WNS only (docs.aws.amazon.com/sns/latest/dg/sns-mobile-application-as-subscriber.html).

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | A follower is told within seconds of a passage, at night, without an account | Delay from passage to notification |
| One copy of the code | author | medium | Three copies drift | Number of adapters in the repo |
| Reach on iPhone | author | medium | Many spectators use iPhones | iOS needs 16.4+ and a Home Screen install (webkit.org/blog/13878) |

## Decision

**Web Push with VAPID, through one adapter in `@borso/shared`.**
- The two existing adapters merge into one module that all three apps import.
- last-loop-lepin stores one subscription per device.
- It sends from the API when a passage, a seat change or a payment mark is recorded.

## Consequences

- `+` One adapter for three apps.
- `+` Followers need no account.
- `-` iPhone users must add the site to their Home Screen first. The site explains it when the bell is tapped.
- `-` A new secret, the VAPID key pair, per stage of last-loop-lepin.
- `~` talos and pragma change their import. Their behaviour must stay identical, and their existing adapter tests move with the module.

## Alternatives considered

### Option A — Web Push through a shared adapter (chosen)

- **Raised by:** author
- **Summary:** As in Decision.
- **Strengths:** near-instant; no account; one copy.
- **Costs:** the Home Screen step on iPhone; one secret.
- **Rationale:** the operator's choice, and the admission rule already holds.

### Option B — Web Push plus e-mail through SES (rejected)

- **Raised by:** author
- **Summary:** The runner's key messages also go by e-mail.
- **Strengths:** reaches runners who never allowed push.
- **Costs:** an SES identity and domain verification; a second channel to test.
- **Rejection rationale:** more infrastructure for messages the account screen already shows.
- **Operator's answer:** "Push web (Recommandé)", 2026-12-11.

### Option C — E-mail only (rejected)

- **Raised by:** author
- **Summary:** No push at all.
- **Strengths:** no Home Screen step.
- **Costs:** useless for live passages at night.
- **Rejection rationale:** fails the live use.
- **Operator's answer:** "Push web (Recommandé)", 2026-12-11.

## Scores

|   | Option A | Option B | Option C |
|---|---|---|---|
| Live alerts | ✓ seconds | ✓ seconds | ✗ minutes, in a mailbox |
| One copy | ✓ shared | ✓ shared plus SES | ✓ no adapter |
| iPhone reach | ✗ Home Screen step | ✓ e-mail fallback | ✓ e-mail |

## Implementation pointers

- Spec: docs/features/last-loop-lepin/edition-2027-registration-and-live/spec/spec.md (Q.O.D. row 10)
- Related ADRs: ADR-2026-10-23T0932 (pragma sends Web Push like talos)
