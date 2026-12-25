# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: 44c031672c17469835f1a88a7a9be42077da5bd0
- Run at: 2026-12-23T12:00:00Z
- Round: 1
- Reviewed: 877a37b72b1e6b61272c3ca6ae7b3aa8d160ba46
- Touched workspaces: @borso-app/pragma, @borso-app/talos, @borso-app/last-loop-lepin. Through the merge of `main`: @borso-app/archipel, @borso-app/banana-rush, @borso-app/borsouvertures, @borso-app/skull-king, @borso/shared, scripts

1 use case routed to /visual-validation; out of scope for this report.

**Scope of this review.** The diff starts at the SHA the last report of this spec reviewed, so most of the december work sits below the base. The one commit of the diff that serves this spec is `71a5003d4`. Rows on unchanged code cite it as it stands at HEAD and say "below the base". `ab716dd94` serves `writes-survive-the-network`, `2b7da2cae` and `01aeaab47` serve talos, `b3b54a330` serves last-loop-lepin. I read, linted, tested and mutated them, and did not grade them against their own specs. `410449982` merges `main`, so the feature files come from the first-parent history. I did not grade what the merge brought.

## A. Correctness vs spec

Paths are under `apps/pragma/`.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | An impossible visible area leaves the bar at the bottom (below the base) | site/src/lib/screen-placement.core.ts, site/src/lib/visual-viewport.adapter.ts | `if (area.height <= 0) return null;` then `const bottomGap = visible === null ? 0 : host.innerHeight - visible.bottom;` | PASS |
| A02 | Behaviour 2 | A hidden bar or field is reported, an impossible measurement is not (below the base) | site/src/lib/screen-placement.adapter.ts | `if (visible === null) return;` then `for (const { breach, element } of listScreenPlacementBreaches(placed, visible))` | PASS |
| A03 | Behaviour 3 | No reporter sends a network failure, a status or an unreadable body is still sent (below the base) | site/src/lib/read-batch.adapter.ts:143, site/src/observability/error-reporting.adapter.ts | `failBatch(batch, new NetworkDropError(error));` and `if (error instanceof NetworkDropError) return;`, with `if (isRefused) reportBatchFailure({ status: response.status, size: batch.length });` | PASS |
| A04 | Behaviour 4 | An untouched page stops asking for a ticket (below the base) | site/src/lib/live-invalidation.core.ts:282 | `event.isSignedIn && event.isPageVisible && event.isOnline && event.isMemberPresent` | PASS |
| A05 | Behaviour 4 | An untouched page stops asking for the upcoming concerts. This is the finding R04 of the last report | site/src/lib/query-client.setup.ts:54, site/src/lib/queries/network-retry.core.ts | `refetchInterval: (query) => selectNetworkRetryDelay(query, readMemberPresence().isPresent())` and `if (!isMemberPresent \|\| !(state.error instanceof NetworkDropError)) return false;`. By probe, 0 reads in the nine minutes that follow a minute of absence, where the code before `71a5003d4` sent 18 | PASS |
| A06 | Behaviour 4 | "Coming back to the page still shows current concerts. The first touch, key, scroll or return to the tab reconnects and refreshes it" | site/src/lib/query-client.setup.ts:54, site/src/lib/live-invalidation.core.ts:220 | Once the interval answers `false`, a touch does not start it again. Only the reopening of a socket refreshes, and `if (!state.hasOpenedBefore) return { state: opened, effects: NO_EFFECTS };` refreshes nothing on a first opening. **Case 1, a visitor who is not signed in:** the public page `/` reads `/api/concert-registrations/upcoming`, the network drops it, and the page stays visible and untouched for more than nine minutes. The network returns and the visitor touches the page every 30 seconds for ten minutes. Reads sent: 0, status `error`, so the page keeps saying the concerts did not load. **Case 2, a signed-in member** whose socket never opened before the absence, because the network was down since the page opened: the first socket opens on return, reads sent: 0, status `error`. Both come from a probe on the real query client, presence watcher and live invalidation, one case per process. With the retry as it was before `71a5003d4`, case 1 sends 1 read and succeeds, so this commit introduces the regression. A member whose socket had opened before does recover, with 1 read | FAIL (blocking) |
| A07 | Behaviour 4 | A scene mode or a recording stays live (below the base) | site/src/lib/member-presence.adapter.ts:22, site/src/lib/scene-dialog.adapter.ts:10, site/src/components/organisms/RecordingSheet.tsx:128 | `isWatchedHandsFree: () => boolean = isScreenHeldAwake`, and both screens attach `holdScreenAwakeWhileAttached` | PASS |
| A08 | Behaviour 4 | One presence watcher serves the socket and the reads | site/src/lib/member-presence.setup.ts:9 | `started.presence ??= watchMemberPresence();`, read by `live-invalidation.setup.ts:173` and `query-client.setup.ts:54` | PASS |
| A09 | Behaviour 5 | A warm read waits on fewer sequential steps (below the base) | api/src/auth/member-session.middleware.ts | `const config = await getAppConfig();` sits in `refuseRequest` only | PASS |
| A10 | Behaviour 6 | The back control leads to the parent, and the browser back does not bounce (below the base) | site/src/components/molecules/step-back.hook.ts:25 | `if (isParentBehind) { void navigate(ONE_ENTRY_BACK); return; }` then `navigateTo(parentPath, { replace: true });` | PASS |
| A11 | Records | The answer is kept 30 days, or until the member is deleted (below the base) | api/src/idempotent-writes/idempotent-writes.core.ts:37, api/src/main.ts:26, api/src/members/members.repository.ts:159 | `export const KEPT_ANSWER_DAYS = 30;`, `await forgetOldWrites(now).catch(reportUnhandledError);`, `await deleteWritesOfDeletedMember(transaction, id);` | PASS |
| A12 | Records | It is created from every form that changes something (below the base) | domain/kept-write.core.ts:89 | `return isKeptRoot && findUnkeptWrite(method, path) === null;` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on every `.ts` and `.tsx` file of the diff | exit 0, no output | PASS |
| B02 | Type assertions limited to `as const` and `as unknown`, no `any` | two greps on the same files | `any` appears in test titles and `expect.any(…)` only. No other type assertion | PASS |
| B03 | Standards checklist | The non-test sources of the four fix commits against the `reviewer` bullets. Read in full, except `songs.service.ts`, `database/client.ts` and `stored-value.schema.ts`, read as diffs. No `VOCABULARY.md` or `INVARIANTS.md` changed | no finding | PASS |

## C. Tests pass

`<base>` is `44c031672c17469835f1a88a7a9be42077da5bd0`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`: 111 files, 883 tests, 100 % coverage. It ran `query-client.setup`, `network-retry.core`, `live-invalidation.setup`, `screen-placement.adapter` and `error-reporting.adapter` | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed <base> --reporter=verbose`: 61 files, 669 tests, with `given-ids.controller`, `idempotent-writes.middleware` and `member-session.middleware` | 0 | PASS |
| C03 | @borso-app/pragma | `pnpm exec vitest run --project core` on seven files that category D cites and `--changed` left out or that sit beside them, such as `member-presence.adapter`, `visual-viewport.adapter`, `read-batch.adapter` and `step-back.hook`: 131 tests | 0 | PASS |
| C04 | @borso-app/talos, @borso-app/last-loop-lepin | `test:core --changed <base> --coverage`: 84 and 167 tests, 100 % coverage. `test:e2e --changed <base>`: 273 and 400 tests | 0 each | PASS |
| C05 | @borso-app/archipel, @borso-app/banana-rush, @borso-app/borsouvertures, @borso-app/skull-king | `test:core --changed <base> --coverage`: 106, 50, 49 and 50 tests, 100 % coverage. Their API files changed through the merge only, so I left their e2e suites to CI | 0 each | PASS |
| C06 | @borso/shared, scripts | `vitest run --changed <base>`: 27 tests. The two hook tests the merge changed: 53 tests | 0 each | PASS |
| C07 | @borso-app/pragma, @borso-app/talos | `scripts/mutate-changed.sh <base> <gated files of the first-parent list>`: 258 mutants killed in pragma, 138 in talos, 0 survive | 0 each | PASS |
| C08 | Lockfile | `pnpm-lock.yaml` adds one development dependency to `packages/shared`. No application's resolved dependencies moved, so no full core run was due | not run | PASS |
| C09 | The seven full-stack apps | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

Paths are under `apps/pragma/`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1: the bar keeps its place on an impossible area | `keeps the bars on the layout bottom when the browser reports a negative height` at site/src/lib/visual-viewport.adapter.test.ts:89. Assertion: `expect(readBottomGap()).toBe('0px')` | PASS |
| D02 | 1: the bar sits at the bottom of the screen the member sees | the rendered position on a phone | routed to /visual-validation |
| D03 | 2: a bar out of sight is still reported | `reports a tab bar left under the keyboard once the screen settles` at site/src/lib/screen-placement.adapter.test.ts:59. Assertion: `toHaveBeenCalledExactlyOnceWith('tab-bar-off-visible-bottom', …)` | PASS |
| D04 | 2: a field out of sight is still reported | `reports a focused text area left under the keyboard` at site/src/lib/screen-placement.adapter.test.ts:133. Assertion: `toHaveBeenCalledExactlyOnceWith('focused-field-off-screen', …)` | PASS |
| D05 | 2: nothing is reported from an impossible measurement | `reports nothing from %s` at site/src/lib/screen-placement.adapter.test.ts:97, with offset 186 and height -136. Assertion: `expect(report).not.toHaveBeenCalled()` | PASS |
| D06 | 3: a read lost to the network is not reported | `rejects every caller when the network drops twice, and reports neither drop` at site/src/lib/read-batch.adapter.test.ts:365, `expect(tab.failures).toStrictEqual([])`. `leaves out a read the network dropped, which no code of ours can fix` at site/src/observability/error-reporting.adapter.test.ts:186, `expect(sentry.captureException).not.toHaveBeenCalled()` | PASS |
| D07 | 3: an HTTP status is still reported | `hands every caller the refusal at once, reports it, and waits for nothing` at site/src/lib/read-batch.adapter.test.ts:422. Assertion: `expect(tab.failures).toStrictEqual([{ status: 400, size: 2 }])` | PASS |
| D08 | 3: an unreadable body is still reported | `rejects every caller when the answer is not JSON, and reports it` at site/src/lib/read-batch.adapter.test.ts:397. Assertion: two `{ status: null, size: 2 }` | PASS |
| D09 | 4: no ticket once the member left | `lets go of the socket once the member left, and reads everything again on return` at site/src/lib/live-invalidation.setup.test.ts:163. Assertions: `expect(harness.requestTicket).toHaveBeenCalledTimes(1)` and `expect(harness.waits).toHaveLength(0)` | PASS |
| D10 | 4: no ticket while hidden | `closes the socket when the page is hidden, and invalidates everything when it opens again` at site/src/lib/live-invalidation.setup.test.ts:141. It drives `setVisible(false)`, and `stop` cancels the retry | PASS |
| D11 | 4: no ticket while offline | `asks for no ticket while the phone is offline, and reads everything again once back` at site/src/lib/live-invalidation.setup.test.ts:187. Assertion: `expect(harness.requestTicket).toHaveBeenCalledTimes(1)` | PASS |
| D12 | 4: absence starts after nine minutes | `counts the member as gone before the gateway closes the idle socket, and says so once` at site/src/lib/member-presence.adapter.test.ts:20. Assertion: `expect(presence.isPresent()).toBe(false)` at `ABSENCE_DELAY_MS` | PASS |
| D13 | 4: a dropped read is not asked again while the member is away | `is asked again while a member is there, never after nine minutes without a gesture, and again once they are back` at site/src/lib/query-client.setup.test.ts. Assertion: `expect(read).not.toHaveBeenCalled()` after a second absence delay | PASS |
| D14 | 4: another member's change still shows live | `invalidates the queries that read what a message says was written, and only those` at site/src/lib/live-invalidation.setup.test.ts:124. Assertion: `expect(isInvalidated(harness.queryClient, ['setlists', 'list'])).toBe(true)` | PASS |
| D15 | 4: coming back after a dropped read shows current concerts | The test of D13 claims "and again once they are back", and hides the defect of A06. After the touch it calls `await queryClient.invalidateQueries({ queryKey: songKeys.list() })` itself, at site/src/lib/query-client.setup.test.ts:248, which the page does only when a socket reopens. Without that call, the probe counts 0 reads. No test covers a visitor who is not signed in, or a first socket that opens on return | FAIL (blocking) |
| D16 | 4: coming back refreshes a member whose socket had opened before | D09, on return: `expect(isInvalidated(harness.queryClient, ['songs', 'list'])).toBe(true)` | PASS |
| D17 | 4: a touch, a key or a scroll counts as a return | `brings the member back on a %s, and waits the whole delay again` in site/src/lib/member-presence.adapter.test.ts. Assertion: `expect(presence.isPresent()).toBe(true)` | PASS |
| D18 | 4: a return to the tab counts as a return | `brings the member back when the page is shown again` at site/src/lib/member-presence.adapter.test.ts:71. Assertion: `expect(presence.isPresent()).toBe(true)` | PASS |
| D19 | 4: a scene or a recording stays live | `keeps a screen held awake live without a touch, until it is let go` at site/src/lib/member-presence.adapter.test.ts:79. Assertion: `expect(presence.isPresent()).toBe(true)` after three delays | PASS |
| D20 | 5: a warm read has one step less, with its proof | `looks up only the session before the read of a signed-in member` in api/src/auth/member-session.middleware.test.ts. Assertion: `expect(loadAppConfig).not.toHaveBeenCalled()` | PASS |
| D21 | 6: the back control leads to the parent | `returns to the parent as it was left, and the browser back then goes to what came before it` at site/src/components/molecules/step-back.hook.test.tsx:59. Assertion: ``getByText(`${SETLIST}?tab=songs`)`` | PASS |
| D22 | 6: the browser back does not bounce | `puts the parent in place of a page opened from elsewhere, so the browser back never reopens it` at site/src/components/molecules/step-back.hook.test.tsx:69. Assertion: `expect(screen.getByText('/home')).toBeTruthy()` | PASS |
| D23 | Records: kept 30 days, deleted with the member | `forgets what is older than 30 days, and nothing younger` at api/src/idempotent-writes/idempotent-writes.middleware.test.ts:372, and `deletes what a member sent when the member is deleted` at :385. Neither file changed in this diff, and both ran in C02 | PASS |
| D24 | Records: created from every form | `puts every write route in one group, so a new slice cannot ship without choosing` at api/src/idempotent-writes/kept-write-coverage.test.ts:26, unchanged, ran in C02 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | pragma creates that name their row, such as `insertTask` (tasks.repository.ts:74) | Check-then-write, concurrent proof | Held by each primary key: `.onConflictDoNothing({ target: taskTable.id })`. `writes one $name when two creates of one identifier arrive together` in given-ids.controller.test.ts now holds the table until both writes wait, with `runWithWritesToTableHeld(table, 2, …)`, and asserts `[201, 201]`, the same `id` and one notice. This closes R05 and E01 of the last report | PASS |
| E02 | pragma `insertSongWithoutNotice` (songs.service.ts:135) | Check-then-write | The database refuses first, by the key or by the unique Deezer track. The code then reads the holder: `const isSameCreate = taken.holder.id === values.id;` answers the row to its own twin with `isNew: false`, so the band gets one notice. Same concurrent test, `song` case, with a `deezerTrackId`. `still refuses a song whose Deezer track another song holds` keeps the 409 | PASS |
| E03 | pragma take comments (takes.repository.ts:200) | Concurrent proof | `.onConflictDoNothing({ target: takeCommentTable.id })`, and `writes one comment under it, and refuses one that belongs to another take` now sends both with the table held | PASS |
| E04 | talos `readContextRows` (memory-context.repository.ts) | Write path | It reads only, in one statement, and writes nothing | PASS |
| E05 | last-loop-lepin `storedInstantSchema` | Write path | It narrows what a body may hold, and adds no write | PASS |
| E06 | Module-level state of the changed API files | Per process | The grep finds `let cachedDatabase` in talos `database/client.ts:26` only, a connection cache no rule rests on | PASS |

## Blocking findings

- A06 — once the retry of a dropped read stops for an absent member, their return does not start it again. A visitor on the public concerts page, or a member whose socket never opened, stays on the error after the network is back.
- D15 — the test that claims the return is covered triggers the refresh by hand, so it passes while the page does not refresh.

## Non-blocking findings

- none

## Notes

- One way to close A06 is to make the return of the member itself refetch the reads the network dropped, through `readMemberPresence().onChange`, and to drop the manual `invalidateQueries` from the test. The choice is the implementer's.
- A06 needs a page that stays visible for nine minutes. When the tab is hidden and shown again, the query library refetches stale reads on focus by default. I inferred that from the default options and did not probe it. How often a visitor meets the case is unknown.
- A06 also touches behaviour 11 of `writes-survive-the-network`, "is read again by itself when the network returns". Is a page nobody touched meant to be an exception there? The spec does not say.
- This is the third report on this spec, and the brief calls it round 1 with no previous report. Findings R04, R05 and E01 of `technical-validation-2026-12-23-1031.md` are closed as those rows were written. A06 is a new defect of the fix for R04.
- `ab716dd94` changes how a waiting change leaves the phone, a large part of this diff. Is it graded against its own spec in another report?

## Verdict: FAIL
