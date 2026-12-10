# Invariants of pragma, in `api/src/concert-registrations`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Concert registration

- One mailbox signs up once per concert, however its address is spelled, so
  nobody enters the giveaway twice with an alias.

Held by: `api/src/concert-registrations/concert-registrations.schema.test.ts` › holds one mailbox once per concert, however its address is spelled
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › stores the email lower case and refuses the same email twice on one concert
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › refuses a second alias of one mailbox on one concert, so a giveaway is entered once
Held by: `domain/registration-email.core.test.ts` › removes the dots on Gmail and folds googlemail.com onto gmail.com
Held by: `domain/registration-email.core.test.ts` › drops the +tag of the local part on every domain

- Two sign-ups from one mailbox at the same moment keep one, and the second
  is told the mailbox is already signed up.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › answers one 201 and one 409 when one mailbox signs up twice at the same moment, and keeps one row
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › answers 409 to a mailbox already signed up when every retry of its commit conflicts, and fails loudly for a new one

- Outside Gmail the dots of an address are kept, because there they name
  another mailbox.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › keeps the dots of an address outside Gmail, where they name another mailbox

- A throwaway mailbox is refused, and nothing is written for it.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › refuses a throwaway mailbox and writes nothing for it
Held by: `domain/registration-email.core.test.ts` › refuses a throwaway mailbox and accepts an ordinary one

- Only an upcoming concert takes a sign-up, never a practice. Tonight's
  concert stays open all evening.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › refuses a sign-up on a practice, a past concert and a session that does not exist
Held by: `api/src/concert-registrations/concert-registrations.core.test.ts` › keeps a concert that started earlier today in Paris, so tonight stays open all evening

- The public sees each member's first name and colour, never an email, a
  phone or a photo.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › shows the public only the id, first name and colour of each member

- The public list of upcoming concerts never shows how many people signed up.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › lists the upcoming concerts only, soonest first, with their message and no sign-up count

- Fan emails stay out of preview copies and away from the read-only database
  user.

Held by: `cdk/test/stack.test.ts` › keeps the reader off every table holding a credential, a key, a secret address, a ballot token or a fan email
Held by: `cdk/test/stack.test.ts` › clones prod into a preview with its passwords and its takes, but no passkey, no avatar key, no concert registration, and no push subscription or key pair

- Signing up needs no account, and every member route needs a signed-in
  member.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › answers every public route without a session cookie and gates every member route

- A member removes a registration of its own concert only. The mailbox may
  then sign up again, and the wished song stays in the catalogue.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › removes a registration of its concert only, keeps its wished song out of the fan wishes but in the catalogue, and lets the mailbox sign up again

- Deleting a concert erases its sign-ups, even one written at that moment, so
  no email outlives the concert it was given for.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › erases the sign-ups of a concert when the concert is deleted, so no email outlives it
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › keeps no sign-up for a concert deleted while the sign-up was being written

- An address that hammers the sign-up or the answers of a registration is
  turned away.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › bars an address that hammers the sign-up
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › bars an address that hammers the answers of a registration

## Concert calendar file

- Anyone can add an upcoming concert to their calendar as one event that
  starts at the concert and lasts two hours. A practice or a past concert has
  none.

Held by: `api/src/concert-registrations/concert-calendar.core.test.ts` › writes one event that starts at the concert, lasts two hours, and is named after the band and the venue
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › hands anyone the next concert as a calendar file, and refuses a practice, a past concert and an unknown one

- An event for a concert with no venue or no message is named after the band
  alone and leaves the missing part out.

Held by: `api/src/concert-registrations/concert-calendar.core.test.ts` › names the event after the band alone and leaves out the place and the note a concert lacks

- An address that hammers the calendar file is turned away.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › bars an address that hammers the calendar file of a concert

## Registration edit token

- Only a fingerprint of the token is stored, so reading the stored data
  cannot amend anyone's registration.

Held by: `api/src/concert-registrations/concert-registrations.schema.test.ts` › stores a hash of the edit token, never the token itself
Held by: `api/src/concert-registrations/concert-registrations.core.test.ts` › is stored as its sha256, so the stored value never opens the registration

- Amending a registration needs its token. A wrong or missing token changes
  nothing.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › refuses an answer carrying a wrong edit token or none, and changes nothing

- An amendment that names nothing to change is refused and changes nothing.

Held by: `api/src/concert-registrations/concert-registrations.schema.test.ts` › refuses an answer that names nothing to change
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › refuses an answer that names nothing to change with 400, and changes nothing

- An amendment whose registration a member removed meanwhile answers that it
  is not found.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › answers 404 to an answer whose registration a member removed while it was being saved

- A token stops working once its concert is past, so an old token adds no
  more songs to the catalogue.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › refuses the answers once the concert is past, so an old token imports no more songs

- A browser asks whether its registration still stands only with its token,
  and an address that hammers that check is turned away.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › tells a browser whether its remembered registration still stands, and only with its token
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › bars an address that hammers the check of a registration

## Fan wish

- A wish is a picked Deezer track, never free text. An unknown track joins
  the catalogue as an idea.

Held by: `api/src/concert-registrations/concert-registrations.schema.test.ts` › takes a member, a cleared member or a picked Deezer track, and nothing typed freely
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › records who a registration comes for and the song it wishes, imported as an idea

- Two wishes for the same unknown track at the same moment add one song.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › imports one song when two registrations wish the same unknown track at the same moment

- A song wished by many appears once among the fan wishes.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › lists each wished song once, however many registrations wish it

## Concert announcement

- A prize shows on the public list only once it has a label. An unknown icon
  is refused, and a stored one nobody knows shows as the beer.

Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › sets a prize with its icon, shows it on the public list, clears it, and refuses an unknown icon
Held by: `domain/concert-prize.core.test.ts` › shows a prize only when a member wrote its label
Held by: `domain/concert-prize.core.test.ts` › reads a stored icon, and falls back to the beer for none or an unknown one

- A poster is an image within the size limit. A PDF poster is drawn to an
  image in the browser before it is sent.

Held by: `api/src/concert-registrations/concert-registrations.schema.test.ts` › takes a photo up to ten mebibytes and refuses a document or a heavier file
Held by: `site/src/routes/concerts/concert-public-page.core.test.ts` › accepts a JPEG, PNG or WebP poster up to the size limit
Held by: `site/src/routes/concerts/concert-public-page.core.test.ts` › takes a PDF poster to draw in the browser, and an image as it is, both up to the size limit

- A poster is filed under its own concert. The public page shares a link to
  it, so it must never share a take or a chart instead.

Held by: `api/src/concert-registrations/concert-registrations.core.test.ts` › refuses any other object, so the public page never signs a take or a chart
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › refuses a poster key that belongs to another object, so the public page signs only posters
Held by: `api/src/concert-registrations/concert-registrations.controller.test.ts` › signs a poster upload under its concert and shows the poster once it is set

- Only a concert has a public page tab. A practice never shows it.

Held by: `site/src/routes/sessions/session-page.core.test.ts` › adds the public page view to a concert only, after its details
Held by: `site/src/routes/sessions/SessionDetailPage.test.tsx` › opens the public page of a concert in its own tab, from a link to it, and not under the details
