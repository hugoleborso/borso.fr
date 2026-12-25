# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1
- Run at: 2026-12-23T09:48:00Z
- Round: 1
- Reviewed: cb1281bda03c73cdc4428373485a3a8d28f73524
- Touched workspaces: @borso-app/pragma, @borso-app/talos, @borso-app/last-loop-lepin, @borso/shared-infra, scripts. Tests, configuration or versions only: archipel, banana-rush, borso-fr, borsouvertures, skull-king

1 use case routed to /visual-validation; out of scope for this report.

**Scope of this review.** The branch also carries four features with their own specs: `pragma/writes-survive-the-network`, `talos/weekly-export-and-replays`, `last-loop-lepin/refusals-and-schema-conflicts` and `meta/live-quality-board`. Categories A and D grade the december spec only. Category C covers the whole branch. Category E covers the pragma, talos and last-loop-lepin write paths the branch changes. `main` was merged in above the base (three merge commits), so the mutation runs took their files from the first-parent history.

## A. Correctness vs spec

Paths are under `apps/pragma/`.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | An impossible visible area leaves the bar at the bottom | site/src/lib/screen-placement.core.ts:27, site/src/lib/visual-viewport.adapter.ts:26 | `if (area.height <= 0) return null;` then `const bottomGap = visible === null ? 0 : host.innerHeight - visible.bottom;` | PASS |
| A02 | Behaviour 2 | The check still reports a hidden bar or field, and nothing from an impossible measurement | site/src/lib/screen-placement.adapter.ts:54 and :62 | `if (visible === null) return;` then `for (const { breach, element } of listScreenPlacementBreaches(placed, visible))` | PASS |
| A03 | Behaviour 3 | No reporter sends a network failure. A status or an unreadable body is still sent | site/src/lib/read-batch.adapter.ts:143, site/src/observability/error-reporting.adapter.ts:113 | `failBatch(batch, new NetworkDropError(error));` and `if (error instanceof NetworkDropError) return;`, with `if (isRefused) reportBatchFailure({ status: response.status, size: batch.length });` kept | PASS |
| A04 | Behaviour 4 | After nine minutes without a gesture, or hidden, or offline, no realtime ticket is asked | site/src/lib/member-presence.adapter.ts:6, site/src/lib/live-invalidation.core.ts:282 | `export const ABSENCE_DELAY_MS = 540_000;` and `event.isSignedIn && event.isPageVisible && event.isOnline && event.isMemberPresent` | PASS |
| A05 | Behaviour 4 | After nine minutes without a gesture, the page does not keep asking for the upcoming concerts | site/src/lib/query-client.setup.ts:53 | `refetchInterval: selectNetworkRetryDelay` applies to every query and reads no presence. Failing case: a visible page shows the upcoming concerts, `navigator.onLine` is `true`, every request drops, and nobody touches it for nine minutes. In the next ten minutes it sends 38 `GET /api/concert-registrations/upcoming`, where the spec allows none. Measured with a temporary test on the real query client, since deleted. A hidden page sent 0. Non-blocking because the dropped requests load no server, the retry stops at the first answer, and behaviour 11 of `writes-survive-the-network` asks for the retry | FAIL (non-blocking) |
| A06 | Behaviour 4 | The first gesture or return reconnects and refreshes | site/src/lib/live-invalidation.core.ts:220 | `if (!state.hasOpenedBefore) return { state: opened, effects: NO_EFFECTS };` then `receiveWrittenRoots(opened, [EVERY_WRITTEN_ROOT], isMutating)` | PASS |
| A07 | Behaviour 4 | A scene mode or a recording stays live | site/src/lib/member-presence.adapter.ts:22, site/src/lib/scene-dialog.adapter.ts:10, site/src/components/organisms/RecordingSheet.tsx:128 | `isWatchedHandsFree: () => boolean = isScreenHeldAwake`, and both screens attach `holdScreenAwakeWhileAttached` | PASS |
| A08 | Behaviour 5 | A warm read waits on fewer sequential steps | api/src/auth/member-session.middleware.ts:12 | `const config = await getAppConfig();` now sits in `refuseRequest` only, so a signed-in read makes one database read less | PASS |
| A09 | Behaviour 6 | The back control leads to the parent, and the browser back does not bounce | site/src/components/molecules/step-back.hook.ts:25-30 | `if (isParentBehind) { void navigate(ONE_ENTRY_BACK); return; }` then `navigateTo(parentPath, { replace: true });` | PASS |
| A10 | Records | The answer is kept 30 days | api/src/idempotent-writes/idempotent-writes.core.ts:37, api/src/main.ts:26 | `export const KEPT_ANSWER_DAYS = 30;` and `await forgetOldWrites(now).catch(reportUnhandledError);` in the daily job | PASS |
| A11 | Records | The answer goes when the member is deleted | api/src/members/members.repository.ts:159 | `await deleteWritesOfDeletedMember(transaction, id);` | PASS |
| A12 | Records | It is created from every form that changes something | domain/kept-write.core.ts | `return isKeptRoot && findUnkeptWrite(method, path) === null;`. The exceptions are the `UNKEPT_WRITES` list, each with a reason | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the 545 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` over the changed non-test files, and a filtered grep for `as` over all of them | the word `any` appears in three prose strings only, and no other type assertion was found | PASS |
| B03 | Standards checklist | The december-spec sources of pragma, `idempotent-writes/`, the outbox core and store read in full. The other changed sources of pragma, talos and last-loop-lepin read as diffs | no finding against a `reviewer` bullet in what was read. See Notes for what was not read in full | PASS |

## C. Tests pass

`<base>` is `fcf17e6a90e5a7fd7152f3f465e5642bff7a25d1`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`: 225 files, 1938 tests, 100 % coverage. It ran `visual-viewport`, `screen-placement`, `read-batch`, `member-presence`, `live-invalidation`, `scene-wake-lock`, `error-reporting`, `step-back.hook` and `BackLink` tests | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed <base> --reporter=verbose`: 61 files, 660 tests | 0 | PASS |
| C03 | Every full-stack app, since the lockfile moved | `pnpm --filter <pkg> exec vitest run --project core`: pragma 5258 tests, archipel 3107, borsouvertures 2516, last-loop-lepin 1693, talos 1582, skull-king 654, banana-rush 452 | 0 each | PASS |
| C04 | @borso-app/talos, @borso-app/last-loop-lepin | `pnpm --filter <pkg> run test:e2e --changed <base> --reporter=verbose`: 254 and 347 tests | 0 each | PASS |
| C05 | @borso/shared-infra | `pnpm --filter @borso/shared-infra exec vitest run --reporter=verbose`: 50 tests. The run with `--changed` found no test file, because only a snapshot changed | 0 | PASS |
| C06 | scripts | `pnpm exec vitest run scripts/quality/quality-dashboard.core.test.ts`: 48 tests | 0 | PASS |
| C07 | @borso-app/pragma | `scripts/mutate-changed.sh <base>` on 14 gated files of this spec and its record. One mutant survives at `site/src/lib/member-presence.adapter.ts:46`: `{ capture: true, passive: true }` turned into `passive: false`. No test reads the listener options | 1 | FAIL (blocking) |
| C08 | @borso-app/pragma | Same script, on the other 22 changed gated sources. `site/src/components/molecules/step-back.hook.ts` lines 12, 14 and 15 survive: `useStepBackTo` can be emptied and its `.hook.test.tsx` still passes. `BackLink.test.tsx` covers it, but the mutation run reads no such file. Three hooks have no mutation coverage: `outbox.hook.ts` (1 mutant), `practice-songs.hook.ts` (23) and `task-sheet.hook.ts` (49) | 1 | FAIL (blocking) |
| C09 | @borso-app/pragma, @borso-app/last-loop-lepin, @borso-app/talos | Same script, on the 68 gated test files whose source did not change. The added `@vitest-environment jsdom` line pulls each source into the run. Score below 100 in pragma for `element-width.hook.ts`, `latest-text-save.hook.ts`, `media-query-matching.hook.ts`, `online-status.hook.ts`, `timed-offer.hook.ts`, `setlist-breaks.hook.ts` and `scene-transition-card.hook.ts`, in last-loop-lepin for `end-following-start.hook.ts:14`, in talos for `press-gesture.hook.ts`. These sources are untouched, so the gaps predate the branch, but the pull request goes red on them | 1 | FAIL (blocking) |
| C10 | @borso-app/talos, scripts, @borso-app/last-loop-lepin | Same script, on their changed gated sources: 377, 565 and 60 mutants killed. archipel (305), banana-rush (15) and borsouvertures (269) also score 100 on their changed tests | 0 survivors | PASS |
| C11 | pragma, talos, last-loop-lepin | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

Paths are under `apps/pragma/`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: the bar keeps its place on an impossible area | `keeps the bars on the layout bottom when the browser reports a negative height` at site/src/lib/visual-viewport.adapter.test.ts:89. Assertion: `expect(readBottomGap()).toBe('0px')` | PASS |
| D02 | 1: the bar sits at the bottom of the screen the member sees | the rendered position on a phone | routed to /visual-validation |
| D03 | 2: a bar out of sight is still reported | `reports a tab bar left under the keyboard once the screen settles` at site/src/lib/screen-placement.adapter.test.ts:59. Assertion: `toHaveBeenCalledExactlyOnceWith('tab-bar-off-visible-bottom', …)` | PASS |
| D04 | 2: a field out of sight is still reported | `reports a focused text area left under the keyboard` at site/src/lib/screen-placement.adapter.test.ts:133. Assertion: `toHaveBeenCalledExactlyOnceWith('focused-field-off-screen', …)` | PASS |
| D05 | 2: nothing is reported from an impossible measurement | `reports nothing from %s` at site/src/lib/screen-placement.adapter.test.ts:93, with offset 186 and height -136. Assertion: `expect(report).not.toHaveBeenCalled()` | PASS |
| D06 | 3: a batch lost to the network is not reported | `rejects every caller when the network drops twice, and reports neither drop` at site/src/lib/read-batch.adapter.test.ts:365. Assertion: `expect(tab.failures).toStrictEqual([])` | PASS |
| D07 | 3: a streaks read lost to the network is not reported | `leaves out a read the network dropped, which no code of ours can fix` at site/src/observability/error-reporting.adapter.test.ts:186. Assertion: `expect(sentry.captureException).not.toHaveBeenCalled()` | PASS |
| D08 | 3: an HTTP status is still reported | `hands every caller the refusal at once, reports it, and waits for nothing` at site/src/lib/read-batch.adapter.test.ts:422. Assertion: `expect(tab.failures).toStrictEqual([{ status: 400, size: 2 }])` | PASS |
| D09 | 3: an unreadable body is still reported | `rejects every caller when the answer is not JSON, and reports it` at site/src/lib/read-batch.adapter.test.ts:397. Assertion: two `{ status: null, size: 2 }` | PASS |
| D10 | 4: no ticket once the member left | `lets go of the socket once the member left, and reads everything again on return` at site/src/lib/live-invalidation.setup.test.ts:163. Assertions: `expect(harness.requestTicket).toHaveBeenCalledTimes(1)` and `expect(harness.waits).toHaveLength(0)` | PASS |
| D11 | 4: no ticket while hidden | `closes the socket when the page is hidden, and invalidates everything when it opens again` at site/src/lib/live-invalidation.setup.test.ts:141. Assertion: `expect(harness.waits).toHaveLength(0)` | PASS |
| D12 | 4: no ticket while offline | `asks for no ticket while the phone is offline, and reads everything again once back` at site/src/lib/live-invalidation.setup.test.ts:187. Assertion: `expect(harness.requestTicket).toHaveBeenCalledTimes(1)` | PASS |
| D13 | 4: absence starts after nine minutes, before the gateway closes | `counts the member as gone before the gateway closes the idle socket, and says so once` at site/src/lib/member-presence.adapter.test.ts:20. Assertion: `expect(ABSENCE_DELAY_MS).toBeLessThan(GATEWAY_IDLE_TIMEOUT_MS)` | PASS |
| D14 | 4: the upcoming concerts are not asked again while the member is away | D10 covers the refetch that followed each reconnection: `expect(isInvalidated(harness.queryClient, ['songs', 'list'])).toBe(false)`. No test covers the network retry of A05 | FAIL (non-blocking) |
| D15 | 4: another member's change still shows live | `invalidates the queries that read what a message says was written, and only those` at site/src/lib/live-invalidation.setup.test.ts:124. Assertion: `expect(isInvalidated(harness.queryClient, ['setlists', 'list'])).toBe(true)` | PASS |
| D16 | 4: coming back shows current concerts | D10, on return: `expect(isInvalidated(harness.queryClient, ['songs', 'list'])).toBe(true)`. The reopening invalidates every query | PASS |
| D17 | 4: a touch, a key or a scroll reconnects | `brings the member back on a %s, and waits the whole delay again` at site/src/lib/member-presence.adapter.test.ts:33. Assertion: `expect(presence.isPresent()).toBe(true)` | PASS |
| D18 | 4: a return to the tab reconnects | `brings the member back when the page is shown again` at site/src/lib/member-presence.adapter.test.ts:59. Assertion: `expect(presence.isPresent()).toBe(true)` | PASS |
| D19 | 4: a scene or a recording stays live | `keeps a screen held awake live without a touch, until it is let go` at site/src/lib/member-presence.adapter.test.ts:67, after three times the delay: `expect(presence.isPresent()).toBe(true)`. `says the screen is held from the attach to the detach, even where the browser has no lock` at site/src/lib/scene-wake-lock.adapter.test.ts:126 | PASS |
| D20 | 5: a warm read has one step less, with its proof | `looks up only the session before the read of a signed-in member` at api/src/auth/member-session.middleware.test.ts:25. Assertion: `expect(loadAppConfig).not.toHaveBeenCalled()` | PASS |
| D21 | 6: the back control leads to the parent | `returns to the parent as it was left, and the browser back then goes to what came before it` at site/src/components/molecules/step-back.hook.test.tsx:58. Assertion: `getByText('/setlists/7?tab=songs')`, written with the `SETLIST` constant | PASS |
| D22 | 6: the browser back does not bounce | `puts the parent in place of a page opened from elsewhere, so the browser back never reopens it` at site/src/components/molecules/step-back.hook.test.tsx:68. Assertion: `expect(screen.getByText('/home')).toBeTruthy()` | PASS |
| D23 | Records: kept 30 days | `forgets what is older than 30 days, and nothing younger` at api/src/idempotent-writes/idempotent-writes.middleware.test.ts:372. Assertion: `toStrictEqual([youngKey])` | PASS |
| D24 | Records: deleted with the member | `deletes what a member sent when the member is deleted` at api/src/idempotent-writes/idempotent-writes.middleware.test.ts:385. Assertion: `toStrictEqual([other.memberId])` | PASS |
| D25 | Records: created from every form | `puts every write route in one group, so a new slice cannot ship without choosing` at api/src/idempotent-writes/kept-write-coverage.test.ts:26. Assertion: `expect(undecided).toStrictEqual([])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | pragma `claimWrite` → `didClaimWrite` (idempotent-writes.repository.ts:19) | Check-then-write | Held by the primary key `key: uuid('key').primaryKey()` (idempotent-writes.schema.ts:6), claimed with `.onConflictDoNothing()` at line 21. Concurrent test: `applies once when two sends arrive together, and tells the second to come back` at idempotent-writes.middleware.test.ts:132, statuses `[201, 503]` and `expect(countRuns()).toBe(1)` | PASS |
| E02 | pragma `didTakeOverClaim`, `storeAnswer`, `releaseClaim` (idempotent-writes.repository.ts:38, :51, :57) | Check-then-write | Each is one conditional statement on `isStillHeld(claim)`, which compares `createdAt` and `isNull(status)`. The takeover decides on `.returning(…)` | PASS |
| E03 | pragma creates that name their row: tasks, bars, songs, sessions, setlists, instruments, improvements, members, take comments | Check-then-write | Held by each primary key, such as `.onConflictDoNothing({ target: songTable.id })` at songs.repository.ts:245. The tests of given-ids.controller.test.ts:98 send the two creates one after the other, so no committed test shows the key refusing at once. I sent them together in a temporary copy of that file: all nine passed: both sends answered 201 with the same row, and the band got no second notice. The rule holds, the proof is missing | FAIL (non-blocking) |
| E04 | pragma setlist entries and breaks (setlist-entry.repository.ts:178, setlist-break.repository.ts:50) | Check-then-write | Each transaction first claims the setlist row: `const isSetlistClaimed = await didClaimSetlistWithin(executor, setlistId);` at setlist-entry.service.ts:86 and setlist-break.service.ts:55, so two writers of one setlist conflict | PASS |
| E05 | pragma updates and deletes of the changed repositories | Check-then-write | Each targets a row by its key, and the branch adds no limit or count to them | PASS |
| E06 | talos `didClaimChangeBatch` (memory-write.repository.ts:259) | Check-then-write | Held by the primary key, claimed with `.onConflictDoNothing()` inside the first transaction. Concurrent test: `applies a batch once when two sends of it land at once, the later answering as a replay` at agent.controller.test.ts:140, `counts: { facts: 1, relations: 2, events: SEED.length }` | PASS |
| E07 | last-loop-lepin `didInsertManualDidNotFinish` (punch.repository.ts:161) | Check-then-write | Held by the primary key with `.onConflictDoNothing()`. Concurrent test: `records a runner out once when he is recorded out twice at once` in punch.service.test.ts, `expect(await listManualDidNotFinishes('lepin-2026')).toHaveLength(1)` | PASS |
| E08 | Module-level state of the changed API files | Per process | The grep finds only the cached database clients. talos adds `firstConnection` (memory-connection.repository.ts:4), which remembers that this instance opened its connection. No rule of a spec rests on any of them | PASS |

## Blocking findings

- C07 — a mutant survives in `member-presence.adapter.ts:46`, a file this spec adds. Assert the listener options, or drop `passive`.
- C08 — four changed pragma hooks fail the mutation gate. `useStepBackTo` can be emptied without a test of its own failing, and three hooks have no hook test.
- C09 — the jsdom line added to test files pulls nine untouched hooks with surviving mutants into the gate, across pragma, last-loop-lepin and talos.

## Non-blocking findings

- A05, D14 — an untouched visible page keeps asking for the upcoming concerts, about twice every 30 seconds, when the browser says online and every request drops.
- E03 — no committed test sends two creates of one identifier at the same time.

## Notes

- The mutation gate reads `.hook.ts` files as well as `.core`, `.utils` and `.adapter`: `mutate_changed_in` in `scripts/mutate-changed.sh` lists all four, and CI runs that script on the pull request (`.github/workflows/ci.yml:468`).
- Not read in full: the changed sources outside the december spec, which I read as diffs, and `VOCABULARY.md`. The behaviours of the four other specs got no row in A or D here. Has each of them had its own validation?
- Should the back control ignore a second tap? `returnTo` calls `navigate(-1)` each time, and I did not test whether two fast taps leave two pages.
- No page test covers the use of `useReturnTo` in the scene, practice, vote, edit and sketch pages. The tests stop at the hook. Is that enough for the bug report the spec quotes?
- In a browser without the Navigation API, `readPreviousEntryUrl` returns `null`, so the page is replaced by its parent and the parent sits twice in the history. The browser back then seems to do nothing once. It does not bounce. Is that acceptable on the band's phones?
- `docs/features/pragma/lambda-cold-start/findings.md` still says, under idea 5, that `getAppConfig()` is read "on every gated request". The branch makes that false.
- Commit `9bc2d78d6` says a socket frame keeps the tab connected. Commit `83c519236` replaces that and says so.

## Verdict: FAIL
