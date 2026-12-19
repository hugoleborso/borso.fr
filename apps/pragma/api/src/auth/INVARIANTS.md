# Invariants of pragma, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Member credential

- A username is stored trimmed and lowercase, so a member signs in however
  they typed its case.
Held by: `credentials.repository.test.ts` › stores a new username trimmed and lowercase, so the member signs in as typed
- Changing a password signs that member out of every other browser.
Held by: `auth.controller.test.ts` › changes a password, keeps that member signed in here and drops their other browsers
- Recovering a password signs the member out everywhere else.
Held by: `auth.controller.test.ts` › drops the sessions the member had open elsewhere when they recover
- Deleting a member deletes their credential.
Held by: `credentials.repository.test.ts` › deletes a member credential with the member it belongs to
- A password a member held before the move to Better Auth still signs them in.
Held by: `auth.controller.test.ts` › signs in with a password hashed before the switch, under a username holding a dash
- A passkey a member registered before the move to Better Auth still signs
  them in.
Held by: `auth.controller.test.ts` › signs in with a passkey registered before the switch, ES256 and RS256 alike, and moves its counter
- Rotating the band password signs every member out.
Held by: `auth.controller.test.ts` › refuses rotate-password without a session and rotates it with one
