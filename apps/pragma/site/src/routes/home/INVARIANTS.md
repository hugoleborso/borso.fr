# Invariants of pragma, in `site/src/routes/home`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Home

- The site's root address is the public concert sign-up page, with no way
  into the members' area.

Held by: `site/src/routes/concerts/ConcertsLandingPage.test.tsx` › shows only the next concert, its venue as a map search, its message and its prize, and no way to the members area

- Signing in with no page to return to, the Home tab and a notification
  with no address of its own all open Home.

Held by: `site/src/sw/service-worker.test.ts` › opens a new window when none is open, at home when the URL is missing

- The next session is the earliest one dated today or later in Paris, so a
  session that started earlier today still shows.

Held by: `domain/session-schedule.core.test.ts` › keeps a session from earlier today as the next one until midnight

- Home's one main action starts the practice on its day, else opens the next
  session's first setlist, or the session itself, or offers a new session.

Held by: `home.core.test.ts` › starts the practice on its day

- The member's open tasks list the ones about the next session first.

Held by: `home.core.test.ts` › puts the tasks linked to the next session first, the rest in the order given

- The header always offers the visitor QR code to the concert sign-up page,
  even with no session ahead or when the flames cannot be read.

Held by: `HomePage.test.tsx` › offers the visitor QR code in the header even with no session ahead
