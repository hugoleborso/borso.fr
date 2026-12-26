---
status: done
summary: A change whose thing somebody else deleted gives one message that names it and shows what was typed. The offline banner counts the waiting changes and dates data that is not from the same day. Sentry hears of the five risks of the spec, also when they are raised with no network.
artifacts:
  - apps/pragma/site/src/lib/band/deleted-things.core.ts
  - apps/pragma/site/src/lib/band/told-refusals.store.ts
  - apps/pragma/site/src/lib/band/waiting-changes.setup.ts
  - apps/pragma/site/src/lib/band/tab-news.adapter.ts
  - apps/pragma/site/src/lib/band/last-sync.setup.ts
  - apps/pragma/site/src/lib/band/held-lists.setup.ts
  - apps/pragma/site/src/lib/band/band-alert.core.ts
  - apps/pragma/site/src/components/molecules/offline-banner.core.ts
  - apps/pragma/site/src/observability/error-reporting.adapter.ts
---

**Checked:** the 1,874 core tests the change touches and the six browser tests in Chromium pass. Typecheck, oxlint, oxfmt and knip are clean. No api/ or domain/ file changed, so the end-to-end tests were not run. On the seeded local app at 375 px, a task was edited with no network while another member deleted it. The banner said "Offline · data from December 23" and "1 change waiting to be sent". Once the network returned, the notice said "A change was not saved. Deleted: Tasks · Réécrire le pont" and showed the typed note. The date of the last sync was set by hand for that check.

**Unverified:** WebKit, and an installed app on an iPhone. That an alert raised offline really reaches Sentry later: only the settings given to Sentry's own offline transport are tested.

What a member sees that is new, in the words chosen here:

- "A change was not saved. Deleted: Songs · Creep", with the typed words behind "Show". For a deletion of a thing already deleted, "Already deleted: Songs · Creep". It cannot be sent again. The cross is named "Close this message".
- "Offline · data from December 23". The date shows only when the last sync is not from the same day in Paris.
- The banner counts a change at once with no network, and after two seconds with it, as the earlier outbox did.

Choices to know in review:

- **When a refusal is about a deletion.** The row of the change is gone, or a row that one of its changed fields names. A task that is still there and only links to a deleted song stays an ordinary refusal, so "Send again" is not lost.
- **After a refusal, the lists of the things it names are read again**, so the message is right without waiting for the live connection. The ordinary refusal can show until that read is answered.
- **A second tab** counts the changes on the disk through a BroadcastChannel, which tells it that the disk changed.
- **An alert of a list that opens empty** compares with a note written after each save of the rows on the disk. Sign-out and the recovery screen erase that note.
- **The offline queue of Sentry** holds 30 reports, so only errors go in it, not traces.
- **A full disk** is reported once for each change, no longer at each try.
- **A record on the disk this version cannot read** is reported as not read, and is not counted as waiting.

For the next slices:

- **Slice 11.** Nothing to know.
- **Slice 12.** `told-refusals.store.test.ts` covers the deleted song on a started band. The clip, setlist entry and take comment are covered in `deleted-things.core.test.ts` only.
