# Invariants of pragma, in `site/src/routes/home`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Home

- The site's root address is the public concert sign-up page, with no way
  into the members' area.

Held by: `site/src/routes/concerts/ConcertsLandingPage.test.tsx` › shows only the next concert, its venue as a map search, its message and its prize, and no way to the members area

- Signing in with no page to return to, the Home tab and a notification
  with no address of its own all open Home.

Held by: `site/src/components/organisms/navigation-active.core.test.ts` › lights Home up on the start screen only
Held by: `site/src/routes/login.core.test.ts` › opens Home when the state carries no origin
Held by: `site/src/sw/service-worker.test.ts` › opens a new window when none is open, at home when the URL is missing

- The next session is the earliest one dated today or later in Paris, so a
  session that started earlier today still shows.

Held by: `domain/session-schedule.core.test.ts` › keeps a session from earlier today as the next one until midnight
Held by: `domain/session-schedule.core.test.ts` › reads the calendar day in Paris, not in UTC

- Home's one main action starts the practice on its day, else opens the next
  session's first setlist, or the session itself, or offers a new session.

Held by: `site/src/routes/home/home.core.test.ts` › starts the practice on its day
Held by: `site/src/routes/home/home.core.test.ts` › opens the setlist of the next session
Held by: `site/src/routes/home/home.core.test.ts` › opens the session when it has no setlist yet
Held by: `site/src/routes/home/HomePage.test.tsx` › shows an empty state with New session when no session is ahead

- The member's open tasks list the ones about the next session first.

Held by: `site/src/routes/home/home.core.test.ts` › puts the tasks linked to the next session first, the rest in the order given

- The header always offers the visitor QR code to the concert sign-up page,
  even with no session ahead or when the flames cannot be read.

Held by: `site/src/routes/home/HomePage.test.tsx` › offers the visitor QR code in the header even with no session ahead
Held by: `site/src/routes/home/HomePage.test.tsx` › shows no flame when the flames cannot be read, and the rest of Home still works
Held by: `site/src/components/organisms/visitor-qr-code.core.test.ts` › encodes the concert sign-up page at the root and shows only the host
