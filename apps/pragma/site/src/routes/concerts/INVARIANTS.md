# Invariants of pragma, in `site/src/routes/concerts`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Concert sign-up page

- The page shows the next concert only, and no link leads to the members'
  area.

Held by: `ConcertsLandingPage.test.tsx` › shows only the next concert, its venue as a map search, its message and its prize, and no way to the members area

- The venue opens a map search for it, as typed.

Held by: `concert-ticket.core.test.ts` › opens a map search for the venue as typed

- The prize shows only when the concert has one.

Held by: `ConcertsLandingPage.test.tsx` › shows no prize coupon when the concert has none

- A poster shows whole, in a frame shaped like it. Until it loads the frame is
  A4.

Held by: `ConcertsLandingPage.test.tsx` › keeps an A4 frame while the poster loads, then sizes the poster part to the poster

- A later refresh of the page never resizes the poster's frame.

Held by: `ConcertsLandingPage.test.tsx` › keeps the poster width when a refetch signs the poster URL again

- The installed app never shows this page. It opens the members' area.

Held by: `ConcertsLandingPage.test.tsx` › sends the installed app to the members area, where it opened before the ERP moved to /app

- A calendar button adds the concert to the visitor's calendar, opened in
  place.

Held by: `ConcertsLandingPage.test.tsx` › offers the concert as a calendar file, opened in place

- A sign-up asks only a first name and an email.

Held by: `ConcertsLandingPage.test.tsx` › signs up, remembers it in the browser, and asks no follow-up question

- The email is sent trimmed and in lower case.

Held by: `concert-sign-up.core.test.ts` › sends a trimmed first name and a trimmed lower-case email

- While a sign-up is on its way, the opening screen shows.

Held by: `ConcertsLandingPage.test.tsx` › shows the tuning screen while the sign-up is on its way

- A retry is offered only when the request never got through or the server
  failed.

Held by: `concert-sign-up.core.test.ts` › offers a retry only when the server could not be reached or failed

- An email already signed up for the concert is refused.

Held by: `ConcertsLandingPage.test.tsx` › says the email is already signed up when the server refuses a second one

- A throwaway address is refused under the email field.

Held by: `ConcertsLandingPage.test.tsx` › asks for a real email under the field when the address is a throwaway one

- The browser remembers its sign-up for each concert, so a reload shows that
  concert as done and a later concert still open.

Held by: `ConcertsLandingPage.test.tsx` › offers the sign-up for a next concert the browser never signed up for, once the remembered list refreshes

- Signing a friend up from the same browser never replaces the sign-up it
  remembers.

Held by: `ConcertsLandingPage.test.tsx` › signs up a friend from the same browser and keeps the first sign-up remembered

- Each visit checks again that the remembered sign-up still stands.

Held by: `ConcertsLandingPage.test.tsx` › checks the remembered registration again on the next visit, after an earlier visit found it standing

- The answer of that check is never kept on the phone.

Held by: `site/src/lib/queries/persisted-query.core.test.ts` › keeps the check of a remembered registration off the phone, so each visit asks again

- When the band removed a remembered sign-up, the browser forgets it and
  offers the sign-up again.

Held by: `ConcertsLandingPage.test.tsx` › offers the sign-up again when the band removed the registration this browser remembers

- Any other refusal of that check keeps the sign-up remembered.

Held by: `ConcertsLandingPage.test.tsx` › keeps a remembered registration signed up when its check is refused for another reason

- A poster is a PDF or an image of limited size.

Held by: `concert-public-page.core.test.ts` › takes a PDF poster to draw in the browser, and an image as it is, both up to the size limit

- A PDF poster is uploaded as an image drawn from it.

Held by: `site/src/components/organisms/ConcertPublicPagePanel.test.tsx` › draws a PDF poster to a PNG, then uploads that PNG and saves its key

- A PDF poster's image is its first page, with the white margins trimmed.

Held by: `site/src/lib/pdf-poster.adapter.test.ts` › draws the first page within the pixel budget, trims its white margins and answers a PNG

- A grey fringe of one or two pixels beside the poster is trimmed too.

Held by: `poster-pdf.core.test.ts` › drops a one or two pixel grey fringe left of the poster

- A poster whose own edge is light keeps that edge.

Held by: `poster-pdf.core.test.ts` › keeps a poster whose own edge is light, as long as the inside is as light

- A blank public message clears it.

Held by: `concert-public-page.core.test.ts` › clears a blank message and trims a written one

- The draw picks distinct winners among the registrations.

Held by: `concert-public-page.core.test.ts` › draws three distinct winners from the registrations

- A removed registration leaves the list and the draw.

Held by: `site/src/components/organisms/ConcertPublicPagePanel.test.tsx` › removes a registration once confirmed, so it leaves the list and the draw

- A removed registration also leaves the winners already drawn.

Held by: `site/src/components/organisms/ConcertPublicPagePanel.test.tsx` › takes a removed registration off the winners already drawn, and hides them once none is left

- A removed registration comes back if the server refuses its removal.

Held by: `site/src/components/organisms/ConcertPublicPagePanel.test.tsx` › puts a registration back and says so when the removal fails
