# Invariants of mois-des-darons, in `api/src/oauth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Assistant

- An unknown assistant, or one that asks for an address it did not register, gets
  a 400 and is redirected nowhere.
Held by: `oauth.controller.test.ts` › is never redirected when it is unknown or asks for an address it did not register

## Assistant grant

- The member is asked on every connection, even one they allowed before, and has
  ten minutes to answer, sign-up included.
Held by: `oauth.controller.test.ts` › is asked at the root of the site, with ten minutes to sign up first
- An access token opens nothing without the consent it came from, so a
  disconnection also ends a code given before it.
Held by: `bearer-session.middleware.test.ts` › opens nothing when its code was given before the disconnection and spent after
- A new password from an admin ends every grant of the member and their unused
  codes, in the transaction that ends their sessions.
Held by: `bearer-session.middleware.test.ts` › ends with every other access when an admin gives the member a new password
- A member reads and ends their own grants only.
Held by: `oauth.controller.test.ts` › are disconnected one by one, by their member only
- A code buys one grant, even in two exchanges at once.
Held by: `oauth.controller.test.ts` › are given to one of two exchanges of one code, with no server error
- A code and a token are stored only as hashes.
Held by: `oauth.controller.test.ts` › are bought once with a code, and stored only as hashes
- A refresh token that comes back more than two seconds after its renewal ends
  the grant.
Held by: `oauth.controller.test.ts` › all end when an old refresh token comes back after those two seconds
- Grants and tokens live in real time, which the test clock does not move.
Held by: `oauth.controller.test.ts` › are listed to that member alone, whatever the test clock says
