# ADR-2026-12-11T1740: last-loop-lepin bibs are paid by bank transfer or Wero, behind a payment-method seam

- **Status:** accepted
- **Date:** 2026-12-11
- **Deciders:** hugoleborso
- **Tags:** edition-2027-registration-and-live, payment

## Context

The organisers are private individuals with no association (operator, 2026-12-11).
- That closes HelloAsso, Mollie, Lydia Pro and selling through PayPal. Each needs a registered entity, per their eligibility pages read on 2026-12-11.
- Stripe accepts an `individual` account in France, at 1.5 % + 0.25 € per standard EEA card (stripe.com/fr/pricing). Whether it asks a French individual for a SIRET is unknown.
- The operator chose "virement / Wero, rend ça facile" while the team keeps thinking (spec Q.O.D. row 1, 2026-12-11).
- About 50 bibs a year.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Does it change the app for its users | operator | high | Paying must be easy for the runner | Steps from seat won to payment sent |
| Open to private individuals | operator | high | There is no association | Provider eligibility |
| Cost per bib | author | medium | Small budget | € per bib from cited fees |
| Switching later | author | medium | The team may move to Stripe | Code touched to add a provider |

## Decision

**Bank transfer or Wero, behind a payment-method seam.**
- Each shotgun request carries a payment status, an amount, a unique reference and a deadline of 72 h.
- The payment screen shows the IBAN, the reference and the Wero number, each with a copy button.
- An organiser marks the request paid in the admin.
- The shotgun and the bib status read only the payment status, never provider fields. A card provider can be added as a second method later.

## Consequences

- `+` 0 € in fees, and no third-party account to open.
- `+` Adding Stripe later touches the payment module only.
- `-` An organiser checks the bank account and marks each payment by hand. Refunds are manual transfers.
- `-` A seat waits up to 72 h for its payment, so the waitlist moves slower than with a card.
- `~` The IBAN and Wero number live in the edition config and are shown only to a runner holding a seat.

## Alternatives considered

### Option A — Transfer or Wero behind a seam (chosen)

- **Raised by:** operator
- **Summary:** As in Decision.
- **Strengths:** free; open to individuals.
- **Costs:** manual checks and refunds.
- **Rationale:** the operator's choice.

### Option B — Stripe Checkout Sessions with a webhook (rejected)

- **Raised by:** author
- **Summary:** A hosted card page, a webhook confirming payment, refunds through the API.
- **Strengths:** automatic confirmation; Apple Pay and Google Pay.
- **Costs:** 0.70 € per 30 € bib; 20 € per dispute; two secrets; a session cannot expire before 30 min (docs.stripe.com).
- **Rejection rationale:** the operator prefers no fees and no provider while the team keeps thinking. The seam keeps it one step away.
- **Operator's answer:** "Par sur virement / wero, rend ça facile", 2026-12-11.

### Option C — Create an association and use HelloAsso (rejected)

- **Raised by:** author
- **Summary:** 0 € to the organiser, funded by a tip proposed to the runner.
- **Strengths:** free; the association carries insurance and liability.
- **Costs:** creating and running an association.
- **Rejection rationale:** there is no association.
- **Operator's answer:** "C'est un évènement indépendant, pas organisé par une asso", 2026-12-11.

## Scores

|   | Option A | Option B | Option C |
|---|---|---|---|
| Easy for the runner | ✗ copy and transfer | ✓ card in one page | ✓ card in one page |
| Open to individuals | ✓ | ✓ `individual` account | ✗ association only |
| Cost per bib | ✓ 0 € | ✗ 0.70 € | ✓ 0 € |
| Switching later | ✓ seam | ✓ seam | ✗ provider-bound |

## Implementation pointers

- Spec: docs/features/last-loop-lepin/edition-2027-registration-and-live/spec/spec.md (Q.O.D. rows 1 and 2)
