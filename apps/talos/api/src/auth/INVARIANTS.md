# Invariants of talos, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Passkey, session, push subscription

- The last passkey cannot be removed, so the owner cannot lock themselves out.

Held by: `api/src/auth/auth.controller.test.ts` › refuses to remove the last passkey
Held by: `api/src/auth/auth.core.test.ts` › keeps the last passkey, so the owner can still sign in
