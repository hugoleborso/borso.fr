# Invariants of archipel, in `api/src/accounts`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## Player

- A guest is a stored player whose address is a unique placeholder, so the
  uniqueness of addresses never refuses a second guest.
Held by: `accounts.controller.test.ts` › opens an anonymous session with a unique placeholder address and the session cookie

- A seat claimed by a human records the player behind it, while the seat
  token alone still authorises every action of that seat.
Held by: `accounts.controller.test.ts` › still plays a seat with its token alone, with no session cookie

- A passkey added by a guest keeps the guest's id, so the games stay with it.
Held by: `accounts.controller.test.ts` › registers a passkey on the guest, then signs in to the same player on another phone

- Signing in or up from a guest session moves that guest's seats and group
  memberships to the account, then deletes the guest.
Held by: `accounts.controller.test.ts` › moves the seats and groups of a second guest onto the passkey owner, and drops that guest

## Guest

- A guest who signs up stays signed up even when the confirmation e-mail is
  refused.
Held by: `accounts.controller.test.ts` › signs up even when the e-mail cannot be sent, and says so

- A reset asked for an unknown address answers what a known one answers, so
  nobody learns which addresses have an account.
Held by: `accounts.controller.test.ts` › answers the same to a reset asked for an unknown address, and sends nothing
