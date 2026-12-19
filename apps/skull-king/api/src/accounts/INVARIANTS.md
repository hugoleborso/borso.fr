# Invariants of skull-king, in `api/src/accounts`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/skull-king/`.

## Account

- An account is created only together with its first passkey, so a passkey
  that cannot be stored leaves no account behind.
Held by: `accounts.controller.test.ts` › creates no account when its first passkey cannot be stored

## Passkey

- A passkey registered before the move to Better Auth still signs in, and its
  counter still rises.
Held by: `accounts.controller.test.ts` › signs in with a %s passkey registered before the switch, and its counter rises

## Session

- A session cookie signed before the move to Better Auth reads as a guest, so
  nobody carries a session across the move.
Held by: `accounts.controller.test.ts` › reads a session cookie signed before the switch as a guest

- Two first sign-ins at the same instant agree on one signing secret, so
  neither session is lost.
Held by: `../../packages/shared/account-handling/signing-secret.repository.test.ts` › claims again after a write conflict with a concurrent first claim
