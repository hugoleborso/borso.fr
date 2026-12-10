# Invariants of last-loop-lepin, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/last-loop-lepin/`.

## Admin session

- An expired admin session is refused and its cookie cleared.

Held by: `api/src/auth/auth.middleware.test.ts` › returns 401 + clears the cookie when the session has expired

- The admin cookie is never Strict, so an organiser who follows a link from a
  mail or a bookmark stays signed in.

Held by: `api/src/auth/auth.controller.test.ts` › returns 200 and sets the lastloop_admin cookie with SameSite=Lax on a correct PIN

- A change sent from another site, or with no origin, is refused, which closes
  what the looser cookie leaves open.

Held by: `api/src/auth/auth.middleware.test.ts` › rejects state-changing requests with a foreign Origin header (403)
Held by: `api/src/auth/auth.middleware.test.ts` › rejects state-changing requests with a missing Origin header (403)

- Login is refused as misconfigured while no PIN is stored.

Held by: `api/src/auth/auth.service.test.ts` › throws AuthDeniedError("misconfigured") when admin_credentials is empty

- After five failed logins from one address, the next are refused for five
  minutes, even when the attempts arrive at once or fake their address.

Held by: `api/src/auth/auth.service.test.ts` › throws AuthDeniedError("rate-limited") past 5 failures
Held by: `api/src/auth/auth.controller.test.ts` › counts concurrent attempts one by one rather than once
Held by: `api/src/auth/auth.controller.test.ts` › keeps the limit when every attempt forges a fresh X-Forwarded-For
