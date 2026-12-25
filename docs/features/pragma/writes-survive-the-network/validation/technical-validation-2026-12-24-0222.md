# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: b82c1b66b3c2d96e29c8108572cef68ef81af4f4
- Run at: 2026-12-24T03:02:57Z
- Round: 1
- Reviewed: e0b963ccf91dc5f45d238744fc00962a5bfefb2c
- Touched workspaces: `@borso-app/pragma` for the feature. The merge resolution also edits talos and last-loop-lepin sources, tests of banana-rush, borsouvertures and skull-king, `scripts/quality/` and `pnpm-lock.yaml`

3 use cases routed to /visual-validation; out of scope for this report. They are the banner and the notice at 375 px, the buttons under a setlist and its running order at 320 px in French, and the concert screens in a real browser with no network.

The range holds one feature commit, `463ccf663`, and one merge of `main`, `e0b963ccf`. That commit changes no file under `apps/pragma/api` or `apps/pragma/domain`. The rows cover it and the conflict resolution, read with `git show --remerge-diff e0b963ccf`. What `main` brought unchanged is not reviewed. `S` is `apps/pragma/site/src`, `A` is `apps/pragma/api/src`.

Behaviours 13 to 17 are no part of the plan, so their files are taken from the diff.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 13 | Once signed in, the app loads everything the evening shows | S/lib/queries/offline-reading.queries.ts:51, mounted at S/App.tsx:55 | `useQueries({ queries: listWhen(isMember, SHARED_LISTS) });` then the next session, its gear, its setlists, their entries and breaks | PASS |
| A02 | 13 | Every song is on the phone, with no request per song | S/lib/queries/songs.queries.ts:53 | `if (isBehindList) writeKeepingStaleness(client, songKeys.byId(song.id), { song });` | PASS |
| A03 | 14 | Read again when the app opens | S/lib/queries/offline-reading.queries.ts:29 | `refetchOnMount: 'always',` | PASS |
| A04 | 14 | Read again on a live change, and when the connection reopens, shown or not | S/lib/live-invalidation.setup.ts, `apply` | `void client.invalidateQueries(filter);` refetches the read-ahead reads, because `useQueries` keeps each one active | PASS |
| A05 | 15 | The copy stays through failed reads, and is read again by itself | S/lib/query-client.setup.ts:60 | `refetchInterval: (query) => selectNetworkRetryDelay(query, readMemberPresence().isPresent()),` | PASS |
| A06 | 15 | "The wait between two attempts doubles from one second" | S/lib/queries/network-retry.core.ts:26 | `return selectRetryDelay(read.state.errorUpdateCount);`. The query library never puts that count back to zero after a success, so the wait does not start from one second at the next cut. **Failing case:** the app stays open through three cuts of 2.5 s, each recovered. At the fourth, the setlist list is read again 14.5 s after the network is back, and at the fifth 28.5 s, where the first took 0.5 s. Measured on the real `queryClient` with fake timers: 501, 2,501, 6,501, 14,501, 28,501, 28,501 ms. Closing and opening the app keeps the count (6 before, 6 after). It happens when the browser sends no `online` event, as on a poor signal. With that event the read leaves at once (0 ms measured). Introduced: this branch for the read-ahead reads, whose deleted loop started again from one second; pre-existing for the reads a screen shows | FAIL (blocking) |
| A07 | 16 | A new version opens on the kept copy | S/lib/query-client.setup.ts, `restoreKeptReads` | `return kept === undefined ? undefined : reopenKeptReads(kept, __BUILD_VERSION__);` | PASS |
| A08 | 17 | The worker stays alive after three seconds, to store the late version | apps/pragma/site/public/sw.js:135 | `event.waitUntil(loadedWhole.catch(() => undefined));` | PASS |
| A09 | 11, 12 | A failed read that no screen shows raises no notice | S/lib/failure-notice.core.ts, `isShownOnScreen` | `const isReadByScreen = read.observers.some(({ options }) => options.meta?.isReadAhead !== true);` Probe: four cuts, no alert on the page | PASS |
| A10 | Data: creates | The merge keeps the `id` the phone chose, inside the transactions `main` added | A/sessions/sessions.repository.ts:109, A/bars/bars.repository.ts:144 | `.onConflictDoNothing({ target: sessionTable.id })` | PASS |
| A11 | Data: creates | The merge announces a create once | A/sessions/sessions.service.ts:113 | `if (isNew) await notifySessionWritten('session-created', session, actor);` | PASS |
| A12 | Data: `idempotent_write` | The table survives the renumbering after the 0039 of `main` | A/database/migrations/0040_idempotent_write.sql | `"key" uuid PRIMARY KEY` under `CREATE TABLE IF NOT EXISTS`; the file is renamed with no change of content | PASS |
| A13 | 8 | A refusal is said in one place after the merge | S/components/organisms/GearStageBoard.tsx:270 | `<FailureNotice place="in-scene" />`, and the page notice stands back through `hasSceneNotice`. The per-sheet `failure` props of `main` are gone | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 217 changed files | exit 0 | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the changed files | two matches, both prose in comments | PASS |
| B03 | Types | `@borso-app/pragma` typecheck | exit 0 | PASS |
| B04 | Unused code | `knip` | exit 0 | PASS |
| B05 | Interface texts | `check-copy-length.ts` against the merged `main` | "no new text is too long" | PASS |
| B06 | Vocabulary and invariants | `scripts/check-vocabulary-paths.sh` | exit 0. The *Offline reading* entry read against the code is true | PASS |
| B07 | Standards checklist, feature commit | every source file `463ccf663` changes, read in full | no finding | PASS |
| B08 | Standards checklist, merge resolution | conflict hunks read, and only some of the files in full | no finding in the hunks. The rest of those files was not read against the checklist, see Notes | UNVERIFIABLE |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` | 0, 224 files, 2,430 tests, coverage 100% | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed <base> --reporter=verbose` | 0, 65 files, 708 tests | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh <base>` on the gated files of the feature and the resolution that differ from the base | 0, 8 files, 301 mutants killed, none survived | PASS |
| C04 | talos, last-loop-lepin | `run test:e2e --changed <base> --reporter=verbose` | 0 and 0, 313 and 425 tests | PASS |
| C05 | talos, last-loop-lepin, skull-king, banana-rush, borsouvertures, archipel, mois-des-darons | `exec vitest run --project core`, because `pnpm-lock.yaml` changed | 0 for each: 1,850, 1,891, 691, 476, 2,577, 3,260 and 982 tests | PASS |
| C06 | pragma, and the APIs of talos and last-loop-lepin | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: on the disk before the request leaves | "writes a change to the disk before its request leaves, and forgets it once answered", S/lib/outbox.store.test.ts:106, `expect(phone.rowsAtSend).toEqual([[phone.sent[0]?.key]]);` | PASS |
| D02 | 1: stays until the server answers | "keeps the change on the disk until the server answers", outbox.store.test.ts:118, `expect(phone.database.rows.size).toBe(1);` | PASS |
| D03 | 2: a cut undoes nothing, and the change is sent again | "survives a network that drops during the request", S/lib/kept-writes.test.tsx:130, `expect(server.tasks.get('task-1')?.title).toBe('New title');` | PASS |
| D04 | 2: the same for 408, 429, 500, 502, 503, 504 | "sends again after a %i", S/lib/outbox.core.test.ts:166, `expect(judgeAttempt(status)).toBe('retry');` | PASS |
| D05 | 2: set aside after five 500 over ten minutes | "sets a change aside at the fifth 500, once ten minutes have passed since the first", outbox.core.test.ts:214, `expect(judgeServerError(failing(4), 500, 15 * MINUTE - 1).isSetAside).toBe(false);` | PASS |
| D06 | 2: sent again or dropped by the member | outbox.store.test.ts:409, `toEqual(['C', 'A', 'B'])`, and :428 for the drop | PASS |
| D07 | 2: no cut sets a change aside | "waits as long as the network is cut", outbox.store.test.ts:484, `toMatchObject({ waitingCount: 1, refused: [] })` | PASS |
| D08 | 3: waiting changes leave first, in order, then fresh reads | "sends the changes of a closed app first at the next opening, in their order", outbox.store.test.ts:215, `expect(phone.titles()).toEqual(['A', 'B', 'C', 'D']);` and `expect(refreshed).toEqual(['tasks']);` | PASS |
| D09 | 4: one at a time under a root, no other root held | "sends one change of a root at a time, and never holds another root", outbox.store.test.ts:179, `expect(phone.titles()).toEqual(['A', 'Song']);` | PASS |
| D10 | 4: later changes of the row wait behind one set aside | "sets the change aside after ten minutes, holds its row and lets the others go", outbox.store.test.ts:387, `toEqual(['C'])` | PASS |
| D11 | 4: an unreadable disk lets new changes leave | "tells Sentry once when it keeps failing, lets new changes leave, and sends another row later", outbox.store.test.ts:514, `expect(phone.titles()).toEqual(['B']);` | PASS |
| D12 | 4: an older change never leaves after a newer one | "never lets an older change overwrite a newer one of its row that already left", S/lib/outbox-pairs.store.test.ts:103, `toMatchObject({ waitingCount: 0, ...A_SET_ASIDE })` | PASS |
| D13 | 5: sent twice, applied once | "applies a write sent twice once, and answers the same both times", A/idempotent-writes/idempotent-writes.middleware.test.ts:93, `expect(await countTasks()).toBe(1);` | PASS |
| D14 | 5: the first answer, whatever changed in between | "does not write the first value again over what another member wrote since", same file:105, `expect(task?.title).toBe('Theirs');` | PASS |
| D15 | 6: a row added offline is edited or deleted | "lets a task added with no network be renamed and deleted before the server knows it", kept-writes.test.tsx:217, `toEqual(['Old title', 'Renamed'])` | PASS |
| D16 | 6: a row added offline is moved | "can be moved before the server knows it, and arrives at its new place", S/lib/kept-setlist-writes.test.tsx:110, `expect(server.songs()).toEqual(['song-3', 'song-1', 'song-2']);` | PASS |
| D17 | 6: a new composition opens at once | "lists a new composition and opens its empty sketch at once, …", S/lib/queries/compositions.queries.test.tsx:92, `toMatchObject({ sketch: { composition: { id: NEW_ID, …` | PASS |
| D18 | 6: the form is locked until the answer or the keeping | "locks the form while its row is created, until the answer, a refusal or the keeping", S/lib/outbox-saving.setup.test.ts:47, `expect(isLocked()).toBe(true);` | PASS |
| D19 | 7: the banner counts what waits, and no longer says read only | S/components/molecules/OfflineBanner.test.tsx:16 and :24, `toBe('Offline3 changes waiting to be sent')`, `not.toMatch(/read only/i)` | PASS |
| D20 | 7: a form never kept says it needs the network | "says that it needs the network when the request is cut, and keeps what was typed", S/components/organisms/PasswordChangeAction.test.tsx:42, `toHaveProperty('value', NEXT)` | PASS |
| D21 | 8: a refusal after a restart is said | "says and reports a refusal received after a restart, …", outbox.store.test.ts:335, `expect(reopened.read().refused).toHaveLength(1);` | PASS |
| D22 | 8: said once over an open sheet, with the words typed | "names a refused change and shows what was typed, over an open sheet, once", S/components/organisms/refused-changes.test.tsx:77, `expect(screen.getAllByRole('alert')).toHaveLength(1);` | PASS |
| D23 | 8: the words show once the form that said it closes | same file:102, `expect(alert.textContent).toContain('Strings');` | PASS |
| D24 | 8: gone once the same change succeeds, counted once | outbox.store.test.ts:299, `expect(outbox.read().refused).toEqual([]);`, and :288 | PASS |
| D25 | 8: kept, then saved only after the answer | S/components/organisms/ContactDetailsCard.test.tsx:71, `expect(screen.queryByText('Contact details saved.')).toBeNull();` | PASS |
| D26 | 9: no secret on the disk | outbox.core.test.ts:84, `expect(toChangeRequest(url, init, '')).toBeNull();` | PASS |
| D27 | 9: another member neither sees nor sends it | "keeps the change for the same member, and hides it from another one", outbox.store.test.ts:567, `expect(phone.sent).toEqual([]);` | PASS |
| D28 | 10: every route in one group, no exception without a route | A/idempotent-writes/kept-write-coverage.test.ts:26 and :34, `expect(undecided).toStrictEqual([]);` | PASS |
| D29 | 11: a failed read keeps the copy and is read again | "shows the saved copy while a read fails on the network, and reads again by itself", kept-writes.test.tsx:298, `toEqual(['Old title', 'Added elsewhere'])` | PASS |
| D30 | 11: nine minutes without a gesture, then at once | "is asked again while a member is there, …", S/lib/query-client.setup.test.tsx, `expect(read).toHaveBeenCalledTimes(1);` after a `pointerdown` | PASS |
| D31 | 11: never says empty or zero for an unread list | S/unread-lists.test.tsx:275, `not.toContain(emptySentence)` | PASS |
| D32 | 11: a new attempt keeps the screen and its sheet | "keeps the page and the sheet open over it while a failed read tries again", S/routes/sessions/SessionDetailPage.test.tsx:174, `expect(screen.queryByText('Loading…')).toBeNull();` and the dialog still there | PASS |
| D33 | 12: a change not written to disk is reported | outbox.store.test.ts:601, `toMatchObject([{ kind: 'not-kept' }])` | PASS |
| D34 | 12: reported after 24 hours, silent before | outbox.store.test.ts:610 and :616, `toEqual(['overdue'])`, `expect(phone.alerts).toEqual([]);` | PASS |
| D35 | 12: an alert raised offline is delivered, even by a later opening | outbox.store.test.ts:744, `expect(phone.alerts).toEqual([]);` then `toEqual(['overdue'])` | PASS |
| D36 | 13: all the evening's reads are made | "reads the shared lists, then the next session, its gear, its setlists, and all a setlist shows", S/lib/queries/offline-reading.queries.test.tsx:95, `expect(listRequestedPaths(stub)).toEqual([`. Red probes that removed the notes, then the breaks, failed tests | PASS |
| D37 | 13: the four screens need no network | "%s asks for nothing the phone does not hold", S/routes/concert-without-network.test.tsx:226, `expect(listReadsWithNothingToShow()).toEqual([]);` | PASS |
| D38 | 13: the note sheet reads the same list | "opens the note of a transition, ready to be changed", same file:239, `toHaveProperty('value', 'Straight into it')` | PASS |
| D39 | 13: the application runs the read-ahead | (none found) Each test mounts an `OpenApp` of its own. With `<OfflineReading />` taken out of `App.tsx`, the 84 tests selected around it and the 120 of the three files that render `App` all pass, so behaviours 13 to 15 stop with green tests. Lint reports the component left unused, which catches that one edit | FAIL (non-blocking) |
| D40 | 14: read again at the opening, a moment after the last read | "reads everything again when the app opens on a copy saved a moment ago", concert-without-network.test.tsx:249. It fails without `refetchOnMount` | PASS |
| D41 | 14: read again on a change, no screen showing it | "is read again once a change made it outdated, though no screen shows it", query-client.setup.test.tsx:223, `toContain('/api/setlists')` | PASS |
| D42 | 14: the reopened connection makes everything outdated | "closes the socket when the page is hidden, and invalidates everything when it opens again", S/lib/live-invalidation.setup.test.ts:141, `toBe(true)` | PASS |
| D43 | 15: the copy survives several openings with no network | "still shows the setlist when the app is opened a third time, after reads the network cut", concert-without-network.test.tsx:209, `toContain('Maniac')` | PASS |
| D44 | 15: read again by itself, shown or not | "is read again by itself once the network answers, …", query-client.setup.test.tsx:230. It fails without `refetchInterval` | PASS |
| D45 | 15: the wait doubles from one second at each cut | (none found) No test cuts the network a second time after a recovery. The test of D44 allows 60 s for the reading to come back. The test of the deleted loop that asserted one second, then two, went with it. See A06 | FAIL (blocking) |
| D46 | 16: a new version opens on the kept copy, all to be read again | "opens what an earlier version kept, all to be read again", S/lib/queries/persisted-query.core.test.ts:80, `expect(reopened.buster).toBe('build-2');`, and the "new version" case of concert-without-network.test.tsx:191 | PASS |
| D47 | 16: "reset" forgets the copy | S/lib/recovery.adapter.test.ts:46, `toEqual([['pragma.query-cache']])` | PASS |
| D48 | 17: the new version only once whole | "opens the new version once it is whole on the phone", S/sw/service-worker.test.ts:209, and :218 for a version not whole, `toBe(OLD_ENTRY)` | PASS |
| D49 | 17: after three seconds, the held version, then the new one next time | "stays alive after the three seconds, and keeps the version that arrived late", same file:255, `expect(isWorkDone).toBe(false);`. It now fails without `waitUntil`, which closes R10 of the last review | PASS |
| D50 | 17: site down, and addresses the server answers | same file:282, `toBe(OLD_ENTRY)`, and :298, `toBeUndefined()` | PASS |
| D51 | A failed read-ahead raises no notice | `isShownOnScreen` is tested alone, failure-notice.core.test.ts:218. No test holds the flag on the reads. With `isReadAhead: false`, 78 tests pass and each cut shows "The latest data could not be loaded. Check the connection." for data no screen shows (measured) | FAIL (non-blocking) |
| D52 | The consent page keeps its answer when it draws again | (none found) With the former `<View />` back, the 6 tests of the page pass. The spec does not name this change | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `claimWrite` → `didClaimWrite` (A/idempotent-writes/idempotent-writes.repository.ts:21) | Check-then-write | Primary key claimed with `.onConflictDoNothing()`, and losing it is the refusal. Test "applies once when two sends arrive together, and tells the second to come back", idempotent-writes.middleware.test.ts:132, `toStrictEqual([201, 503])` and `expect(countRuns()).toBe(1);` | PASS |
| E02 | `didTakeOverClaim` (same file) | Check-then-write | One conditional `update … where(isStillHeld(abandoned)).returning(…)` decides | PASS |
| E03 | Creates of tasks, bars, songs, sessions, setlists, instruments, improvements and members | Two creates of one `id` | Primary key, `.onConflictDoNothing({ target: <table>.id })`. Test "writes one $name when two creates of one identifier arrive together", A/idempotent-writes/given-ids.controller.test.ts:146, holds the table until both wait, then `toStrictEqual([201, 201])` and `toHaveBeenCalledTimes(notices)` | PASS |
| E04 | Comments of a take (A/takes/takes.repository.ts:200) | Same | Primary key. given-ids.controller.test.ts:324, `Promise.all([commentTake(), commentTake()])`, then one notice | PASS |
| E05 | `appendEntry`, `addEntries`, `insertBreak` (A/setlists/setlist-entry.service.ts, setlist-break.service.ts) | Look up a known `id`, then insert | `didClaimSetlistWithin` writes the setlist row first in the transaction, so two adds to one setlist conflict and one runs again. Concurrent adds at A/setlists/setlists.controller.test.ts:193 and setlists.batch.controller.test.ts:138. See Notes for one identical `id` | PASS |
| E06 | talos `didClaimChangeBatch` (apps/talos/api/src/memory/memory-write.repository.ts:254), touched by the merge | Check-then-write | Primary key. Test "applies a batch once when two sends of it land at once, …", apps/talos/api/src/agent/agent.controller.test.ts:159 | PASS |
| E07 | Module-level state | Per-process rule | A grep of the nine pragma API slices the feature writes through finds no module-level `Map`, `Set` or `let` | PASS |

## Blocking findings

- A06 — After a few recovered cuts, the phone waits up to 28.5 s to read the setlist again once the network is back, where the spec starts each wait from one second.
- D45 — No test cuts the network again after a recovery, so A06 passes the suite.

## Non-blocking findings

- D39 — No test fails when the application stops mounting the read-ahead.
- D51 — No test fails when the read-ahead loses its flag, and a false notice then shows at each cut.
- D52 — No test holds the fix of the assistant consent page.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- B08: the merge resolution edits 212 files. I read its hunks, except the last 250 lines of one test diff, and did not read each of those source files in full against the checklist. Lint, types, tests and coverage cover them all.
- C01: the core run overlapped my own red probes, which edited site files for a few seconds each. It ended green. CI runs it again on a clean tree.
- Can a song deleted during a read of the song list come back? The list read now writes each song's detail, and a cancelled read could write the detail of a song just deleted. I reasoned this and did not reproduce it.
- Should a test add one entry, or one break, twice at once under the same `id`? The setlist row holds the rule, and only adds of different rows are tested together.
- Should a read answered 503 be read again by itself? Only a network drop is, which is what behaviour 11 says.
- The spec names neither the consent page change nor the shorter labels under a setlist.

## Verdict: FAIL
