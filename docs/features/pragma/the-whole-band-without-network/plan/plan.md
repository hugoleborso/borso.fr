# Plan: the whole band is on the phone, with or without network

> Pair with [`../spec/spec.md`](../spec/spec.md). The decision is [ADR-2026-12-25T1157](../../../../adr/2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md). When a defect lands, a Dantotsu reads here whether the risk was named.

**Goal, in the operator's words:** "Make pragma offline-first: the phone holds all the band's data, shows it with no network, and syncs only what changed. […] When a subject is complex and the industry has probably already solved it, reuse."

**Smallest change that meets it:** TanStack DB carries the rows, the changes and their replay. Our own code only declares each kind of row, sends a request through the typed client, and says what the library does not say. One pull request, never merged by us.

## What was settled before planning

Run on 2026-12-25 on throwaway pages in Chromium and Node, with `@tanstack/react-db` 1.0.0-rc.1.10, `@tanstack/query-db-collection` 1.5.5, `@tanstack/offline-transactions` 1.2.1 and `@tanstack/react-query` 5.108.7. The pages are not committed. Slice 3 turns them into a browser test.

| Question | Answer |
| --- | --- |
| Do the changes of the old outbox still leave, once? | **Yes** (measured). The hand-over was interrupted between the copy and the removal, and the browser closed. At the next opening the four changes left in order, each once, under their old keys, and both stores were empty |
| Do the data and the changes survive a restart of the installed app on WebKit? | **Unverified.** No WebKit is on this machine. The same restart holds in Chromium (measured): three rows and five changes, closed and reopened offline. Slice 3 runs the test on Playwright's WebKit in CI. That is the engine, not an installed app on an iPhone, so the installed app stays a gap under *Validation* |
| Can an unchanged list be spared inside `/api/read-batch`? | **Yes** (measured on the real router). With Hono's `etag()` in front of the reads and `If-None-Match` reaching the item, a list the size of the songs answers 57 characters instead of 448,527. The list is still read from the database, so this spares the transfer and not the query |

The same runs showed six traps in the libraries. Each has a rule below.

| Trap | Seen | Rule |
| --- | --- | --- |
| **T1.** `await collection.utils.refetch()` inside a mutation function never ends for a change restored after a restart, when the network returns | Measured: one change sent, five still waiting. In the source, `OfflineExecutor` sets `deferDataRefresh` until the queue is empty, and the refetch waits for it. The ADR's prototype did not fire the `online` event | A mutation function never awaits a read. It writes the server's answer with `utils.writeUpsert`, `writeUpdate` or `writeDelete`. A read starts after `waitForTransactionCompletion(transaction.id)` |
| **T2.** `WebLocksLeader` gives up when the lock is taken, and never queues | Measured: the first tab closed, the second never led, and the change on disk stayed there | Our own `leaderElection`, an option of the library: one queued `navigator.locks.request`. Measured: the second tab takes over and sends it |
| **T3.** A tab that does not lead tries once, then takes the change back | Measured: `Failed to fetch`, and the change left the screen | In that tab the send goes through a TanStack Query mutation with a `scope` and `retry`, so it waits in memory until the tab closes, as the operator accepted |
| **T4.** `retryCount` counts the network cuts too | Read in `TransactionExecutor.handleError` | We count the 500 answers in the `metadata` of the transaction, which the library saves with it. Measured: five cuts, four answers of 500, a restart, then set aside at the eighth, and the next change left |
| **T5.** Rejecting a transaction rolls back every other one on the same row | Read in `transactions.ts` | A refused change is written aside, and its mutation function then **returns**. `shouldRetry` always answers `true`, so the library's default, which looks for `400` or `401` in the text of the error, never decides |
| **T6.** The library loads part of itself with `import()`, and the service worker keeps only the files `index.html` names | Measured in a build: `query-sync` and `ordered-source-loader` are not in `index.html` | `manualChunks` puts `@tanstack` in one file. Measured: one file, named in `index.html` |

## Data shapes

```ts
// domain/read-group.core.ts, one entry per GET route the API mounts
type ReadGroup =
  | { kind: 'on-the-phone'; collection: BandCollectionName }
  | { kind: 'exception'; reason: 'needs-the-network-now' | 'account' | 'public-page' | 'live-vote' | 'not-band-data' };

// one kept list, the data of one TanStack Query read
interface KeptList<Row> { etag: string | null; rows: Row[]; sessionId?: string | null; onlyOf?: string[] }

// one collection, declared once
interface BandCollection<Row> {
  root: ApiRoot; getKey(row): string; read(headers): Promise<Response>; rowsOf(body): Row[];
  links: Partial<Record<keyof Row, BandCollectionName>>; // behaviour 11
  nameOf(row): string | null;                            // what a deletion message names
}

// saved with each change, in the `metadata` of its transaction
interface ChangeMetadata {
  memberId: string; madeAt: number; serverErrors: number; tries: number; isOverdueReported: boolean;
  things: { collection: BandCollectionName; key: string; name: string | null }[]; // the row and what it depends on
  input?: unknown; // for a request that is more than the changed fields, such as a new order
}

// kept in a TanStack DB localStorage collection, one row per change set aside
interface RefusedChange {
  key: string; memberId: string; request: ChangeName | 'handed-over'; metadata: ChangeMetadata;
  mutations: { collection: BandCollectionName; type; key: string; original; changes }[];
  status: number; body: unknown; refusedAt: number;
}
```

One transaction is one request with one key. The first mutation is its subject, and the others only show its consequences. A collection name and a request name are on the disk of the phones, so they are never renamed.

**Collections (33):** sessions, setlists, setlistEntries, setlistBreaks, setlistVotes, songs, transitionNotes, members, memberInstruments, instruments, masteryDefaults, masteryOverrides, masteryChanges, gearItems, tasks, compositions, sketchLanes, sketchClips, inspirations, improvements, bars, bandLinks, takes, takeComments, announcements, registrations (next concert), fanWishes, outreachTemplate, me, streaks, studies, notificationPreferences, and assistantGrants. `outreachTemplate`, `me`, `streaks` and `studies` hold one row each.

## How each spec decision becomes code

Paths are relative to `apps/pragma/`. The blueprint of each new file is in *New files*.

### Reading

| Spec ref | Decision | Where it lands | Self-check |
| --- | --- | --- | --- |
| Behaviour 1, *read routes grouped* | Every read of the band is in a collection, or an exception with its reason | `domain/read-group.core.ts`, `api/src/read-batch/read-group-coverage.test.ts`, shaped like `kept-write-coverage.test.ts` | The test names a mounted `GET` in no group, and a group that matches no route |
| Behaviour 1 | One request per list, never one per setlist, session or take (`06-data-fetching.md`) | New gated reads beside the existing ones, each before the `/:id` route of its router: `GET /api/setlists/entries`, `/breaks`, `/votes`; `/api/gear-items`; `/api/sketches/lanes`, `/clips`; `/api/takes` with no filter, `/api/takes/comments`; `/api/mastery/overrides`, `/history`; `/api/members/instruments`; `/api/concert-registrations/announcements`. `GET /api/setlists` adds the place of the setlist in each session | One end-to-end test per route compares it with the per-item routes, and `401` signed out |
| Behaviour 1 | The phone computes what it can from rows: vote tally, budget and closing proposal, gear copy source, setlists of a session | Move `tally`, `computeBudget`, `judgeScore` and `proposeClosing` from `api/src/setlists/voting.core.ts` to `domain/setlist-tally.core.ts`. `selectGearCopySource` is already in `domain/` | `voting.core.test.ts` moves with them and passes unchanged |
| Behaviour 1 | The collections | `site/src/lib/band/band-collections.setup.ts` builds them for one member with `queryCollectionOptions`, `queryKey: [root, name]`, `staleTime` as today, `refetchOnMount: 'always'`, `gcTime: Infinity` | `band-collections.test.ts`: every collection of `read-group.core.ts` is built, and no other |
| Behaviour 1 | They start only after the disk is read, else each one reads the network over an empty cache | `site/src/lib/band/band.setup.ts` exposes `startBand(memberId)`. `main.tsx` calls it from `onSuccess` of `PersistQueryClientProvider` and returns nothing ([knowledge](../../../../knowledge/persist-query-client-provider-awaits-on-success.md)). `RequireSession` mounts its route once the band is started | A test restores a cache with no network and sees no request before the rows |
| Behaviour 2 | Registrations of the next concert only, today's concert included until midnight in Paris | `registrations` reads the concert that `selectNextSession` gives over the concerts. The kept list carries its `sessionId`, and an opening drops it when that concert is no longer next, offline too. A past concert is a plain read that is not persisted | Unit test at 23:59 and 00:01. The offline walk reopens the day after and finds no address on disk |
| Behaviour 3 | The screens read live queries | `site/src/lib/queries/*.queries.ts` keep their hook names. `useBandRead` in `site/src/lib/band/band-read.hook.ts` gives `data`, `isLoading` and `errorUpdateCount` as `ReadStatus` reads them: the state comes from a disabled `useQuery` on the same key, the rows from `useLiveQuery`. `data` is `undefined` until the list was read once, so no screen says "none" of a list nobody read | `one-missing-read.test.tsx` passes with no case removed |
| Behaviour 3 | The 3D stage opens with no network without having been opened | A `transformIndexHtml` step in `vite.config.ts` names the `stage-scene` file in a `prefetch` link, which `listEntryPointAssets` of `sw.js` then keeps. The PDF files stay out, because choosing a file needs the network | Gate 3 |
| Behaviour 4 | Kept until sign-out | `query-client.setup.ts`: `maxAge: Infinity`, storage on IndexedDB through `site/src/lib/band/band-rows.adapter.ts` instead of `localStorage`. The answer that says the member is signed in stays as long, else day ten opens on the login page. Any other read still leaves after seven days, by its own age, in `persisted-query.core.ts`. `navigator.storage.persist()` is asked at sign-in | Tests at 400 days for a band list and the session, and at 8 days for a public page |
| Behaviour 4 | Signing out erases it | `onSessionEnded` calls `stopBand()`: dispose the executor, forget the collections, remove the queries and the saved copy. The waiting changes stay, under their member | `kept-writes.test.tsx` › leaves nothing of the band in memory when the session ends |
| Behaviour 5 | A new version erases nothing, **the first one included** | `reopenKeptReads` stays. `site/src/lib/band/earlier-copy.core.ts` turns the copy the previous version kept in `localStorage` into kept lists, marked to be read again, then the old copy is removed once the new one is on disk. A list the previous version read one setlist, concert, song or take at a time names the owners it knows (`onlyOf`), and `useBandRead` takes the owner a screen asks for, so no screen says "none" of a part nobody read | A test opens the new version with no network on a copy written by the version of `main` and sees the setlist |
| Behaviour 6 | A list that changed is read again by itself | `live-invalidation.setup.ts` keeps its filters. It loses `isMutating` and `pendingWrittenRoots`, because the library draws the changes over the answer. `query-read-roots.core.ts` maps the roots to the collections | `live-invalidation.core.test.ts`, and a test where a message arrives while a change waits |
| Behaviour 6 | An unchanged list is spared | `app.ts` mounts `etag()` on `GET` only. `BatchedAnswer` gains `etag`, and `PRAGMA_REQUEST_HEADERS` gains `if-none-match`. A `304` returns the kept list itself. Our own write sets `etag` to `null`, so a list another member put back to its old value is read whole | `read-batch.controller.test.ts`: a second read answers 304. A unit test covers the value put back |
| Behaviour 7 | The banner says "Offline", and the date when the last sync is not from the same day | `site/src/lib/band/last-sync.adapter.ts` notes the time when every list was read, at each later read, and when an open live connection closes or the page hides. `offline-banner.core.ts` compares with `bandDayOf`. `OfflineBanner` shows it | Unit tests either side of midnight in Paris, and `/visual-validation` |

### Writing

| Spec ref | Decision | Where it lands | Self-check |
| --- | --- | --- | --- |
| Behaviour 8, [ADR-2026-12-25T1157](../../../../adr/2026-12-25T1157-pragma-is-offline-first-through-tanstack-db.md) | The library keeps, orders, replays and draws the changes | `site/src/lib/band/band-changes.setup.ts` holds the one `startOfflineExecutor`. `changeBand(name, show, input?)` creates one offline transaction | Gate 4 |
| Behaviour 8 | What the library leaves to us | `change-storage.adapter.ts`, a `StorageAdapter` over the existing `indexed-records.adapter.ts`, which already reopens a connection iOS closed: a deadline of 2 s, the changes of one member, their order when two have the same millisecond, and memory when the disk refuses. `change-leader.adapter.ts` is T2. `other-tab-send.setup.ts` is T3 | Unit test of each. The storage test closes the connection under it |
| Behaviour 8 | A write waits for the executor, else the first one is not on disk | `startBand` resolves after `executor.waitForInit()`, before the route mounts | A test writes on the first render and finds it on disk |
| Behaviour 8, *with the key of the library* | One function per request, over the typed client | `site/src/lib/queries/change-requests.queries.ts`, a table from request name to `(transaction) => api…`, plus one shared runner that sends the key, reads the verdict and writes the answer into the collection (T1). A row confirmed by the server is the synced row, the changes sent, and the fields it answered | A test walks `listKeptRoutes()` and fails when a kept route has no request |
| Behaviour 8 | A server that answers again wakes the queue | `noteServerAnswer` in `api.client.ts` calls `getOnlineDetector().notifyOnline()` after a cut | `kept-writes.test.tsx` › survives a network that drops during the request |
| Behaviour 9 | Only the changed fields leave | `collection.update` computes them. A form that sends every field needs no change (measured: `{ title }` out of six fields, and nothing when nothing changed). The API already takes partial bodies | End-to-end test: two members, two fields of one song, both hold |
| Behaviour 10 | A new order applies to a setlist that changed | `mergeOrder(currentIds, requestedIds)` in `api/src/setlists/setlist-break.core.ts`: keep the requested items that exist, then put each other item after the one it followed, or first. An order that names songs only keeps the breaks in their slots, as today. `stale` leaves `ReorderResult`, the route and the assistant tool. `instruments/order` keeps its refusal | Table of cases at 100%. `grep -rn "'reorder-stale'" apps/pragma/api/src/setlists` prints nothing (two lines today). The line in `instruments.controller.ts` stays |
| Behaviour 11 | One message when the thing is gone | `refused-changes.core.ts` reads `things` against the collections, through `links` and theirs in turn: a commented take, then its song. A refused change whose thing is gone, now or later, becomes a "deleted" message with the name noted when the change was made and the typed text (`typed-texts.core.ts`, kept). It leaves the disk when it is shown on a visible page, and the screen when the member closes it | Tests: clip and lane, entry and song, comment and take, comment and song |
| Behaviour 12 | Another refusal stays until dropped, sent again, or replaced by a success on the same thing | `refused-changes.setup.ts`, a `localStorageCollectionOptions` collection, so the other tabs follow. Sending again runs the request with a new key after a refusal, and with the **same** key after a 500, which may have been applied | `refused-changes.test.tsx` and `refused-forms.test.tsx` keep their cases |
| Behaviour 13 | Set aside after eight answers of 500, about two minutes | The runner counts (T4) and wakes the queue itself after 1, 2, 4 … 64 s, 127 s in all. The library's own delay grows with the cuts already met, so it would take up to nine minutes | Test with a fake clock: ten cuts, then 500 answers, set aside between 120 and 135 s, and the next change leaves |
| Merged spec, 14 days | A change older than 14 days is shown as refused and not sent | The runner reads `madeAt` | Unit test |
| Merged spec, forms | A form keeps its sentence, its pending state and its words | Hooks keep `useMutation` with `networkMode: 'always'` around `changeBand`, which gives `kept` and `answered`. `followAnswer` and `useLatestTextSave` read those two. `RefusedChangeError` replaces `KeptRefusalError` and `ChangeSetAsideError` | `latest-text-save` tests and `refused-forms.test.tsx` |
| Merged spec, a new write is covered | No kept write goes around the library | `fetchWatchingSessionEnd` throws on a kept write with no `idempotency-key`, except one that carries a visitor's token | A test calls the client directly and sees the throw |
| *Risks to settle first* | Hand-over of the old outbox | `site/src/lib/band/earlier-outbox.setup.ts` runs at each `startBand`. It gives each waiting change of this member its own transaction, in their order, with its old body, byte for byte, and its old key, waits until each is on disk, then removes it. A change already copied is known by its key, so an interruption copies nothing twice. One transaction each, and not one for all, keeps one request per transaction, so the shared runner counts the 500 answers and sets one change aside alone. Those already refused join the refused changes. It also removes the old notes in `localStorage` | Gate 4, with the interruption |

### What needs the network

| Spec ref | Decision | Where it lands | Self-check |
| --- | --- | --- | --- |
| Behaviour 14 | Greyed with an offline icon | `needsNetwork` on `Button` and on the player, over `useIsOnline`, with the `offline` glyph in `Icon.tsx` and `common.needsNetwork` as its accessible name. Applied to: take players, `SongSearch`, `BarPlaceSearch`, `FreeSlotsPanel`, `VotingRoundPanel` and the other live vote controls, every file choice (takes, charts, posters, pictures), `ConcertFriendsCard` and `ConcertRegistrationsCard` of a past concert, `PasswordChangeAction`, `PasskeysCard`, `CalendarFeedForm` | A test renders each with `onLine` false, then true |
| Behaviour 15 | Online but cut: usable, then the sentence | `selectUnkeptFailureKey`, unchanged | Its tests |
| Behaviour 16 | Takes keep their queue | `take-queue.*` unchanged, except `writeCreatedTake`, which writes into the `takes` collection | `take-queue` tests unchanged |

### The rest

| Spec ref | Decision | Where it lands | Self-check |
| --- | --- | --- | --- |
| *Files*: outbox removed | Not wrapped, removed | Delete `outbox*`, `kept-changes-over-read.*`, `kept-refusal.store.*`, `change-set-aside.*`, `outdated-roots.*`, `mutation-order.*`, `rollback-limits.*`, `queries/offline-reading.*`, and the cache helpers nothing imports any more (`optimistic*`, `song-cache`, `sketch-cache`, `inspiration-cache`, `entry-appends`, `cache-write` if the public pages no longer use it) | `ls site/src/lib/outbox*` finds nothing (28 files today). `OutboxNotices` and `outbox.hook.ts` are renamed for the changes they show, so `grep -rli outbox site/src` lists only `earlier-outbox.*` and its caller |
| *Analytics* | How long a change waited and its tries | Two request headers, `x-pragma-waited-ms` and `x-pragma-tries`, read in `idempotent-writes.middleware.ts` into `kept_write.waited_ms` and `kept_write.tries` | Middleware test on the wide event |
| *Zero-defect* | The five alerts | `error-reporting.adapter.ts`: not written to disk, refused after a restart, set aside, over 24 hours, a collection that opens empty after having held rows. They leave late through Sentry's own `makeBrowserOfflineTransport`, which replaces `outbox-alerts.utils.ts` | One test per alert, and the existing one that no typed word leaks |
| *Database*, *Records* | None | (no migration) | `git diff --stat main -- apps/pragma/api/src/database` is empty |
| *Test strategy* | The offline walk | `site/src/routes/band-without-network.test.tsx` replaces `concert-without-network.test.tsx`: sign in, close, cut, open every route of `App.tsx` that `RequireSession` gates. A gated route the walk does not name fails it | Remove one collection and see it fail |
| Pattern coherence | One way to read the band and one to write it | `useQuery` stays for the exceptions and the public pages, `useMutation` for unkept writes. `zustand` and the take queue are untouched | `grep -rln startOfflineExecutor site/src` prints `band-changes.setup.ts` only |
| Pattern coherence | The blueprints whose source leaves | `songs.queries.ts` holds the source of `query-module`, `query-optimistic-mutation` and `query-optimistic-insert`, and `songs.queries.test.tsx` that of `test-query-hook`. Talos and last-loop-lepin follow them. Move each source to a follower there. `utils-settle-temporary-entity` and `query-write-keeping-staleness` leave with their last follower. Two new ones: `query-band-read` and `query-band-change` | The commit hook on markers |
| Documents | What names a removed file | `docs/standards/06-data-fetching.md`, `12-linting-and-gates.md`, `VOCABULARY.md`, the `INVARIANTS.md` of `idempotent-writes` and `setlists`, `eradication-paths` of the dantotsus, the ADR's sentence on the prototype (T1) and its status | `grep -rln "outbox\|offline-reading" docs/standards apps/pragma --include=*.md` |
| *Out of scope* | Other applications, visitors, merging two edits of one text, MCP | (out of scope) | |

## New files

| File | Blueprint |
| --- | --- |
| `domain/read-group.core.ts` | `core-lookup-table` |
| `domain/setlist-tally.core.ts` | `domain-shared-selection` |
| `api/src/**` new reads | `repository-query`, `repository-projection`, `service-passthrough`, `controller-dispatch`. Test: `test-back-e2e` |
| `api/src/read-batch/read-group-coverage.test.ts` | `test-back-e2e` |
| `site/src/lib/band/band-collections.setup.ts`, `band-changes.setup.ts`, `band.setup.ts`, `refused-changes.setup.ts`, `other-tab-send.setup.ts`, `earlier-outbox.setup.ts` | `machine-singleton` |
| `site/src/lib/band/band-rows.adapter.ts`, `change-storage.adapter.ts` | `adapter-outcome-instead-of-a-throw` |
| `site/src/lib/band/change-leader.adapter.ts` | `injected-browser-api` |
| `site/src/lib/band/last-sync.adapter.ts` | `adapter-storage-keyed-by-record` |
| `site/src/lib/band/change-verdict.core.ts` (accepted, refused, try again, set aside, expired) | `core-decision` |
| `site/src/lib/band/refused-changes.core.ts` | `core-projection` |
| `site/src/lib/band/earlier-copy.core.ts`, `earlier-change.core.ts` | `core-persisted-slice-parsed-not-trusted` |
| `site/src/lib/band/band-read.hook.ts` | `hook-stateless-callback` |
| `site/src/lib/queries/change-requests.queries.ts` | `query-band-change` (new, its source) |
| `site/src/components/molecules/offline-banner.core.ts` | `core-message-selection` |
| `browser/restart.browser.test.ts`, `vitest.browser.config.ts` | `workspace-test-config` for the configuration, as in archipel |
| Tests of the `*.core.ts` files | `test-pure-unit` |

## Mount-time contract

| State | External system | Call | History mode | When |
| --- | --- | --- | --- | --- |
| Kept lists | IndexedDB | read by `persistQueryClientRestore`, before any collection starts | N/A | each opening |
| Waiting changes | IndexedDB | read by the executor, before the route mounts | N/A | each opening, signed in |
| Earlier copy and earlier outbox | `localStorage`, IndexedDB `pragma-outbox` | read, moved, then removed | N/A | each opening, until empty |
| Persistent storage | the browser | `navigator.storage.persist()` | N/A | after sign-in |

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
| --- | --- | --- | --- |
| WebKit loses the rows or the changes at a restart | high | The storage reopens a closed connection. Persistent storage is asked. The restart test runs on WebKit in CI from slice 3 | CI. In production, the alert of a collection that opens empty after having held rows |
| The queue stops for good after a restart (T1) | high | No read awaited in a mutation function | Gate 4 replays with the `online` event. The 24 hours alert |
| The first opening of the new version is at a venue with no network, and shows nothing, as on 2026-12-17 | high | The earlier copy is converted (behaviour 5) | The test on a copy written by `main`. The same alert |
| A change of the old outbox is lost or applied twice | high | Old keys, removal after the copy, nothing copied twice | Gate 4. An old change refused raises the alert of a refusal after a restart |
| A library file is missing with no network (T6) | high | One file, named in `index.html` | Gate 3 |
| One bad change holds everything back longer than ratified | medium | Our own delays, not the library's | `kept_write.waited_ms` and `kept_write.tries` |
| A change sent again after an update has another body for the same key, and the API answers 422 | medium | A request function keeps its body for a given transaction. A changed one gets a new name | Alert of a refusal after a restart, with status 422 |
| A collection or request is renamed, and the library skips the change it cannot read with a console warning only | high | A snapshot test of the names. `change-storage.adapter.ts` reports a record left on disk after the replay | That report, in Sentry |
| A release candidate changes its API | medium | Exact versions in the catalog. One importer per library | Typecheck at the bump |
| The whole band is read at each opening: 33 lists in four batches of ten, two in flight | medium | 304 answers, and the ceiling of the read batch | `read_batch.outcomes`, and the API's throttles on the quality dashboard |
| The site grows. The three libraries add about 107 kB gzipped to a file of 623 kB (measured) | low | None. The service worker keeps it | The build log |
| While one change is sent, the library holds the answers for the lists it touches, up to two minutes behind a change answered 500 | low | As in the merged spec, whose reads waited too | `/visual-validation`, behaviour 13 |
| A private address of a past concert stays on the phone | medium | Dropped at the opening, offline too | The offline walk, the day after |

## Pre-flight gates

Each was run on this tree on 2026-12-25, or on the stub named.

1. `pnpm --filter @borso-app/pragma run test:core`. Today: 626 files, 6,504 tests pass.
2. From `apps/pragma`: `DATABASE_URL=$(../../scripts/local-postgres.sh start pragma) pnpm exec vitest run --project back-e2e api/src/setlists api/src/idempotent-writes api/src/read-batch`, plus the folder of each new read. Today: 8 files, 122 tests pass.
3. `pnpm --filter @borso-app/pragma run build`, then every file of `dist/assets` that holds `@tanstack` code or `stage-scene` is named in `dist/index.html`. Slice 3 writes it as a test on the build. Today `stage-scene.adapter-*.js` is **not** named, so the gate fails before the change, as it should.
4. `pnpm --filter @borso-app/pragma run test:browser`, added by slice 3 on the pattern of archipel: restart offline, hand-over interrupted, eight answers of 500 across a restart, the leading tab closing. Run on the stub in Chromium: all four hold. On WebKit: in CI only.
5. `/visual-validation docs/features/pragma/the-whole-band-without-network/spec/spec.md`, behaviours 3, 7, 8, 11, 13 and 14 at 375 px.
6. `/technical-validation docs/features/pragma/the-whole-band-without-network/spec/spec.md`.

## Implementation slices

In this order, one agent each. The tree is green after each one. The old outbox and the library live side by side until slice 9, because a module moves whole: a root never has writes in both. During that time the runner sends through its own typed client, which does not cross the outbox.

1. **Whole-band reads and read groups in the API.** The new `GET` routes, `read-group.core.ts` and its coverage test, the tally moved to `domain/`.
2. **Setlist order merged, unchanged lists spared, waits recorded in the API.** `mergeOrder`, `etag()` in the read batch on both sides, the two headers in the wide event.
3. **Band foundation on the site: collections, rows and changes on disk.** The dependencies in the catalog, everything under `site/src/lib/band/` except the hand-over, the refused changes, start and stop, one file for `@tanstack`, the browser test and its CI job on Chromium and WebKit. The main session pushes after this slice and reads the WebKit result before slice 5.
4. **Hand-over of the earlier outbox and the earlier copy.**
5. **Songs, instruments, members, mastery, transition notes, profile, streaks and studies.** Also moves the blueprint sources.
6. **Sessions, setlists, entries, breaks, votes, gear, tasks and practice songs.**
7. **Compositions, sketches, inspirations, improvements, bars, band links and outreach.**
8. **Takes, comments, announcements, registrations, notification preferences and assistant grants.**
9. **Old outbox removed, live invalidation simplified, documents updated.** The guard on a kept write with no key.
10. **Messages: refused and deleted changes, the banner, the Sentry alerts.**
11. **Greyed controls that need the network.**
12. **Offline walk, tests of the merged spec, two members end to end.**

## Open questions / unknowns

None blocks the implementation. Three facts are unverified, each with its check above: WebKit after a restart (CI, slice 3), an installed app on a real iPhone (a gap under *Validation*), and the real size of the opening once the new lists are read (`read_batch` wide events on the preview).

Read from the spec, and not a new decision: "leaves by itself once seen" (behaviour 11) means the message is gone at the next opening once a visible page has shown it. It stays on that page until the member closes it, so the text can be copied.

## Missing technical skills

- TanStack DB. The packages carry their own guides in `node_modules/@tanstack/{db,react-db,offline-transactions}/skills`. Read them before slice 3. They do not say T1 to T6.
