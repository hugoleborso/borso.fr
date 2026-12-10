# Invariants of skull-king, in `api/src/accounts`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/skull-king/`.

## Account

- An account is created by registering a passkey, which signs it in at once.

Held by: `accounts.controller.test.ts` › creates an account with a passkey and signs it in with a lasting, cross-site cookie

- An account never gates a game. A guest creates one without any account.

Held by: `accounts.controller.test.ts` › creates a guest game with a seat marked as theirs and links nobody

## Passkey

- Signing in names no account. The phone offers any passkey of the site, so
  nobody types a name to sign in again.

Held by: `passkey.adapter.test.ts` › asks for any passkey of this site to sign in, naming none

- One passkey belongs to one account.

Held by: `accounts.schema.test.ts` › keys a passkey on its credential, so one credential belongs to one account

- A sign-in challenge is answered once, even by two phones at the same
  instant.

Held by: `accounts.controller.test.ts` › answers a challenge once when two phones send it at the same instant

- A challenge the server never issued is refused.

Held by: `accounts.controller.test.ts` › refuses a passkey it does not know, and a challenge it never issued

- A challenge answered after its two minutes is refused.

Held by: `accounts.controller.test.ts` › refuses a challenge answered once its two minutes are over

## Session

- A session lasts thirty days.

Held by: `session-cookie.utils.test.ts` › lasts thirty days

- A missing or forged session reads as a guest, never as an account.

Held by: `accounts.controller.test.ts` › answers no account to a guest, and to a cookie it did not sign

- The list of a player's games is refused to a guest.

Held by: `accounts.controller.test.ts` › refuses the list of games to a guest

- Two first sign-ins at the same instant agree on one session key, so
  neither session is lost.

Held by: `accounts.controller.test.ts` › keeps one session key when the first two sign-ins write it at the same instant

- The production reader cannot see the session key or the pending
  challenges, because the key signs in as anyone.

Held by: `cdk/test/stack.test.ts` › hides the session key and the pending challenges from the reader, since the key can sign in as anyone

- Only the site may send the session cookie across origins, so no other page
  can read a signed-in player's games.

Held by: `accounts.controller.test.ts` › lets the site, and only the site, send its cookie across origins
