# Invariants of talos, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Passkey, session, push subscription

- At least one passkey always remains, even when the last two are removed at
  once.
Held by: `auth.controller.test.ts` › keeps one passkey when the last two are removed at once
- A passkey registered before the move to Better Auth still signs the owner
  in, ES256 and RS256 alike, and its counter keeps rising.
Held by: `auth.controller.test.ts` › signs in with a %s passkey registered before the switch, and its counter rises
