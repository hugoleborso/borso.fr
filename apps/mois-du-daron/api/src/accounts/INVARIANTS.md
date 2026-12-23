# Invariants of mois-du-daron, in `api/src/accounts`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-du-daron/`.

## Pseudo

- One pseudo belongs to one account, whatever the case and the way its accents
  are typed, and four sign-ups at once give it to one of them.
Held by: `accounts.controller.test.ts` › gives a pseudo asked four times at once to one account
- A sign-in that fails gives one answer, so nobody learns which pseudos exist.
Held by: `accounts.controller.test.ts` › gives one answer to a wrong password, an unknown pseudo and an impossible one

## Member

- A sign-up can set the goal and never the admin right.
Held by: `account-handling.adapter.test.ts` › lets a sign-up set the goal, and never the admin right or the photo
- Signing out ends the session on the server, so a copied cookie opens nothing.
Held by: `accounts.controller.test.ts` › ends the session on the server too, so a kept cookie opens nothing

## Attempt budget

- Signing in and signing up each count the requests of one client address in a
  window of real time, which the test clock does not move.
Held by: `accounts.controller.test.ts` › refuses the 11th attempt of one address, even with the right password and a moved clock
