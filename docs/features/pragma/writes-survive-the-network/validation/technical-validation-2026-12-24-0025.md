# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/pensive-gates-gch1fz
- Base: ec35a7580e782e1da41051d803848cd0e321e9f2
- Run at: 2026-12-24T00:31:51Z
- Round: 1
- Reviewed: 3742130686bc1cf865702be8ecf52bef9ced577f
- Touched workspaces: @borso-app/pragma (site only), docs

0 use cases routed to /visual-validation; out of scope for this report. The spec is in the short form and routes nothing itself. The mastery grid at 320 px, named by the commit message, belongs to the browser pass.

**Scope.** The base already holds behaviours 1 to 12, reviewed in the earlier reports of this folder. Two merges of `main` sit above it, so the feature's files come from `git log --first-parent --no-merges`: one code commit, `00b9447ca`. It adds behaviours 13 to 17 and changes behaviours 8 and 11. Categories A and D hold those claims only.

`S` is `apps/pragma/site/src`. "Probe" means a temporary test on the real query client of the app, with the fixtures of `concert-without-network.test.tsx`, deleted after the run. "Red probe" means a source line was changed, the tests were run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | The phone at a concert | spec amended after the plan; files taken from the diff | plan.md | The plan has no line for behaviours 13 to 17 | PASS |
| A01 | 13 | The app loads the next session, its gear, its setlists with entries and breaks, every song, the notes, the members, the instruments and the profile | S/lib/queries/offline-reading.queries.ts:47-81 | `queryClient.query(transitionCommentsQueryOptions()),` `queryClient.query(gearChecklistQueryOptions(sessionId)),` `...mapBreaksOfSetlists(setlistIds, (options) => queryClient.query(options)),` | PASS |
| A02 | 13 | "The session, its gear, its setlist and the stage view then need no network, even when they were never opened", for the setlist | S/components/organisms/TransitionCommentModal.tsx:38 | `const existing = useTransitionComment(songAId, songBId);` reads one pair, which nothing loads ahead. Failing case, by probe: preload `concert-1`, cut the network, open `/setlists/setlist-1`, press the note "Straight into it". The sheet asks for `["transition-comments","byPair","song-1","song-2"]`, holds no text field, and Save is disabled (`draft === null`). The list on the phone holds that note, and the row behind the sheet shows it. The member cannot edit it | FAIL (blocking) |
| A03 | 13 | Same sentence, for the session | S/components/organisms/SessionDetail.tsx:238-242 | Failing case, by probe: same preload, no network, open `/sessions/concert-1?view=tasks`. `["tasks","list"]` has no data, so "who does what" cannot be read. The Details tab lacks `["concert-registrations","registrations","concert-1"]`, and so does the Registrations tab. The Public page tab lacks `announcement`. The takes tab lacks its list too, which *Limits* may cover. The list of behaviour 13 names none of these reads, so the fix is either to load them or to say in the spec that these tabs need the network | FAIL (blocking) |
| A04 | 13 | "The stage view reads its notes from the same list as the setlist" | S/routes/setlists/scene-transition.hook.ts:54,72 | `const commentsQuery = useTransitionCommentsList();` and `note: findTransitionNote(commentsQuery.data?.comments ?? NO_COMMENTS, song?.id, nextSong.id),` | PASS |
| A05 | 14 | "What another member changed is read again when the app opens" | S/lib/query-client.setup.ts:32, S/lib/queries/offline-reading.queries.ts:47-70 | The preload reads with `DEFAULT_STALE_TIME_MS = 300_000`, so a copy under five minutes old is not read. Failing case, by probe: preload, close the app, another member changes the setlist, open the app two minutes later on the same build. The preload sends no request. The first opening of the live connection marks nothing stale either (`if (!state.hasOpenedBefore) return { state: opened, effects: NO_EFFECTS };`, S/lib/live-invalidation.core.ts). The phone keeps the old setlist | FAIL (blocking) |
| A06 | 14 | "... and when the member comes back to it" | S/lib/query-client.setup.ts:66-69, S/lib/member-presence.adapter.ts:6,28 | `startOfflineReading()` runs only when presence changes, which takes nine minutes without a gesture: `ABSENCE_DELAY_MS = 540_000` and `if (isPresent === isNowPresent) return;`. Failing case, by probe: the phone is locked for five minutes, every read is marked stale as the live connection does when it reopens, and the phone is unlocked. In the next minute no setlist read leaves. After ten minutes away, all 13 reads leave. A member who unlocks within nine minutes, then loses the network, sees the setlist from before the change | FAIL (blocking) |
| A07 | 15 | "A failed read erases nothing" | S/lib/queries/persisted-query.core.ts:23 | `return query.state.data !== undefined && isQueryKeyPersisted(query.queryKey);` | PASS |
| A08 | 15, 13 | "It is read again as soon as the network answers" | S/lib/query-client.setup.ts:58 | The retry is a `refetchInterval`, which only runs for a read a screen shows. Nothing runs the preload again when the network returns. Failing case, by probe: signed in, the preload is cut, the session page stays open, and the network returns with an `online` event. After 20 minutes with a gesture each minute, the reads of the page were made again, but the gear, the transition notes, the setlist's own record and the profile were never asked for and are not on the phone. The stage view then cannot open in the hall, since it needs the setlist's record | FAIL (blocking) |
| A09 | 16 | "The app opens on the copy the earlier version kept, and reads everything again" | S/lib/queries/persisted-query.core.ts:36,43, S/lib/query-client.setup.ts:93 | `isInvalidated: state.isInvalidated \|\| !isSameBuild,` and `restoreClient: restoreKeptReads` | PASS |
| A10 | 16 | The "reset" button forgets that copy | S/lib/recovery.adapter.ts:26 | `deviceStorage.removeItem(PERSISTED_CACHE_KEY);` before `reload();` | PASS |
| A11 | 17 | A new version replaces the held one only once it is there in full | apps/pragma/site/public/sw.js:41-42 | `await Promise.all(assetPaths.map((assetPath) => keepAsset(shellCache, assetPath)));` then `await shellCache.put(ENTRY_POINT_URL, entryPoint);` | PASS |
| A12 | 17 | After three seconds without a full answer, it opens on the version it holds, and takes the new one at the next opening | sw.js:66,133 | `return Promise.race([loadedWhole.catch(() => kept), waitForEntryPoint().then(() => kept)]);` and `event.waitUntil(loadedWhole.catch(() => undefined));`, which lets the late answer be kept | PASS |
| A13 | 17 | Addresses the server answers itself are left alone | sw.js:128 | `if (isMutation(request) \|\| SERVER_PATH_PATTERN.test(url.pathname)) return;`. The pattern covers each path `apps/pragma/cdk/test/stack.test.ts:384` lists for the API | PASS |
| A14 | 11 | A dropped read is read again by itself, also after a change was written over the copy (A01 of the 2329 report) | S/lib/queries/cache-write.queries.ts:21,24 | `const failure = selectReadFailure(query?.state);` and `if (failure !== null) query?.setState(failure);` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the feature's changed code files, `sw.js` included | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nP` for both on the same files | no match | PASS |
| B03 | Type check and unused code | `pnpm --filter @borso-app/pragma run typecheck`, `pnpm exec knip` | exit 0 for both | PASS |
| B04 | Standards checklist | the changed source files and the changed entry of `VOCABULARY.md` read against every `reviewer` bullet | no finding | PASS |

## C. Tests pass

Node here is v22.24.0, where the repository asks for 24 or more.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed ec35a7580e782e1da41051d803848cd0e321e9f2 --coverage --reporter=verbose`: 107 files, 954 tests, all passed, coverage 100. Each of the 14 test files the feature changes ran, `concert-without-network.test.tsx` and `service-worker.test.ts` included | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh ec35a7580e782e1da41051d803848cd0e321e9f2 apps/pragma`: 252 mutants killed, 0 survived, score 100 | 0 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 13: what is loaded ahead | `reads the shared lists, then the next session, its gear, its setlists, and all a setlist shows` at S/lib/queries/offline-reading.queries.test.ts:72, `expect(listRequestedPaths(stub)).toEqual([` with the 13 paths | PASS |
| D02 | 13: the session, gear, setlist and stage view need no network | `%s asks for nothing the phone does not hold` at S/routes/concert-without-network.test.tsx:211, `expect(listReadsWithNothingToShow()).toEqual([]);`. It opens each page on its first tab and presses nothing, so it passes with A02 and A03 present | FAIL (blocking) |
| D03 | 13: the stage view shows the note and the players | `shows the stage with the note and the players of the next transition, %s` at S/routes/concert-without-network.test.tsx:175, `expect(document.body.textContent).toContain('Straight into it');` | PASS |
| D04 | 14: read again when the app opens | `reads again a setlist another member changed since` at S/lib/queries/offline-reading.queries.test.ts:136 marks the read stale itself with `invalidateQueries`. No test opens the app on a recent copy (A05) | FAIL (blocking) |
| D05 | 14: read again when the member comes back | None. Red probe: `startOfflineReading();` removed from `readAgainWhenMemberReturns` (S/lib/query-client.setup.ts:69), and the 374 tests of `query-client.setup`, `kept-writes`, `concert-without-network` and `lib/queries` still pass | FAIL (blocking) |
| D06 | 15: the copy stays through any number of openings | `still shows the setlist when the app is opened a third time, after reads the network cut` at S/routes/concert-without-network.test.tsx:189, `expect(document.body.textContent).toContain('Maniac');` | PASS |
| D07 | 15: read again as soon as the network answers, for what no screen shows | None. The preload tests with no network end on the failure (offline-reading.queries.test.ts:219 and :244) | FAIL (blocking) |
| D08 | 16: a new version opens on the copy, and reads all again | The `after a new version of the app came out that day` case at S/routes/concert-without-network.test.tsx:173, and `opens what an earlier version kept, all to be read again` at S/lib/queries/persisted-query.core.test.ts:80, `toEqual([ true, true, ])` on `isInvalidated` | PASS |
| D09 | 16: "reset" forgets the copy | `deletes every cache and unregisters every worker before reloading` in S/lib/recovery.adapter.test.ts:46, `expect(removeItem.mock.calls).toEqual([['pragma.query-cache']]);` | PASS |
| D10 | 17: replaced only once whole | `opens and keeps the version it has when the bundle of the new one %s` at S/sw/service-worker.test.ts:222, `expect(await worker.caches.match('/index.html')).toBe(OLD_ENTRY);` | PASS |
| D11 | 17: opens on the held version after three seconds | `opens the version it has after three seconds without an answer` at S/sw/service-worker.test.ts:230, `expect(opened).toBe(OLD_ENTRY);` | PASS |
| D12 | 17: takes the new version at the next opening | None. The test of D11 uses an answer that never comes, and the fake worker ignores `waitUntil`. Red probes: with an answer later than three seconds thrown away, and separately with the `event.waitUntil` line of sw.js:133 removed, the 32 tests of `S/sw` still pass. The phone would then stay on the old version for as long as its network is slow | FAIL (blocking) |
| D13 | 17: server addresses left alone | `leaves %s to the server, which is no page of the app` at S/sw/service-worker.test.ts:264, `toBeUndefined()` for `/api`, `/oauth/authorize` and `/mcp` | PASS |
| D14 | 11: read again after a change saved in between | `reads again by itself after a dropped read, even when a change was saved in between` at S/lib/kept-writes.test.tsx:313, `expect(app.titles()).toEqual(['New title', 'Added elsewhere']);`. Red probe: fails when cache-write.queries.ts:24 is removed | PASS |
| D15 | Limit: the copy is forgotten after seven days | `restores no band data from a copy saved more than seven days ago` at S/lib/query-client.setup.test.ts:127, `toBeUndefined()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and server state | Does the feature write to a database or keep state in a server process? | No. `git diff ec35a7580..HEAD --stat -- apps/pragma packages` lists only `VOCABULARY.md` and files under `apps/pragma/site` | PASS |

## Blocking findings

- A02 — With no network, pressing a transition note on the setlist opens an empty sheet, though the phone holds the note.
- A03 — With no network, the Tasks, Details, Registrations and Public page tabs of a next session never opened lack their data. Load it, or narrow the spec.
- A05 — An app reopened within five minutes does not read what another member changed.
- A06 — A phone unlocked within nine minutes does not read again the setlist another member changed.
- A08 — A preload cut by the network is not made again when the network returns.
- D02 — The test of the concert's screens opens only their first view.
- D04 — No test opens the app on a recent copy another member changed.
- D05 — No test fails when the preload no longer runs on the member's return.
- D07 — No test brings the network back after a cut preload.
- D12 — No test covers a new version that arrives after the three seconds.

## Non-blocking findings

- None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- When the site answers 503, the worker shows the error page at once, though the phone holds a working version (`hands over an error page without keeping it`, S/sw/service-worker.test.ts:255). The spec speaks only of an answer that is late or not full. Should a 5xx open the held version too?
- `useTransitionComment` keeps an `isEnabled` parameter (S/lib/queries/transitions.queries.ts:40) that no caller passes since the stage view reads the list. Can it go?
- The merges changed `pnpm-lock.yaml`. That change is `main`'s, not the feature's, so the other apps' core suites were not run here.

## Verdict: FAIL
