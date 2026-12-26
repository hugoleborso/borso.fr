# Technical validation — The whole band is on the phone, with or without network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/pragma-offline-first
- Base: 6d0c7063f62c0de1d439ca60e52de1a7f9a891fd
- Run at: 2026-12-26T01:25:00Z
- Round: 1
- Reviewed: af516d8f03358464d85a477b7d6f5e8bdf7fa979
- Touched workspaces: `@borso-app/pragma`. Blueprint comments only in `@borso-app/talos` and in one test of `@borso-app/mois-des-darons`

The driven part of 6 behaviours (3, 7, 8, 11, 13 and 14, at 375 px) is routed to /visual-validation; out of scope for this report. Their non-DOM and jsdom parts are below.

`main` was merged above the first commits, but the base is that merged `main`, so the diff holds only the feature. Paths are relative to `apps/pragma/`. `band/` stands for `site/src/lib/band/`, `queries/` for `site/src/lib/queries/`. Three probes ran in throwaway test files, deleted since. Their output is quoted where used.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | Every list named is loaded after sign-in, with no page opened | band/band-collections.setup.ts:241 | `sessions: open('sessions', BAND_LISTS.sessions),` … `} satisfies Record<BandCollectionName, unknown>;` (33 names), started by `startSessionBand` | PASS |
| A02 | Behaviour 2 | Friends of the next concert only, past ones leave | band/band-collections.setup.ts:43 | `const nextConcertId = selectNextConcertId(readKeptSessions(queryClient) ?? [], now);` … `queryClient.removeQueries({ queryKey: REGISTRATIONS_KEY, exact: true });` and `FRIENDS_OF_ANOTHER_CONCERT_ROOT` is in `ROOTS_KEPT_IN_MEMORY` (queries/persisted-query.core.ts:13) | PASS |
| A03 | Behaviour 3 | Screens read the kept rows with no request | band/band-read.hook.ts:25 | `queryOptions<KeptList<unknown>>({ queryKey: bandListKey(name), enabled: false }),` | PASS |
| A04 | Behaviour 4 | Kept until sign-out, then erased | site/src/lib/query-client.setup.ts:112, :149 | `maxAge: Number.POSITIVE_INFINITY,` and `stopBand(); queryClient.removeQueries({ predicate: isBandDataInCache }); … void discardKeptReads();` | PASS |
| A05 | Behaviour 5 | A new version erases nothing, the first included | queries/persisted-query.core.ts:46, site/src/lib/query-client.setup.ts:102 | `isInvalidated: state.isInvalidated \|\| !isSameBuild,` and `(await queryCachePersister.restoreClient()) ?? (await takeOverEarlierCopy())` | PASS |
| A06 | Behaviour 6 | Changed lists are read again, unchanged ones spared | band/band-collections.setup.ts:86, api/src/app.ts:77 | `const headers = etag === null ? undefined : { [PRAGMA_REQUEST_HEADERS.ifNoneMatch]: etag };` and `.use('*', etag())`, which acts on GET, HEAD and QUERY only (read in the installed hono) | PASS |
| A07 | Behaviour 7 | "Offline", with the date when the last sync is another day | site/src/components/molecules/offline-banner.core.ts:18 | `const isSameDay = bandDayOf(lastSync) === bandDayOf(new Date(now)); if (isSameDay) return { key: 'common.offlineTitle' };` | PASS |
| A08 | Behaviour 7 | The red line stays away over data the phone holds, and comes for a read that fails with the network there | site/src/lib/failure-notice.core.ts:105 | `const isLeftToOfflineBanner = read.isHeld && read.isCutOff;` | PASS |
| A09 | Behaviour 7 | The red line comes for data the phone does **not** hold | site/src/lib/failure-notice.store.ts:120 | `isHeld: query.state.data !== undefined,` ignores `onlyOf`. **Failing case:** the first opening of this version is offline, over an earlier copy that holds the entries of setlist A only, and the member opens setlist B. `useBandRead` rightly answers `unread` and `ReadStatus` draws nothing for it, but the list is defined, so the red line is silent. Probe on `/setlists/<B>`: the page shows its title and the tabs "Songs", "Lineup", "My part" over nothing, state `"onlyOf":["5555…0001"]`, `"status":"error"`, and `says readFailed false`. The member sees an empty setlist with no reason, which is the 2026-12-17 defect. Introduced by `af516d8f0` | FAIL (blocking) |
| A10 | Behaviour 8 | Shown at once, kept on disk, sent once, in order | band/band-changes.setup.ts:115 | `const executor = startOfflineExecutor({ … storage, leaderElection: leader, jitter: false, shouldRetry: () => true,` | PASS |
| A11 | Behaviour 9 | Only the fields a member changed leave, over the update requests | queries/catalog-change-requests.queries.ts:34 | `const { id, changes } = readSubject(change, 'songs'); … json: { ...changes }`. The pairs sent together (`selectHolding`, `selectPassage`) are one field by a written invariant | PASS |
| A12 | Behaviour 9 | When two members changed different fields of one thing, both hold: the setlist's vote | queries/setlist-change-requests.queries.ts:197 | `json: { status: row.status, targetSongCount }` sends `status` even when only the number of songs changed. **Failing case:** Anna, offline on a vote in progress, sets "How many songs?" from 8 to 10. Boris closes the vote. Anna's network returns. Probe on the real API: `after close … "status":"locked","targetSongCount":8`, then `after the target arrived … "status":"voting","targetSongCount":10`. The closed vote is open again, with no message. The route requires `status`, and `change-requests.queries.test.tsx:914` asserts the wrong body. The body is pre-existing; the rule it breaks is this spec's | FAIL (blocking) |
| A13 | Behaviour 10 | An order applies to a changed setlist, the added song after the one it followed, or first | domain/setlist-order.core.ts:53 | `const slot = followedId === undefined ? 0 : merged.indexOf(followedId) + 1; merged.splice(slot, 0, id);` | PASS |
| A14 | Behaviour 11 | One message naming what was deleted, following the links | band/deleted-things.core.ts:30 | `const gone = refused.metadata.things.filter(…)`, `return gone.findLast(() => isNeeded) ?? null;`. It leaves the disk at `noteShown` (band/told-refusals.store.ts:89) | PASS |
| A15 | Behaviour 12 | Another refusal stays until dropped, sent again, or replaced by a success | band/refused-changes.core.ts:172 | `return refusedSubject.type === subject.type && isWithin(refusedSubject.changes, subject.changes);` | PASS |
| A16 | Behaviour 13 | Set aside after eight answers of 500, about two minutes, then the next leave | band/change-verdict.core.ts:44 | `if (serverErrors >= SERVER_ERRORS_BEFORE_SETTING_ASIDE) return { kind: 'set-aside' };` with the constant at 8 and waits of 127 s in all | PASS |
| A17 | Behaviour 14 | Every control of the list is greyed with an offline icon | site/src/components/atoms/Button.tsx:40 | `const isCutOff = needsNetwork && !isOnline;`, used by takes, charts, posters, password, passkeys, feeds and rounds. The searches, the free slots and the past friends read `useIsOnline` or `useAreFriendsOutOfReach` | PASS |
| A18 | Behaviour 15 | Online but cut: usable, then "needs the network" | site/src/lib/failure-notice.core.ts:123 | `return selectUnkeptFailureKey(untold.error, 'common.writeFailed');` | PASS |
| A19 | Behaviour 16 | A recorded take keeps its own queue | site/src/lib/take-queue.setup.ts:37 | `onCreated: writeCreatedTake,` is the only change. `POST /api/takes` stays `'has-its-own-queue'` | PASS |
| A20 | Against the merged spec | One tab writes to disk, the others wait in memory; the next takes over | band/change-leader.adapter.ts:52, band/other-tab-send.setup.ts:12 | `turn = tabLocks.request(LOCK_NAME, { signal: release.signal }, takeOver)` and `scope: ONE_LINE, … retry: true` | PASS |
| A21 | Files: `queries/` | Each module becomes a collection with live queries | queries/songs.queries.ts:38 | `const { data: songs } = useLiveQuery((query) => query.from({ song: collections.songs })…` | PASS |
| A22 | Files: `outbox*`, `kept-changes-over-read.core.ts`, `offline-reading.queries.ts` removed | The hand-written outbox is gone | site/src/lib/ | `ls site/src/lib \| grep -i outbox` prints nothing, and the two other names no longer exist. `startOfflineExecutor` is imported in one file | PASS |
| A23 | Files: `api/src/setlists/` | The order accepts a setlist that changed | api/src/setlists/setlist-entry.service.ts:197 | `export type ReorderResult = { kind: 'ok'; orderedIds: string[] } \| { kind: 'not-found' };` | PASS |
| A24 | Files: `domain/` | The group of each read route | domain/read-group.core.ts:59 | `export const READ_GROUPS: Readonly<Record<string, ReadGroup>> = {` | PASS |
| A25 | Database, Records | None | api/src/database | `git diff --stat` on the folder is empty | PASS |
| A26 | Risk: old outbox | What waits there still leaves, once | band/earlier-outbox.setup.ts:69 | `const isCopied = await whenCopied; return isCopied && (await disk.remove(key)).kind === 'done';` under the old key | PASS |
| A27 | Risk: Safari on an iPhone, installed app | Data and changes survive a restart | browser/restart.browser.test.ts:54 | Passes here on Chromium. The WebKit run is the CI job `pragma-band`, and no engine here is an installed app | UNVERIFIABLE |
| A28 | Risk: sparing inside `/api/read-batch` | A 304 per item | api/src/read-batch/read-batch.service.ts:34 | `const etag = response.headers.get(ETAG_HEADER);` … `...(etag === null ? {} : { etag }),` | PASS |
| A29 | Analytics | Wait and tries in the wide event | api/src/idempotent-writes/idempotent-writes.core.ts:103 | `'kept_write.waited_ms': readWholeNumber(sent.waitedMilliseconds), 'kept_write.tries': readWholeNumber(sent.tries),` | PASS |
| A30 | Zero-defect | The five alerts | site/src/observability/error-reporting.adapter.ts | `CHANGE_STORAGE_FAILED` holds `KeptChangeNotWritten`; `BAND_ALERT` holds `KeptChangeSetAside`, `KeptChangeRefusedAfterRestart`, `KeptChangeStillWaiting`, `BandListsOpenedEmpty` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` and `grep -nE '\bas '` over the changed files | every hit is prose or a test title | PASS |
| B03 | Standards checklist: "`reviewer` checks that untrusted input is parsed with Zod rather than annotated into shape" (03) | read in full | `function isRowOf<Row extends object>(value: object): value is Row { return Object.keys(value).length > 0; }` at band/band-collections.setup.ts:109, and the same predicate at queries/change-request-body.core.ts:16. A row read back from IndexedDB is declared a `BandRow` because it has one key. Introduced: this branch; Fix size: 2 definitions, 5 uses | FAIL (non-blocking) |
| B04 | Standards checklist: "`reviewer` checks that a boolean name is not negated" (01) | read in full | `return (presence === 'gone' \|\| isAnsweredGone) && !isNeverCreated(thing, refusals);` at band/deleted-things.core.ts:33; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | Standards checklist: the other `reviewer` bullets | each changed source, `VOCABULARY.md` and `INVARIANTS.md` read against them | no finding. The new vocabulary terms and invariants match the code and name tests that assert them | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 6d0c7063f62c0de1d439ca60e52de1a7f9a891fd --coverage --reporter=verbose` (642 files, 6,574 tests, coverage 100%) | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 6d0c7063f62c0de1d439ca60e52de1a7f9a891fd --reporter=verbose` (69 files, 742 tests, `test/two-members.test.ts` among them) | 0 | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core`, because the lockfile moved its dependencies (642 files, 6,574 tests) | 0 | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:browser`, Chromium only (2 files, 6 tests) | 0 | PASS |
| C05 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed 6d0c7063f62c0de1d439ca60e52de1a7f9a891fd --reporter=verbose` (9 files, 122 tests) | 0 | PASS |
| C06 | @borso-app/mois-des-darons | `vitest run --project core site/src/lib/queries/account.queries.test.tsx` (1 file, 2 tests) | 0 | PASS |
| C07 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | 0 missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: every list is loaded after signing in, no page opened | `beforeAll` of site/src/routes/band-without-network.test.tsx: `listKeptCollections(phone.diskAfterSignIn).length === BAND_COLLECTION_NAMES.length`, else it throws | PASS |
| D02 | 1, input metric: a read route in neither group fails | `puts every read route in one group…` api/src/read-batch/read-group-coverage.test.ts:35: `expect(listMountedReads().filter((path) => READ_GROUPS[path] === undefined)).toStrictEqual([])` | PASS |
| D03 | 2: next concert only, past ones leave | `keep the friends of the concert of the day until midnight in Paris, then drop them with no network` band/band-collections.test.ts:112: `expect(JSON.stringify(dehydrate(dayAfter))).not.toContain('zoe@example.com')` | PASS |
| D04 | 3: each screen opens and shows its data | `shows on %s, never opened before, all that it shows with the network` band-without-network.test.tsx: `expect(listMissing(…)).toEqual([])`, over addresses read from `App.tsx` | PASS |
| D05 | 4: kept however long the app stays closed | `keeps the band and the session however long the app stays closed` site/src/lib/query-client.setup.test.tsx:208: 400 days, then `toStrictEqual(songs)` | PASS |
| D06 | 4: signing out erases it | `drops the band data it held and the copy saved on the phone…` query-client.setup.test.tsx:141: `expect(await bandRowsStorage.getItem(PERSISTED_CACHE_KEY)).toBeNull()` | PASS |
| D07 | 5: a new version erases nothing | `shows the stage after a new version of the app came out that day` and `shows the setlist at the first opening of the version that moves the copy to another place`, band-without-network.test.tsx: `toContain('Dreams')` | PASS |
| D08 | 6: changed lists are read again when the network returns | `asks for no ticket while the phone is offline, and reads everything again once back` site/src/lib/live-invalidation.setup.test.ts:208: `expect(isInvalidated(…, ['songs', 'list'])).toBe(true)` | PASS |
| D09 | 6: an unchanged list is not read again while the connection is open | `invalidates the queries that read what a message says was written, and only those` live-invalidation.setup.test.ts:127: `expect(isInvalidated(…, ['songs', 'list'])).toBe(false)` | PASS |
| D10 | 7: "Offline", and the date from another day | `adds the day of the last sync once midnight has passed in Paris` site/src/components/molecules/offline-banner.core.test.ts:16; `dates the data that is not from the same day, only while offline` OfflineBanner.test.tsx:34 | PASS |
| D11 | 7: no red line over held data | `leaves a failed read over held data to the offline banner…` site/src/components/organisms/FailureNotice.test.tsx: `expect(screen.queryByRole('alert')).toBeNull()` | PASS |
| D12 | 7: the red line for data the phone does not hold | `tells a failed read when the phone holds nothing of it` covers a list never read. No test opens a part that a partly known list lacks, and the probe of A09 shows that case is silent | FAIL (blocking) |
| D13 | 7: the red line for a read that fails with the network there | `tells a failed read over a saved copy` FailureNotice.test.tsx: `findByText(READ_FAILED)` | PASS |
| D14 | 8: shows at once, survives closing, leaves once in order | `shows the changes made with no network after a restart, and sends each once in order when it returns` band/band-changes.test.ts:120: `expect(new Set(server.sent.map(({ key }) => key)).size).toBe(3)` | PASS |
| D15 | 9: only the changed fields leave | `sends only the fields that changed, once, with the key and the wait` band-changes.test.ts:87: `body: { title: 'Karma' }`. For the vote, see A12 | PASS |
| D16 | 9: two members, two fields, both hold | `keeps the chord one corrected and the key the other changed` test/two-members.test.ts:138: `toMatchObject(both)` | PASS |
| D17 | 9: same field, the last to arrive wins, no message | `keeps the last value to arrive when both changed the same field, without a message` two-members.test.ts:157: `expect(phone.refusals()).toEqual([])` | PASS |
| D18 | 10: applies though songs were added or removed | `keeps the new order of one, the song the other added after the one it followed, and the removal` two-members.test.ts:230 | PASS |
| D19 | 10: first when it was first | `mergeOrder` › `puts an added item first first` domain/setlist-order.core.test.ts:75: `'xabc', 'cba', 'xcba'` | PASS |
| D20 | 10: between two orders, the last to arrive wins | `applies one of two reorders sent at the same moment whole, never a mix of both` api/src/setlists/setlists.controller.test.ts:225: `expect([reversed, rotated]).toContainEqual(…)`. **structural:** no version is compared any more (setlist-entry.service.ts:209) | PASS |
| D21 | 11: one message, names the thing, shows what was typed | `says once that the song was deleted, with the note typed on it` two-members.test.ts:267: `{ deleted: { name: 'Second' }, typedTexts: ['Slower tonight'] }` | PASS |
| D22 | 11: leaves by itself once seen | `wait for the next opening when nobody saw them, and only then` band/told-refusals.store.test.ts:73: `expect(readBandRefusals()).toEqual([])` | PASS |
| D23 | 11: the lane of a clip, the song of an entry, of a commented take | `names %s` band/deleted-things.core.test.ts:52, one case each | PASS |
| D24 | 12: stays until dropped, sent again or replaced | band-changes.test.ts:225 `forgets a refusal once the same field was changed with success` and :237 `sends a change refused with %i again with %s`; RefusedChangeNotice.test.tsx:24 names the control that drops it | PASS |
| D25 | 13: eight tries in about two minutes, then the next leave | `sets a change aside after eight answers of 500 in about two minutes…` band-changes.test.ts:164: `toHaveLength(7)` at 120 s, `toHaveLength(8)` after, `await behind` | PASS |
| D26 | 13: said not saved, sent again or dropped | RefusedChangeNotice.test.tsx:41 `says that a change set aside was not saved, never that it was refused, and offers to send it again` | PASS |
| D27 | 14: each control greyed, then back | `is greyed with an icon, then back by itself: $what` site/src/needs-network.test.tsx:299: `toHaveProperty('disabled', true)`, then `false`. The takes, the free slots, the live vote and the past friends have their own cases (:365 to :489) | PASS |
| D28 | 14: Deezer greyed in the form of an inspiration | (none found). `needs-network.test.tsx:322` renders the new song and the setlist picker, and `InspirationForm.test.tsx` never goes offline. So `isSearchCutOff` of `InspirationForm.tsx` could answer `false` with every test green (inferred, not run) | FAIL (non-blocking) |
| D29 | 15: usable while online, then says it needs the network, nothing lost | `says that it needs the network when the request is cut, and keeps what was typed` PasswordChangeAction.test.tsx:42: `toHaveProperty('value', CURRENT)` | PASS |
| D30 | 16: a take keeps its queue | site/src/lib/take-queue.store.test.ts:120: `expect(settings.onCreated).toHaveBeenCalledWith({ id: 'take-1' })`; the queue's tests are unchanged | PASS |
| D31 | Merged spec: a second tab waits in memory, the next one leads | band-changes.test.ts:351; browser/restart.browser.test.ts:147 | PASS |
| D32 | Merged spec: a later change no longer waits behind one set aside | site/src/lib/kept-writes.test.tsx:298: `toEqual({ ...FIRST_TASK, notes: 'Later' })` | PASS |
| D33 | Merged spec: the banner counts the disk and its own tab | band-changes.test.ts:384: `countWaiting(false)).toBe(3)` | PASS |
| D34 | Old outbox handed over, once | band/earlier-outbox.test.ts:101 and :136; browser/restart.browser.test.ts:87 | PASS |
| D35 | Alerts: disk, refused after restart, set aside, 24 hours, opened empty; a cut stays silent | band-changes.test.ts:414, :429, :445; band/held-lists.adapter.test.ts:34; error-reporting.adapter.test.ts:285, :312 | PASS |
| D36 | Wait and tries in the wide event | api/src/idempotent-writes/idempotent-writes.middleware.test.ts:301 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `reorderEntries` (api/src/setlists/setlist-entry.service.ts:199) | Check-then-write | `const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);` writes the setlist row before the order is read. Concurrent test: setlists.controller.test.ts:225 | PASS |
| E02 | `catalogueComposition` (api/src/compositions/compositions.service.ts) | Check-then-write | `findClaimedCompositionWithin(executor, id)` before `claimed.songId !== null`. Concurrent test: compositions.controller.test.ts:206 | PASS |
| E03 | `copyGearItems` (api/src/gear-items/gear-items.service.ts) | Check-then-write | `didClaimConcertWithin(executor, targetSessionId)` before the empty check. Concurrent test: gear-items.controller.test.ts:522 | PASS |
| E04 | `moveClip` → `findMovedClipWithin` (api/src/sketches/sketches.repository.ts) | Check-then-write | One conditional `UPDATE … WHERE … RETURNING`, and the lane is claimed when it is named. Concurrent test: sketches.controller.test.ts:280 | PASS |
| E05 | `updateInspiration` (api/src/inspirations/inspirations.service.ts) | Check-then-write | One `UPDATE` by key through `didUpdateInspirationWithin`, with no rule read first | PASS |
| E06 | `closeVote` → `replaceEntriesWithProposal` (api/src/setlists/voting.service.ts:202) | Check-then-write | `if (resolveSetlistStatus(setlist.status) !== SETLIST_VOTING) return { kind: 'not-voting' };` is read outside the transaction that deletes and inserts. Failing case: `POST /api/setlists/:id/close` three times at once with 1, 1 and 2 songs. Probe on the local Postgres: `closes 200,200,200 entries 4`, five times out of six, where one close leaves 2 at most. On DSQL, the writes to the setlist row should conflict and the wrapper run the transaction again, so the last close wins with a 200 in place of a 409 (inferred, not run). No concurrent test. Introduced: pre-existing, and this branch changes the rows it inserts. Graded non-blocking because the spec states no rule here and the doubled rows are shown on Postgres only | FAIL (non-blocking) |
| E07 | Idempotent write gate, headers added | Check-then-write | Unchanged claim by primary key. `applies once when two sends arrive together…` idempotent-writes.middleware.test.ts:132 | PASS |
| E08 | Module state in the changed `api/` and `domain/` files | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` prints nothing | PASS |

## Blocking findings

- A09 — With no network, a setlist the earlier copy does not hold opens empty with no red line, because `isHeld` ignores that the list is known in part.
- A12 — Changing the number of songs of a vote offline also sends its status, so it reopens a vote another member closed meanwhile.
- D12 — No test opens a part that a partly known list lacks, the case of A09.

## Non-blocking findings

- B03 — `isRowOf` declares a row read from the disk to be a `BandRow` because it has one key.
- B04 — `isNeverCreated` is read under a `!`.
- D28 — No test covers the greyed Deezer search in the form of an inspiration.
- E06 — Two closes of one vote at once both pass the check, pre-existing.

## Notes

- A27 is UNVERIFIABLE here. WebKit runs in the CI job `pragma-band`, whose result I did not read, and an installed app on an iPhone stays a gap the plan already names.
- Question on behaviour 9: are the instruments of one member, and the friends counted by member on a concert, one field each? Both are sent whole, so two members who each add one keep only the last to arrive. The spec does not say.
- Question on `scoreSong` (api/src/setlists/voting.service.ts), which this branch does not change: the budget is judged on votes read before the write. Can one member score from two devices at once and pass the budget?
- The spec is silent on the ids the phone gives to a catalogued song, to gear copies and to closed-vote entries. The code needs them so the rows can be edited before the server answers.
- The diff also edits a writing rule in the root `CLAUDE.md` and `docs/knowledge/dynamic-workflow-feature-pipeline.md`. Neither is in the spec or the plan.

## Verdict: FAIL
