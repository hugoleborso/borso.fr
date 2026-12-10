# Invariants of pragma, in `api/src/concert-registrations`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Concert registration

- One mailbox signs up once per concert, however its address is spelled, so
  nobody enters the giveaway twice with an alias.
Held by: `concert-registrations.controller.test.ts` › refuses a second alias of one mailbox on one concert, so a giveaway is entered once
- Only an upcoming concert takes a sign-up, never a practice.
Held by: `concert-registrations.controller.test.ts` › refuses a sign-up on a practice, a past concert and a session that does not exist
- Deleting a concert erases its sign-ups, so no email outlives the concert it
  was given for.
Held by: `concert-registrations.controller.test.ts` › erases the sign-ups of a concert when the concert is deleted, so no email outlives it
- A sign-up written while its concert is being deleted is not kept.
Held by: `concert-registrations.controller.test.ts` › keeps no sign-up for a concert deleted while the sign-up was being written

## Registration edit token

- Only a fingerprint of the token is stored, so reading the stored data
  cannot amend anyone's registration.
Held by: `concert-registrations.controller.test.ts` › stores a fingerprint of the edit token it hands out, never the token itself
- An amendment whose registration a member removed meanwhile adds no wished
  song to the catalogue.
Held by: `concert-registrations.controller.test.ts` › answers 404 to an answer whose registration a member removed while it was being saved, and imports no song
