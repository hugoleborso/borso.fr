---
status: done
summary: The takes, their comments, the public page of a concert, the friends of the next concert, the alerts and the assistants are read from the band on the phone, and their changes go through TanStack DB. Each works with no network. The friends of any other concert are asked from the server and are never written to the disk.
artifacts:
  - apps/pragma/site/src/lib/queries/takes.queries.ts
  - apps/pragma/site/src/lib/queries/concert-announcement.queries.ts
  - apps/pragma/site/src/lib/queries/concert-friends.queries.ts
  - apps/pragma/site/src/lib/queries/notifications.queries.ts
  - apps/pragma/site/src/lib/queries/assistant-grants.queries.ts
  - apps/pragma/site/src/lib/queries/take-change-requests.queries.ts
  - apps/pragma/site/src/lib/queries/concert-change-requests.queries.ts
  - apps/pragma/site/src/lib/queries/account-change-requests.queries.ts
  - apps/pragma/site/src/lib/band/band-changes.setup.ts
  - apps/pragma/site/src/lib/band/changed-things.setup.ts
  - apps/pragma/domain/notification-category.core.ts
---

**Checked:** the whole core suite ran, 6,820 tests. One failed, in the account page test, because its fixture did not send changes. I fixed the fixture and ran the account, session and component tests again, all green. The 723 end-to-end tests the change touches pass. Typecheck, oxlint, oxfmt and knip are clean. On the seeded local app at 375 px with the network cut, I removed a friend, drew the winners, commented on a take, wrote a prize, turned an alert off and revoked an assistant. All but the draw showed at once, and the real API held all six once the network returned.

**Unverified:** WebKit, and an installed app on an iPhone. A poster was sent in jsdom only, because no bucket runs locally. The friends of a past concert were tested in jsdom only, because the seed has no past concert.

What a member sees that differs:

- **The draw of the winners** is kept with no network, as before. The page names nobody until the server has drawn, because only the server picks. Until then the draw and the removals are disabled, as before.
- **Friends of the next concert** can be removed one after the other with no network. Before, the second removal waited for the answer to the first.
- **An assistant** leaves the list at once. Before, it stayed until the server had answered. With no network it keeps its access until the change leaves.
- **The prize and message form** can be saved again while an earlier save waits. Saved with nothing changed, it sends nothing.
- **A concert created with no network** has its public page form at once.
- **The number of comments of a take** follows the comments on the phone.
- **A refused alert or assistant change** says "The server refused a change.", where it said "The change could not be saved. Try again."

One addition to the foundation. TanStack DB sends no transaction that changes no row, and a draw or a new poster has no row the phone can foresee. Such a change now inserts a marker in the local collection the hand-over already used, and names the row it is about, so behaviour 11 can still read it. `askBand` in `band.setup.ts` makes one.

One leak is closed. The copy moved from the previous version still held the friends of the next concert under their old key, which nothing read and nothing would have removed before sign-out. That read is no longer moved.

For the next slices:

- **Slice 9.** The writes on a past concert already carry an idempotency key. `settleTemporaryEntity`, `writeEachKeepingStaleness` and the blueprint `utils-settle-temporary-entity` are gone. `replaceEntityById` is left with the passkeys.
- **Slice 10.** A refused draw or poster has no `mutations`. Its `things` name the concert.
- **Slice 11.** With no network, opening a take says that the latest data could not be loaded, because the address of its sound is asked from the server. The greyed player must not ask for it. `useConcertRegistrations` reads the server for a concert that is not the next one.
