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
  A4, and a later refresh never resizes it.

Held by: `ConcertsLandingPage.test.tsx` › keeps an A4 frame while the poster loads, then sizes the poster part to the poster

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

- An email already signed up for the concert, or a throwaway address, is
  refused under the email field.

Held by: `ConcertsLandingPage.test.tsx` › asks for a real email under the field when the address is a throwaway one

- The browser remembers its sign-up for each concert, so a reload shows that
  concert as done and a later concert still open.

Held by: `ConcertsLandingPage.test.tsx` › shows a concert already signed up for in this browser as done

- Signing a friend up from the same browser never replaces the sign-up it
  remembers.

Held by: `ConcertsLandingPage.test.tsx` › signs up a friend from the same browser and keeps the first sign-up remembered

- Each visit checks again that the remembered sign-up still stands. The answer
  is never kept on the phone.

Held by: `ConcertsLandingPage.test.tsx` › checks the remembered registration again on the next visit, after an earlier visit found it standing

- The browser forgets a sign-up only when the band removed it, and then offers
  the sign-up again. Any other refusal keeps it.

Held by: `ConcertsLandingPage.test.tsx` › offers the sign-up again when the band removed the registration this browser remembers

- A poster is a PDF or an image of limited size, checked before any upload.

Held by: `concert-public-page.core.test.ts` › takes a PDF poster to draw in the browser, and an image as it is, both up to the size limit

- A PDF poster is uploaded as an image of its first page, with its white
  margins and grey fringe trimmed. A poster whose own edge is light keeps it.

Held by: `poster-pdf.core.test.ts` › keeps a poster whose own edge is light, as long as the inside is as light

- A blank public message clears it.

Held by: `concert-public-page.core.test.ts` › clears a blank message and trims a written one

- The draw picks distinct winners among the registrations.

Held by: `concert-public-page.core.test.ts` › draws three distinct winners from the registrations

- A removed registration leaves the list, the draw and the winners at once,
  and comes back if the server refuses.

Held by: `site/src/components/organisms/ConcertPublicPagePanel.test.tsx` › removes a registration once confirmed, so it leaves the list and the draw
