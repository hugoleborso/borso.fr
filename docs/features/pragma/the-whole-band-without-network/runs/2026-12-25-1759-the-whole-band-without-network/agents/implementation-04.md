---
status: done
summary: The first opening of the new version hands the changes waiting in the earlier outbox to TanStack DB, each once under its old key, and turns the earlier copy into the lists of the band, with or without network. WebKit is unverified until CI runs.
artifacts:
  - apps/pragma/site/src/lib/band/earlier-outbox.setup.ts
  - apps/pragma/site/src/lib/band/earlier-request.setup.ts
  - apps/pragma/site/src/lib/band/earlier-change.core.ts
  - apps/pragma/site/src/lib/band/earlier-copy.core.ts
  - apps/pragma/site/src/lib/band/band-changes.setup.ts
  - apps/pragma/site/src/lib/band/change-runner.setup.ts
  - apps/pragma/site/src/lib/band/band-read.hook.ts
  - apps/pragma/site/src/lib/query-client.setup.ts
  - apps/pragma/browser/restart.browser.test.ts
---

**Checked:** 1,920 core tests and 709 end-to-end tests pass on the files the change touches, before a last edit that touched four test files only: helpers moved, and one test added. After that edit the 247 tests of the band folder, the saved copy and the concert walk pass, and so do the six browser tests in Chromium. Typecheck, oxlint, oxfmt and knip are clean.

**Settled:** the hand-over holds in Chromium, on real IndexedDB. Four changes left in the earlier outbox, put back there as if the app had closed before their removal, left once each, in order, under their old keys.

**Unverified:** the same on WebKit, which the `pragma-band` job of `ci.yml` runs once the branch is pushed, and an installed app on an iPhone.

An earlier attempt at this slice was interrupted with its work uncommitted. It was kept, read against the old outbox, tested and corrected for lint. The plan's reset was not run again, because the worktree was already on the asked commit and a reset would have erased that work.

The plan changed in two places, and says why. Each earlier change gets a transaction of its own, not one for all, so that eight answers of 500 set aside one change alone. A list the earlier version read one setlist, song or concert at a time carries `onlyOf`, the owners it knows.

For the next slices:

- **Slices 5 to 8, a read.** A screen that shows the rows of one setlist, session, song, member, take or composition passes that id as the third argument of `useBandRead`. Without it the screen stays loading on a list moved in part, until the network gives the whole list.
- **Slices 5 to 8, side by side.** Until slice 9 the old outbox still runs beside the hand-over, so both may send an earlier change. They use the same key, which the API applies once.
- **Slice 9.** `earlier-outbox.setup.ts` reads the disk of the old outbox by its own schema. Its tests and the browser test import `KeptChange` and `buildKeptChange` from `outbox.core` and `outbox.test-utils`, so move that builder before deleting them.
- **Slice 10.** A handed-over change has the request name `handed-over`. The things it names come from its path and body, so `things` is empty when the phone never read the row. An earlier refusal keeps the server's answer in `body`, and has status 500 when it can be sent again under its own key, else 400.
