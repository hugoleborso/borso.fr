# Invariants of skull-king, in `api/src/accounts`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/skull-king/`.

## Account

- An account is created only together with its first passkey, so a passkey
  that cannot be stored leaves no account behind.
Held by: `accounts.controller.test.ts` › creates no account when its first passkey cannot be stored

## Session

- Two first sign-ins at the same instant agree on one session key, so
  neither session is lost.
Held by: `accounts.controller.test.ts` › keeps one session key when the first two sign-ins write it at the same instant
