# Invariants of pragma, in `site/src/routes/home`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Home

- The site's root address is the public concert sign-up page, with no way
  into the members' area.

Held by: `site/src/routes/concerts/ConcertsLandingPage.test.tsx` › shows only the next concert, its venue as a map search, its message and its prize, and no way to the members area

- Signing in with no page to return to opens Home.

Held by: `site/src/routes/login.core.test.ts` › opens Home when the state carries no origin

- A notification with no address of its own opens Home.

Held by: `site/src/sw/service-worker.test.ts` › opens a new window when none is open, at home when the URL is missing

- The next session is the earliest one dated today or later, so a session
  that started earlier today still shows.

Held by: `domain/session-schedule.core.test.ts` › keeps a session from earlier today as the next one until midnight

- A session's day is its calendar day in Paris.

Held by: `domain/session-schedule.core.test.ts` › reads the calendar day in Paris, not in UTC

- Home's one main action starts the practice on its day.

Held by: `home.core.test.ts` › starts the practice on its day

- Away from a practice's day, Home's main action opens the next session's
  setlist.

Held by: `home.core.test.ts` › opens the setlist of the next session

- When the next session has no setlist yet, Home's main action opens the
  session.

Held by: `home.core.test.ts` › opens the session when it has no setlist yet

- With no session ahead, Home offers a new session.

Held by: `HomePage.test.tsx` › shows an empty state with New session when no session is ahead

- The member's open tasks list the ones about the next session first.

Held by: `home.core.test.ts` › puts the tasks linked to the next session first, the rest in the order given

- The header offers the visitor QR code even with no session ahead.

Held by: `HomePage.test.tsx` › offers the visitor QR code in the header even with no session ahead

- The header offers the visitor QR code even when the flames cannot be read.

Held by: `HomePage.test.tsx` › shows no flame when the flames cannot be read, and the rest of Home still works

- The visitor QR code leads to the concert sign-up page.

Held by: `site/src/components/organisms/visitor-qr-code.core.test.ts` › encodes the concert sign-up page at the root and shows only the host
