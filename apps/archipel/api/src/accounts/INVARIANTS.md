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

- A guest who signs in to a player already seated at the same table leaves that player one
  seat. The guest's seat stays playable with its token and belongs to no account.
Held by: `accounts.controller.test.ts` › keeps one seat per player when a guest signs in to a player already at the table

- An account that joins a table while its guest seated there signs in keeps one seat.
Held by: `accounts.repository.test.ts` › keeps one seat for an account that joins a table while its guest there signs in

- Two guests of one table who sign in to one account at the same moment leave it one seat,
  in a lobby and in a running game.
Held by: `accounts.repository.test.ts` › keeps one seat for an account two guests of one table sign in to at once, in a %s game

## Guest

- Signing up opens the account at once and sends no e-mail, so nobody waits on a
  mailbox to play. The only account e-mail is a password reset.
Held by: `accounts.controller.test.ts` › moves the guest seats to the new account at once, and sends no e-mail

- Sign-ups sent at once for one address open one account. Each of the others is
  refused as a later one would be, as an address already taken.
Held by: `accounts.controller.test.ts` › opens one account when sign-ups for one address arrive at once, and refuses the others as taken

- A refused reset e-mail is logged and changes nothing for the player.
Held by: `accounts.controller.test.ts` › answers a reset whose e-mail is refused, logs the refusal, and leaves the old password working

- A reset asked for an unknown address answers what a known one answers, so
  nobody learns which addresses have an account.
Held by: `accounts.controller.test.ts` › answers the same to a reset asked for an unknown address, and sends nothing

## Attempt budget

- Signing in, signing up and asking for a password reset each count the
  requests of one client address in a short window, and refuse past the budget
  whatever the credentials.
Held by: `accounts.controller.test.ts` › refuses sign-in from an address past its attempt budget, even with the right password, and still lets it sign up
