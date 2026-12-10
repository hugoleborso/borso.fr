# List concert sign-ups newest first

The operator asked to show the list of people signed up for a concert
from the most recent to the oldest.

## What a member sees

1. In a concert's "Public page" view, the card titled "Inscrits (N)"
   (English: "Signed up (N)") lists the most recent sign-up first and the
   oldest last.
2. The order follows `registered_at`, the moment the sign-up was stored.
   An answer a fan adds later does not move them in the list.

## Evidence

- `GET /api/concert-registrations/concerts/:sessionId/registrations`
  answers the registrations ordered by `registered_at` descending, held by
  the back-e2e test "lists the registrations of a concert newest first".
- The site renders the array in the order the API sends it
  (`ConcertRegistrationsCard.tsx`), so no front-end change is needed.

## Out of scope

- The prize draw picks at random and does not depend on the order.
- No other list in pragma changes order.
