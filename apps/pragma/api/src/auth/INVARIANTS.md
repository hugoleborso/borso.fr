# Invariants of pragma, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Member credential

- A username is stored trimmed and lowercase, so a member signs in however
  they typed its case.

Held by: `api/src/auth/credentials.schema.test.ts` › lowercases and trims a username
Held by: `api/src/auth/auth.controller.test.ts` › reads a username back through the same trimming the sign-in form applies

- No route creates an account, so only the operator can add a member.

Held by: `api/src/auth/auth.controller.test.ts` › no longer serves the enrolment endpoints

- Changing a password signs that member out of every other browser, keeps
  them signed in on this one, and leaves other members signed in.

Held by: `api/src/auth/auth.controller.test.ts` › changes a password, keeps that member signed in here and drops their other browsers
Held by: `api/src/auth/auth.controller.test.ts` › leaves another member signed in when one member changes their password

- A member who forgot their password recovers it with the band password, and
  that signs them out everywhere else.

Held by: `api/src/auth/auth.controller.test.ts` › replaces a forgotten password with the band password and signs the member in
Held by: `api/src/auth/auth.controller.test.ts` › drops the sessions the member had open elsewhere when they recover

- Recovery answers a wrong band password and an unknown username alike, and
  closes after three failures from one address, whatever forwarding header
  it carries.

Held by: `api/src/auth/auth.controller.test.ts` › answers a wrong band password and an unknown username identically
Held by: `api/src/auth/auth.controller.test.ts` › closes the recovery door after three failures from one address
Held by: `api/src/auth/auth.controller.test.ts` › keeps the recovery door closed when each try forges a new X-Forwarded-For

- Deleting a member deletes their credential.

Held by: `api/src/auth/credentials.repository.test.ts` › deletes a member credential with the member it belongs to

## Passkey

- A password recovery keeps every passkey of the member.

Held by: `api/src/auth/auth.controller.test.ts` › keeps the member passkeys alive through a recovery

- A member renames only their own passkeys. Another member's passkey answers
  not found and stays as it was.

Held by: `api/src/me/me.controller.test.ts` › answers 404 for a passkey of another member and leaves it as it was

## Sign-in session

- Every route needs a signed-in member, except sign-in, recovery and the
  audience's public routes.

Held by: `api/src/auth/auth.controller.test.ts` › gates a protected route on the member session cookie
Held by: `api/src/audience/audience.controller.test.ts` › answers every public route without a session cookie and gates the two band routes

- A cookie that is tampered with, signed with another key or expired is
  refused.

Held by: `api/src/auth/session-cookie.utils.test.ts` › rejects a cookie with a tampered payload
Held by: `api/src/auth/session-cookie.utils.test.ts` › rejects a cookie signed with a different key
Held by: `api/src/auth/session-cookie.utils.test.ts` › rejects an expired cookie

- A session, or an assistant's access token, issued before the member's
  password changed stops working.

Held by: `api/src/auth/member-session.core.test.ts` › refuses a session issued before the password changed
Held by: `api/src/oauth/token.core.test.ts` › refuses a token issued before a password change

- Only a signed-in member rotates the band password, and rotating it signs
  every member out.

Held by: `api/src/auth/auth.controller.test.ts` › refuses rotate-password without a session and rotates it with one

- Sign-in allows five attempts in fifteen minutes per address, counted across
  servers, and a forged forwarding header does not reset the count.

Held by: `api/src/auth/auth.controller.test.ts` › rate-limits after 5 attempts in 15 min on the same ip
Held by: `api/src/auth/auth.controller.test.ts` › keeps the sign-in limit when every attempt forges a fresh X-Forwarded-For
Held by: `api/src/auth/auth.controller.test.ts` › counts sign-in attempts across Lambda instances, because the buckets live in the database
