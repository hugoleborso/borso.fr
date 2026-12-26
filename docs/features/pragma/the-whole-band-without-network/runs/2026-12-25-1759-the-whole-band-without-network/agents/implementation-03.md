---
status: done
summary: After sign-in the phone holds the 33 lists of the band and every waiting change on disk, through TanStack DB, and shows them after a restart with no network in Chromium. WebKit is unverified until CI runs.
artifacts:
  - apps/pragma/site/src/lib/band/band.setup.ts
  - apps/pragma/site/src/lib/band/band-collections.setup.ts
  - apps/pragma/site/src/lib/band/band-lists.setup.ts
  - apps/pragma/site/src/lib/band/band-changes.setup.ts
  - apps/pragma/site/src/lib/band/change-runner.setup.ts
  - apps/pragma/site/src/lib/band/band-read.hook.ts
  - apps/pragma/site/src/lib/queries/change-requests.queries.ts
  - apps/pragma/browser/restart.browser.test.ts
  - apps/pragma/browser/built-site.browser.test.ts
  - apps/pragma/vitest.browser.config.ts
  - .github/workflows/ci.yml
---

**Checked:** 1,539 core tests pass on the files the change touches, and five browser tests pass in Chromium. Three of the browser tests were seen to fail when the code they hold was broken on purpose. Typecheck, oxlint, oxfmt and knip are clean. On the seeded local app, one sign-in put the 33 lists on disk, a reload with the API cut opened the home page on its data, and five lists asked again answered 304.

**Unverified:** WebKit. No WebKit is on this machine. The `pragma-band` job of `ci.yml` runs the same tests on it once the branch is pushed, and the plan asks for its result before slice 5. An installed app on an iPhone stays a gap.

An earlier attempt at this slice was interrupted. Its uncommitted modules were kept, read against the library's source, and completed.

For the next slices:

- **No screen reads the band yet, and no write goes through it.** Until slice 9 an opening reads both the old lists and the new ones.
- **Slice 4, the earlier copy.** The saved copy is now in IndexedDB (`bandRowsStorage`). The one in `localStorage` under `pragma.query-cache` is no longer read, and only sign-out and the recovery screen remove it. Until slice 4 converts it, the first opening of the new version with no network shows nothing.
- **Slice 5, a request.** Add it to `BAND_CHANGE_REQUESTS` and send it with `bandChangeApi`, never `api`, which still crosses the old outbox. `TEST_CHANGES` in `fake-band-server.test-utils.ts` shows the shape. A request name is on the disk of the phones. No snapshot holds the request names yet, because the table is empty. The snapshot of the collection names exists.
- **Slice 5, a read.** `useBandRead(names, rows)` takes the rows of the caller's own `useLiveQuery`, so a screen that joins collections names each of them.
- **Slices 5 to 8, the page walks.** `App.test.tsx`, `one-missing-read.test.tsx` and `refused-forms.test.tsx` replace `useBandStatus` with a started band. A page that reads the band needs the real one there.
- **Slice 10, the alerts.** `onStorageFailure` in `band.setup.ts` says when a change was not kept or the disk was not read. Nothing listens to it yet, so Sentry does not hear of it. A record the library cannot read after a rename only gives its console warning: the report the plan names for it is not written.
- **Slice 10, the banner.** `readLastSync(memberId)` gives the time every list was read. The notes at the end of a live connection and when the page hides are not written.
- **Slice 10, names.** For a renamed row, the name noted with the change is the new one.
- **The friends of the next concert wait for the sessions**, so that list stays loading while the sessions were never read.
- **A browser with no IndexedDB keeps no copy any more.** `localStorage` kept one before.
