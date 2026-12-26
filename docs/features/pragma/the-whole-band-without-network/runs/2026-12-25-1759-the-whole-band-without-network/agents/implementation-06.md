---
status: done
summary: The sessions, setlists, entries, breaks, votes, gear, tasks and practice songs are read from the band on the phone, and their changes go through TanStack DB. Each works with no network, and a setlist order keeps the song another member added meanwhile.
artifacts:
  - apps/pragma/site/src/lib/queries/sessions.queries.ts
  - apps/pragma/site/src/lib/queries/setlists.queries.ts
  - apps/pragma/site/src/lib/queries/setlist-entries.queries.ts
  - apps/pragma/site/src/lib/queries/setlist-breaks.queries.ts
  - apps/pragma/site/src/lib/queries/setlist-items.queries.ts
  - apps/pragma/site/src/lib/queries/voting.queries.ts
  - apps/pragma/site/src/lib/queries/gear-items.queries.ts
  - apps/pragma/site/src/lib/queries/tasks.queries.ts
  - apps/pragma/site/src/lib/queries/practice-songs.queries.ts
  - apps/pragma/site/src/lib/queries/setlist-change-requests.queries.ts
  - apps/pragma/site/src/lib/queries/session-change-requests.queries.ts
  - apps/pragma/site/src/lib/band/band-changes.setup.ts
  - apps/pragma/site/src/lib/band/confirmed-changes.utils.ts
  - apps/pragma/domain/setlist-order.core.ts
  - apps/pragma/domain/task-urgency.core.ts
---

**Checked:** 6,767 core tests and 720 end-to-end tests pass. Typecheck, oxlint, oxfmt and knip are clean. On the seeded local app at 375 px with the network cut, a task changed state, a song left a setlist, a vote opened and a gear item changed hands. Each showed at once, and the real API held all of them once the network returned.

**Unverified:** WebKit, and an installed app on an iPhone. On the local app the 3D stage of the gear page could not load its code with no network, because the dev server has no service worker. The built app was not checked for it.

Two defects of the foundation (slice 3) are fixed here, each with a test:

- **An endless loop of requests.** With writes cut and reads answered, a read answer woke the queue, and the wake made the library read every list again. The phone sent one write and every list about each millisecond. An answer now wakes the queue at most once every five seconds. The five seconds are my choice. The library's own retries still run between.
- **A stale row came back.** A list read that left before a change was accepted, and was answered after it, put the old row back until the next read. Such a list is now read again before it is shown.

One gap is left, seen in a test. While a change of a list waits or is tried again, TanStack DB holds back what the server says of the other rows of that list. They show once the change has left. The plan's line for behaviour 6 says that the library draws the changes over the answer, which is not so for these rows. A change that meets answers of 500 can hold its list for about two minutes.

What a member sees that differs:

- The vote board is no longer read every 15 seconds. The live connection reads it again when a vote changes. With that connection down, the board waits for the next read.
- The order page opens at once on the order the phone holds.
- A session or a setlist another member deletes says that it cannot be found.
- A refused change says "The server refused a change." with Show and Drop, where some screens said "The change could not be saved. Try again."

The API changed in two places, so an offline change shows under the identifiers the server will keep. Closing a vote takes an optional `entryIds`, and copying gear takes an optional `copies`. An app that sends neither still works.

For the next slices:

- **A request that moves rows it does not carry** names their lists in `movesMoreRowsOf`, and they are read again.
- **Requests are split by subject**, in `catalog-`, `session-` and `setlist-change-requests.queries.ts`. `change-requests.queries.ts` joins them. Their shared readers are in `change-request-body.core.ts`.
- **Tests of a screen** use `stubBand`, `whenBandIsRead` and `listWrites` from `band-start.test-utils.ts`. A refusal needs a 4xx, because a 500 is tried again for about two minutes.
- **A second root in a test** goes under the same `BandProvider`. Under a bare `QueryClientProvider` it throws "the band is not started" when the first root closes.
- **Slice 9.** `entry-appends.store.ts` and `kept-refusal.store.ts` are still used.
