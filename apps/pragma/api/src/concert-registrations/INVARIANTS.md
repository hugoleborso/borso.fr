# Invariants of pragma, in `api/src/concert-registrations`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Concert announcement

- The address of a poster changes only with the poster, so an unchanged list of
  announcements is not downloaded again.
Held by: `concert-registrations.controller.test.ts` › signs a poster upload under its concert and shows the poster once it is set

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
- The announcement of a concert being deleted is refused, never reported saved.
Held by: `concert-registrations.controller.test.ts` › refuses the announcement of a concert being deleted

## Giveaway winner

- A concert has the winners of one draw at a time, however many members draw
  at once.
Held by: `concert-registration-draw.service.test.ts` › keeps the draw of one member when two draw at the same moment
- A draw replaces winners only when it says so.
Held by: `concert-registration-draw.service.test.ts` › answers 409 to a draw over the winners that did not ask to replace them, and changes nothing
- Removing a sign-up removes its win, and nobody is drawn in its place.
Held by: `concert-registration-draw.service.test.ts` › keeps every other winner when a sign-up is removed while the draw is being written, and draws nobody in its place
- A concert deleted while a draw starts keeps no sign-up and no winner.
Held by: `concert-registration-draw.service.test.ts` › refuses the draw of a concert deleted while the draw was starting, and keeps no sign-up
- Only members learn that a draw was made or who won.
Held by: `concert-registration-draw.service.test.ts` › tells no fan and no visitor that a draw was made

## Registration edit token

- Only a fingerprint of the token is stored, so reading the stored data
  cannot amend anyone's registration.
Held by: `concert-registrations.controller.test.ts` › stores a fingerprint of the edit token it hands out, never the token itself
- An amendment whose registration a member removed meanwhile adds no wished
  song to the catalogue.
Held by: `concert-registrations.controller.test.ts` › answers 404 to an answer whose registration a member removed while it was being saved, and imports no song

## Concert announcement

- When two members type over one field of one concert announcement they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- The poster is one of these fields. Of two members who each give a concert a poster, or take
  it away, over the poster they both saw, the later one is refused and told.
Held by: `test/two-members.test.ts` › refuses the later of two changes of one poster, whichever arrives first, and tells its author
- Two members who change two different fields of one concert announcement both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
