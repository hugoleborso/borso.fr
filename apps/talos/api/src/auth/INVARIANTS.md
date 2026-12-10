# Invariants of talos, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Passkey, session, push subscription

- The last passkey cannot be removed, so the owner cannot lock themselves out.

Held by: `auth.core.test.ts` › keeps the last passkey, so the owner can still sign in
