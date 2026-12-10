# Invariants of last-loop-lepin, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/last-loop-lepin/`.

## Admin session

- After five failed logins from one address, the next are refused, even when the
  attempts arrive at once.
Held by: `auth.controller.test.ts` › counts concurrent attempts one by one rather than once
