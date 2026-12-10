# Invariants of pragma, in `api/src/concert-registrations`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Concert registration

- One mailbox signs up once per concert, however its address is spelled, so
  nobody enters the giveaway twice with an alias.

Held by: `concert-registrations.controller.test.ts` › refuses a second alias of one mailbox on one concert, so a giveaway is entered once

- Two sign-ups from one mailbox at the same moment keep one, and the second
  is told the mailbox is already signed up.

Held by: `concert-registrations.controller.test.ts` › answers one 201 and one 409 when one mailbox signs up twice at the same moment, and keeps one row

- Outside Gmail the dots of an address are kept, because there they name
  another mailbox.

Held by: `concert-registrations.controller.test.ts` › keeps the dots of an address outside Gmail, where they name another mailbox

- A throwaway mailbox is refused, and nothing is written for it.

Held by: `concert-registrations.controller.test.ts` › refuses a throwaway mailbox and writes nothing for it

- Only an upcoming concert takes a sign-up, never a practice.

Held by: `concert-registrations.controller.test.ts` › refuses a sign-up on a practice, a past concert and a session that does not exist

- Tonight's concert stays open to sign-ups all evening.

Held by: `concert-registrations.core.test.ts` › keeps a concert that started earlier today in Paris, so tonight stays open all evening

- The public sees each member's first name and colour, never an email, a
  phone or a photo.

Held by: `concert-registrations.controller.test.ts` › shows the public only the id, first name and colour of each member

- The public list of upcoming concerts never shows how many people signed up.

Held by: `concert-registrations.controller.test.ts` › lists the upcoming concerts only, soonest first, with their message and no sign-up count

- Fan emails stay away from the read-only database user.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email

- Fan emails stay out of preview copies.

Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

- Signing up needs no account, and every member route needs a signed-in
  member.

Held by: `concert-registrations.controller.test.ts` › answers every public route without a session cookie and gates every member route

- A member removes a registration of its own concert only. The mailbox may
  then sign up again, and the wished song stays in the catalogue.

Held by: `concert-registrations.controller.test.ts` › removes a registration of its concert only, keeps its wished song out of the fan wishes but in the catalogue, and lets the mailbox sign up again

- Deleting a concert erases its sign-ups, so no email outlives the concert it
  was given for.

Held by: `concert-registrations.controller.test.ts` › erases the sign-ups of a concert when the concert is deleted, so no email outlives it

- A sign-up written while its concert is being deleted is not kept.

Held by: `concert-registrations.controller.test.ts` › keeps no sign-up for a concert deleted while the sign-up was being written

- An address that hammers the sign-up is turned away.

Held by: `concert-registrations.controller.test.ts` › bars an address that hammers the sign-up

- An address that hammers the answers of a registration is turned away.

Held by: `concert-registrations.controller.test.ts` › bars an address that hammers the answers of a registration

## Concert calendar file

- Anyone can add an upcoming concert to their calendar. A practice or a past
  concert has none.

Held by: `concert-registrations.controller.test.ts` › hands anyone the next concert as a calendar file, and refuses a practice, a past concert and an unknown one

- A concert's calendar file holds one event that starts at the concert and
  lasts two hours.

Held by: `concert-calendar.core.test.ts` › writes one event that starts at the concert, lasts two hours, and is named after the band and the venue

- An event for a concert with no venue or no message is named after the band
  alone and leaves the missing part out.

Held by: `concert-calendar.core.test.ts` › names the event after the band alone and leaves out the place and the note a concert lacks

- An address that hammers the calendar file is turned away.

Held by: `concert-registrations.controller.test.ts` › bars an address that hammers the calendar file of a concert

## Registration edit token

- Only a fingerprint of the token is stored, so reading the stored data
  cannot amend anyone's registration.

Held by: `concert-registrations.schema.test.ts` › stores a hash of the edit token, never the token itself

- Amending a registration needs its token. A wrong or missing token changes
  nothing.

Held by: `concert-registrations.controller.test.ts` › refuses an answer carrying a wrong edit token or none, and changes nothing

- An amendment that names nothing to change is refused and changes nothing.

Held by: `concert-registrations.controller.test.ts` › refuses an answer that names nothing to change with 400, and changes nothing

- An amendment whose registration a member removed meanwhile answers that it
  is not found.

Held by: `concert-registrations.controller.test.ts` › answers 404 to an answer whose registration a member removed while it was being saved

- A token stops working once its concert is past, so an old token adds no
  more songs to the catalogue.

Held by: `concert-registrations.controller.test.ts` › refuses the answers once the concert is past, so an old token imports no more songs

- A browser asks whether its registration still stands only with its token.

Held by: `concert-registrations.controller.test.ts` › tells a browser whether its remembered registration still stands, and only with its token

- An address that hammers that check is turned away.

Held by: `concert-registrations.controller.test.ts` › bars an address that hammers the check of a registration

## Fan wish

- A wish is a picked Deezer track, never free text.

Held by: `concert-registrations.schema.test.ts` › takes a member, a cleared member or a picked Deezer track, and nothing typed freely

- A wished track the catalogue does not hold joins it as an idea.

Held by: `concert-registrations.controller.test.ts` › records who a registration comes for and the song it wishes, imported as an idea

- Two wishes for the same unknown track at the same moment add one song.

Held by: `concert-registrations.controller.test.ts` › imports one song when two registrations wish the same unknown track at the same moment

- A song wished by many appears once among the fan wishes.

Held by: `concert-registrations.controller.test.ts` › lists each wished song once, however many registrations wish it

## Concert announcement

- A prize shows on the public list only once it has a label, and an unknown
  icon is refused.

Held by: `concert-registrations.controller.test.ts` › sets a prize with its icon, shows it on the public list, clears it, and refuses an unknown icon

- A stored prize icon nobody knows shows as the beer.

Held by: `domain/concert-prize.core.test.ts` › reads a stored icon, and falls back to the beer for none or an unknown one

- A poster is an image within the size limit.

Held by: `concert-registrations.schema.test.ts` › takes a photo up to ten mebibytes and refuses a document or a heavier file

- A PDF poster is drawn to an image in the browser before it is sent.

Held by: `site/src/routes/concerts/concert-public-page.core.test.ts` › takes a PDF poster to draw in the browser, and an image as it is, both up to the size limit

- A poster is filed under its own concert. The public page shares a link to
  it, so it must never share a take or a chart instead.

Held by: `concert-registrations.core.test.ts` › refuses any other object, so the public page never signs a take or a chart

- Only a concert has a public page tab. A practice never shows it.

Held by: `site/src/routes/sessions/session-page.core.test.ts` › adds the public page view to a concert only, after its details
