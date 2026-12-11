# Invariants of last-loop-lepin, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Account

- A Google ID token opens no session when Google signed it for another client.
Held by: `auth.service.test.ts` › refuses a token issued for another client id

- A Google ID token opens no session when it comes from an issuer other than Google.
Held by: `auth.service.test.ts` › refuses a token from another issuer

- A Google ID token opens no session once it has expired.
Held by: `auth.service.test.ts` › refuses an expired token

- A Google ID token whose signature does not match its claims is refused.
Held by: `google-identity.adapter.test.ts` › refuses a token whose signature was tampered with

- An account whose email Google has not verified is refused.
Held by: `auth.service.test.ts` › refuses an account whose email Google has not verified

- One Google subject is one account, and a later sign-in refreshes its email and name.
Held by: `auth.repository.test.ts` › keeps one account per Google subject and refreshes its email and name

## Account session

- A session lasts 30 days and its cookie is httpOnly and SameSite=Lax.
Held by: `auth.controller.test.ts` › POST /google sets a 30-day httpOnly SameSite=Lax cookie and answers the account

- An expired or unknown session reads as signed out, and the cookie is cleared.
Held by: `auth.middleware.test.ts` › returns 401 and clears the cookie when the session has expired

- Signing out deletes the session row.
Held by: `auth.controller.test.ts` › POST /logout deletes the session and clears the cookie

- A state-changing request from another origin is refused.
Held by: `auth.middleware.test.ts` › rejects a state-changing request with a foreign Origin header (403)

## Organiser

- An account is an organiser when its email, in any case, is on the bootstrap organiser
  list the stack sets.
Held by: `auth.service.test.ts` › makes an organiser of an email listed in the bootstrap variable, whatever its case

- An account is an organiser when its email is on an edition's organiser list.
Held by: `auth.service.test.ts` › makes an organiser of an email listed in an edition settings row

- The role is read again at every request, so removing an email takes effect at once.
Held by: `auth.service.test.ts` › re-reads the organiser role on every request

- A signed-in account that is not an organiser is refused the admin routes.
Held by: `auth.middleware.test.ts` › refuses a signed-in account that is not an organiser with 403
