---
status: done
summary: The hand-written outbox is removed. TanStack DB alone keeps, orders and sends the changes of the band, and a kept write that carries no key now throws. The live connection no longer holds a message back while a change is on its way.
artifacts:
  - apps/pragma/site/src/lib/api.client.ts
  - apps/pragma/site/src/lib/saving-follow-up.setup.ts
  - apps/pragma/site/src/lib/failure-notice.store.ts
  - apps/pragma/site/src/lib/live-invalidation.core.ts
  - apps/pragma/site/src/lib/query-client.setup.ts
  - apps/pragma/site/src/lib/queries/me.queries.ts
  - apps/pragma/site/src/lib/queries/audience.queries.ts
  - apps/pragma/site/src/components/organisms/BandNotices.tsx
  - apps/pragma/domain/kept-write.core.ts
  - docs/standards/06-data-fetching.md
---

**Checked:** 6,393 core tests, the 714 end-to-end tests the change touches and the six browser tests in Chromium pass. Typecheck, oxlint, oxfmt and knip are clean. On the seeded local app at 375 px, a task marked done with no network showed at once, and the real API held it once the network returned.

**Unverified:** WebKit, and an installed app on an iPhone. Renaming and removing a passkey were tested in jsdom only, because no passkey is created on the local app.

What a member sees that differs:

- **Renaming or removing a passkey** needs the network, as behaviour 14 says. With none, the change is refused at once with the sentence that says so. Before, it waited in the outbox.

Properties the removed code had:

- **Kept.** A refused change that a later one followed no longer takes the later one off the screen. A vote now takes back itself alone. A passkey or a friend is never put back in memory after the session ended.
- **Dropped.** A stale message no longer waits for a write that is on its way. For the few plain queries that remain, a read answered in the middle of a write can show the old value until the next read. The band's own lists are drawn over by TanStack DB.

Two files of the plan's deletion list stay, because the band uses them: `kept-refusal.store.ts` and, through the pages that remain on plain queries, `cache-write.queries.ts`.

For the next slices:

- **Slice 10, the banner.** `BandNotices.tsx` passes a count of zero to `OfflineBanner`. The outbox counted only its own changes, and the count of the band is not written.
- **Slice 10, the alerts.** Only two leave for Sentry: a change not written to disk and changes not read. The three others went with the outbox. The store that held an alert until the network returned is gone too, so an alert raised with no network is lost until `makeBrowserOfflineTransport` is set.
- **Slice 11.** The passkey buttons are usable with no network until they are greyed. Removing a calendar feed still leaves through the band.
- **Slice 12.** A test that writes through `api` needs an `idempotency-key` header, or goes through a hook of the band.
