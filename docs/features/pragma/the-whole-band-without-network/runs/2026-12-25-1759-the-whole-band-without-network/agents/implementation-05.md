---
status: done
summary: The songs, instruments, members, mastery scores, transition notes, profile, streaks and studies are read from the band on the phone, and their changes go through TanStack DB. Each works with no network and sends only the fields that changed.
artifacts:
  - apps/pragma/site/src/lib/queries/change-requests.queries.ts
  - apps/pragma/site/src/lib/queries/songs.queries.ts
  - apps/pragma/site/src/lib/queries/instruments.queries.ts
  - apps/pragma/site/src/lib/queries/members.queries.ts
  - apps/pragma/site/src/lib/queries/mastery.queries.ts
  - apps/pragma/site/src/lib/queries/transitions.queries.ts
  - apps/pragma/site/src/lib/queries/me.queries.ts
  - apps/pragma/site/src/lib/band/band-change.hook.ts
  - apps/pragma/site/src/lib/band/gone-row-change.setup.ts
  - apps/pragma/site/src/lib/band/told-refusals.store.ts
  - apps/pragma/site/src/lib/band/band-provider.test-utils.tsx
---

**Checked:** 6,753 core tests pass, and six browser tests in Chromium. Typecheck, oxlint, oxfmt and knip are clean. On the seeded local app at 375 px, a song created with no network, an instrument given to a member and a mastery score each showed at once, then were on the real API once the network returned. No api/ or domain/ file changed, so the end-to-end tests were not run.

**Unverified:** WebKit, and an installed app on an iPhone. The plan asks for the WebKit result of the `pragma-band` job before this slice. This agent cannot read it.

One part of slice 10 is done here, because the forms of this slice would otherwise have lost the words of a refused change. The failure notice now lists the refusals of the band beside those of the old outbox, with Send again and Drop. The walk of every form in `refused-forms.test.tsx` kept all its cases.

What a member sees that differs:

- A song another member deletes leaves its page, which says that it cannot be found. Before, the page kept the old copy under a warning. The edit form stays open with its words. Saving it gives a refused change that holds them, and sends nothing.
- A form saved with nothing changed closes without a request.
- A song whose Spotify link was not found is searched again only when its recording codes change, because an edit no longer sends them.

For the next slices:

- **Slice 6, until it lands.** A song created with no network waits in the band, and the setlist entry that names it waits in the old outbox. The entry can leave first and be refused.
- **Slices 6 to 8, a request.** Add it to `BAND_CHANGE_REQUESTS`, a case to `CASES` in `change-requests.queries.test.tsx`, and its name to the snapshot. One test names a kept route of a moved root that no case covers.
- **Slices 6 to 8, a hook.** `useBandChange` with `changeBand`, or `changeBandRow` for an edit, which keeps the words when the row is gone. `useBandRow` tells a row that is gone from a list nobody read.
- **Slices 6 to 8, a test.** `BandProvider` starts a real band around a screen, and `isSendingChanges` lets it send. `whenBandStarted` and `seedBandList` are in `band-start.test-utils.ts`.
- **A read that must wait for a creation**, such as the excerpt of a new song, filters its live query on `$hasPendingWrites`.
- **Slice 9.** `whenAnsweredOrKept` races the old outbox and the band. `LATE_CHECK_AFTER_MS` comes from `outbox.core`, and `kept-refusal.store.ts` is now used by the band too, so the plan's deletion list must spare it. Renaming and removing a passkey still go through the old outbox, although the spec says they need the network. They need an entry in `UNKEPT_WRITES`, or the guard on a write with no key refuses them.
- **Slice 10.** A band refusal is told by `told-refusals.core.ts`. The "deleted" message, the names and the alerts are not written. `waitingCount` of the banner does not count the changes of the band yet.
