# Invariants of borsouvertures, in `api/src/auth`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Account

- Nobody can create an account through the app. Only a script writes the
  operator's password.

Held by: `auth.controller.test.ts` › has no enrolment route

- A sign-in before that script wrote the password is refused as not set up.

Held by: `auth.controller.test.ts` › answers auth-not-bootstrapped to a sign-in before the script wrote the credential

- A sign-in lasts 30 days, in a cookie the page's scripts cannot read.

Held by: `auth.controller.test.ts` › signs the operator in with an HttpOnly, SameSite=Strict cookie that the session route accepts

- Rotating the account's epoch ends every session issued before it, so a lost
  device can be signed out.

Held by: `operator-session.core.test.ts` › refuses a session issued before the script rotated the epoch

- The sixth failed sign-in from one address is refused, even with the right
  password, so the password cannot be guessed by brute force.

Held by: `auth.controller.test.ts` › rate limits the sixth failed sign-in, even with the right password

- Failed sign-ins are counted over the last 15 minutes.

Held by: `rate-limit.utils.test.ts` › starts the window fifteen minutes before now

- A batch of events pushed twice is stored once.

Held by: `api/src/review-events/review-events.controller.test.ts` › stores a batch pushed twice once, and answers the stored receivedAt both times

- A refused push shows that sync is paused.

Held by: `site/src/review/sync.core.test.ts` › shows synced after a full exchange and sync paused after a refusal

- Being offline is not an error, and leaves the sync status as it was.

Held by: `site/src/review/sync.core.test.ts` › keeps the status it had when offline, since offline is not an error

- A browser that cannot write its store still pulls every page into the open
  tab, and keeps its place in memory only.

Held by: `site/src/review/sync.setup.unavailable-store.test.ts` › pulls every page once into the open tab and keeps the cursor off the disk

- When the session has expired, the app says so and opens the sign-in form.

Held by: `site/src/components/organisms/TopBar.test.tsx` › says the session expired after a 401 and opens the sign-in form in the settings sheet

- The account link shows only once the API answers, so an app with no API
  shows no dead link.

Held by: `site/src/components/organisms/TopBar.test.tsx` › shows no account link while the API has not answered, or when no API exists
