# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/pensive-gates-gch1fz
- Base: ec35a7580e782e1da41051d803848cd0e321e9f2
- Run at: 2026-12-24T01:01:00Z
- Round: 2
- Reviewed: b82c1b66b3c2d96e29c8108572cef68ef81af4f4
- Touched workspaces: @borso-app/pragma (site only), docs

0 use cases routed to /visual-validation; out of scope for this report. The spec is in the short form.

**Scope.** This round reads `3742130686bc1cf865702be8ecf52bef9ced577f..HEAD`, which is one commit, `b82c1b66b`, with no merge. Each round-1 finding has a row, then the new code is checked. The commit message dismisses no finding.

`S` is `apps/pragma/site/src`. "Probe" means a temporary test on the real query client of the app, deleted after the run. "Red probe" means a source line was changed, the tests were run, and the file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | "It is read again as soon as the network answers, by itself, whether or not a screen shows it", when two loads overlap | S/lib/offline-reading-loop.adapter.ts:23-28 | Each load that ends clears the one shared wait, `clearTimeout(retry);`, then returns on `'done'`, even when the wait belongs to another load that was cut. The failing case is in E02 | FAIL (blocking) |
| A02 | 15 | "The wait between two attempts doubles from one second, up to the ceiling the live connection uses" | S/lib/offline-reading-loop.adapter.ts:30 | `retry = setTimeout(() => void run(retryStaleTime), selectRetryDelay(failedAttempts));`, the function of the live connection | PASS |
| A03 | 17 | "... or when the site itself is down, the app opens on the version it holds" | apps/pragma/site/public/sw.js:54 | `if (response.status >= FIRST_SERVER_ERROR_STATUS) throw new Error('the site did not answer');`, which `loadedWhole.catch(() => kept)` turns into the held version | PASS |
| A04 | Limits | The friends signed up, the public page, the vote and the takes need the network, unless opened before | docs/features/pragma/writes-survive-the-network/spec/spec.md | The added line names the tabs round-1 A03 found without data, the tasks excepted, which are now loaded | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, the sheet of a transition note is empty with no network | `b82c1b66b` S/components/organisms/TransitionCommentModal.tsx:39-44: `const notes = useTransitionCommentsList();` and `findTransitionNote(notes.data.comments, songAId, songBId)` | PASS |
| R02 | A03, tabs of the session lack their data | `b82c1b66b` S/lib/queries/offline-reading.queries.ts loads the tasks: `queryClient.query({ ...tasksListQueryOptions(), staleTime })`. The spec now says the other tabs need the network. Probe: with one task preloaded and no network, the Tasks tab shows it, and pressing it asks for nothing the phone lacks | PASS |
| R03 | A05, an app reopened within five minutes reads nothing again | `b82c1b66b` S/lib/query-client.setup.ts:34,111: `loadOfflineReading(OPENING_STALE_TIME_MS);` with `10_000`. The case of round 1, two minutes, now reads again. See Notes for the ten seconds | PASS |
| R04 | A06, a phone unlocked within nine minutes reads nothing again | `b82c1b66b` S/lib/live-invalidation.setup.ts:109: `if (effects.writtenRootsToInvalidate.length > 0) settings.onOutdated();`, wired to `refreshOfflineReading`. Probe: page hidden for four minutes, then shown, and the socket reopens. The setlists, which no screen shows, are read again | PASS |
| R05 | A08, a cut preload is not made again | `b82c1b66b` S/lib/offline-reading-loop.adapter.ts:30. Probe: one load, one read cut, then the network returns. The read is made again and the new value is on the phone. The overlap of two loads is a new defect of this code, in E02 | PASS |
| R06 | D02, the screens' test opens only their first view | `opens the note of a transition, ready to be changed` at S/routes/concert-without-network.test.tsx:220, `expect(screen.getByRole('textbox')).toHaveProperty('value', 'Straight into it');`, and the case `/sessions/concert-1?view=tasks` at :207. Red probes: each fails when its fix is removed | PASS |
| R07 | D04, no test opens the app on a recent copy | `is read again when the app opens, even two minutes after the last read` at S/lib/query-client.setup.test.ts:213, `expect(describeRequests()).toContain('/api/setlists');`. Red probe: fails with the opening limit back at five minutes | PASS |
| R08 | D05, no test fails when the return no longer reads | `is read again when the member comes back after nine minutes` at S/lib/query-client.setup.test.ts:233, same assertion. Red probe: fails when `refreshOfflineReading();` leaves `readAgainWhenMemberReturns` | PASS |
| R09 | D07, no test brings the network back after a cut | `is read again by itself once the network answers, though no screen shows it` at S/lib/query-client.setup.test.ts:241, same assertion. Red probe: fails without the `setTimeout` | PASS |
| R10 | D12, no test covers a new version that arrives late | Half fixed. `stays alive after the three seconds, and keeps the version that arrived late` at S/sw/service-worker.test.ts:255 fails when the late answer is thrown away. Nothing asserts that the worker is kept alive, though the title says so. Red probe: `event.waitUntil(loadedWhole.catch(() => undefined));` at sw.js:135 replaced by `void loadedWhole.catch(() => undefined);`, and the 34 tests of `S/sw` pass, exit 0. The test awaits `finishWork()`, which is then an empty list, and the fake worker goes on anyway. In a browser that stops the worker once the held version is served, the late version is never kept. A fix is to assert that `finishWork()` is still pending at three seconds, before the clock moves on | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the changed code files, `sw.js` included | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nP` for both on the same files | matches only in test titles | PASS |
| B03 | Type check and unused code | `pnpm --filter @borso-app/pragma run typecheck`, `pnpm exec knip` | exit 0 for both | PASS |
| B04 | Standards checklist | the changed source files read against the `reviewer` bullets | no finding | PASS |

## C. Tests pass

Node here is v22.24.0, where the repository asks for 24 or more.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 3742130686bc1cf865702be8ecf52bef9ced577f --coverage --reporter=verbose`: 29 files, 461 tests, all passed, coverage 100. Every test file the commit changes ran, `offline-reading-loop.adapter.test.ts`, `query-client.setup.test.ts`, `concert-without-network.test.tsx` and `service-worker.test.ts` included | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 3742130686bc1cf865702be8ecf52bef9ced577f apps/pragma`: 15 mutants killed, 0 survived, score 100 | 0 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

The claims round 1 found untested are R06 to R10. These rows hold the claims the commit added to the spec.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 14: read again when a change arrives over the live connection, shown or not | `invalidates the queries that read what a message says was written, and only those` at S/lib/live-invalidation.setup.test.ts:127, `expect(harness.onOutdated).toHaveBeenCalledOnce();`, then `is read again on a refresh once a change made it outdated, though no screen shows it` at S/lib/query-client.setup.test.ts:225, `expect(describeRequests()).toContain('/api/setlists');`. Red probe: the first fails without the call | PASS |
| D02 | 14: read again when that connection reopens after the phone was locked | `closes the socket when the page is hidden, and invalidates everything when it opens again` at S/lib/live-invalidation.setup.test.ts:146 holds the marking. **structural:** the reload follows from the same `writtenRootsToInvalidate` at live-invalidation.setup.ts:109 as D01 | PASS |
| D03 | 15: the wait doubles from one second | `loads again after one second, then two, until nothing is cut` at S/lib/offline-reading-loop.adapter.test.ts:33, `expect(load).toHaveBeenCalledTimes(2);` at 1,000 ms and still at 2,999 ms | PASS |
| D04 | 15: read again by itself when two loads overlap | None for a cut load followed by the end of an older one. `drops the wait once another load went through` at S/lib/offline-reading-loop.adapter.test.ts:63 asserts the dropped wait, and its two loads do not overlap | FAIL (blocking) |
| D05 | 17: opens on the held version when the site is down | `opens the version it has when the site answers 500` at S/sw/service-worker.test.ts:277, `toBe(OLD_ENTRY)`. Red probe: fails without the status check | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes and server state | Does the commit write to a database or keep state in a server process? | No. `git diff 3742130686bc1cf865702be8ecf52bef9ced577f..HEAD --stat` lists only files under `apps/pragma/site` and `docs` | PASS |
| E02 | `retry` and `failedAttempts`, shared by every load of the tab (S/lib/offline-reading-loop.adapter.ts:18-19) | Do two loads at once keep the retry of the one that was cut? | No. Failing case, by probe, with a copy three minutes old. 1. The app opens, and the reads of the next session take five seconds. 2. After one second another member changes a transition note, and the live message starts a second load. 3. The second load sees the session reads as fresh, so it does not wait for them. Its read of the notes is cut, and a wait is set. 4. The first load ends well and clears that wait. 5. The network works for the next 20 minutes, with a gesture each minute. No request for `/api/transition-comments` leaves, and the phone still holds the old note. The same run without the slow reads ends with the new note. A later trigger, such as an opening, a live message or a return after nine minutes, repairs it | FAIL (blocking) |

## Blocking findings

- E02 — A load that ends well cancels the retry of another load that was cut, so the phone keeps an old copy. A01 is the same defect seen from the spec.
- D04 — No test runs two overlapping loads where the older one ends well after the newer one was cut.
- R10 — No test fails when the worker is no longer kept alive for a version that arrives after three seconds.

## Non-blocking findings

- None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The spec does not name the ten seconds of `OPENING_STALE_TIME_MS`. An app closed and reopened within ten seconds of a read does not make it again. Should behaviour 14 say so?
- The retry follows a network cut only. A read answered 503 twice ends the load as `'done'`, so it waits for the next trigger. Behaviour 15 speaks of the network answering. Is a server that is briefly down meant to be covered too?
- No screen reads `GET /api/transition-comments/:a/:b` any more. Does another caller still need that route?

## Verdict: FAIL
