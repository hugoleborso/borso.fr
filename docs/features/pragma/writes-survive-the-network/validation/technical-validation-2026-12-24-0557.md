# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: e5bd169d027505a80d80bc42613b57b5daed3969
- Run at: 2026-12-24T06:04:20Z
- Round: 2
- Reviewed: 5ddf84466c623a11d024e99bebecd50616779dcf
- Touched workspaces: `@borso-app/pragma`, its site only

The previous report (05:06) is a round 1 that failed, so this round reads only `713d9794c2b8ad0c237fe279febe60a282e4fafe..HEAD`, one commit. The other rows of the spec stand in the earlier reports.

The commit adds one sentence to behaviour 11, so that sentence gets its rows in A and D. The commit also says D13, D16, D17 and D67 of the visual reviews of 05:06 are fixed. 4 claims routed to /visual-validation; out of scope for this report. They are the layout fixes of those rows, and nothing here says they hold.

`S` is `apps/pragma/site/src`. "Red probe" means the code was changed, the tests run, and the file restored. "Probe" means a temporary test in `kept-writes.test.tsx`, with the real `query-client.setup`, `outbox` and `tasks.queries` over a stubbed `fetch` and fake timers. No probe is left in the tree.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 11 | The first read of a list opens at once, even while a change of that list waits | S/lib/outbox-reads.setup.ts:32 | `if (query.state.data === undefined) return await readBesideKeptChanges(read, context, roots);`, which starts with `const firstAnswer = await read(context);` and waits for no change. Holds when the change is already in the outbox's memory. The case where the change comes second is D03 | PASS |
| A02 | 11 | It is made again once the server has applied the change | S/lib/outbox-reads.setup.ts:14 | `const wasChangeWaiting = isChangeWaiting();` reads the outbox's memory. At an opening that memory is empty until IndexedDB answers, so a change that waits on disk is not seen. The failing case is D02 | FAIL (blocking) |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | C03, two surviving mutants (blocking) | `5ddf84466` S/lib/page-header-room.adapter.ts:13, `if (element === null) return undefined;` then `if (holder === null) return undefined;`. The mutation gate now scores 100, 16 killed, 0 survived (C03 below) | PASS |
| R02 | D03, no test on the scene's notice (non-blocking, said fixed by the commit message) | `5ddf84466` S/components/organisms/FailureNotice.test.tsx:300, "stands above the sheets of its scene, and keeps its room in that scene alone". Red probes: it fails with `z-55` removed, and it fails with `keepRoom: reserveRoomForFailureNotice` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 13 changed `.ts` and `.tsx` files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the same 13 files | no assertion and no `any` type | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B04 | Standards checklist | `BottomActions`, `SceneTitle`, `AppShell`, `TaskForm`, `outbox-reads.setup` and `page-header-room.adapter` read in full. `ConcertTicket`, `SetlistScenePage`, `RoundAction` and `tokens.css` read through their diff and the code around it | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 713d9794c2b8ad0c237fe279febe60a282e4fafe --coverage --reporter=verbose` | 0, 68 files, 798 tests, coverage 100%. `kept-writes`, `FailureNotice`, `AppShell` and `page-header-room.adapter` tests are in the run | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 713d9794c2b8ad0c237fe279febe60a282e4fafe apps/pragma` | 0, one gated file, 16 mutants killed, 0 survived, score 100 | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 11: a first read that leaves while a change waits in memory ends on what the server holds after the change, whichever answers first | "is on a screen whose first read left while it waited and is answered $order", S/lib/kept-writes.test.tsx:298, `expect(app.titles()).toEqual([]);`. Red probes: both cases fail with the old gate, and "after the server applied it" fails when the second read is removed | PASS |
| D02 | 11: the same, when the change waits on disk from an earlier opening | None, and the behaviour is wrong. **Failing case:** delete a task with no network, close the app, open it again with the network on a list the phone holds no copy of. Probe in the order of `main.tsx`, the outbox loaded first and the list mounted next, with IndexedDB answering after 20 ms, the read after 300 ms and the deletion after 100 ms. The requests are `start GET, start DELETE, end DELETE, end GET`. No second read leaves. Ten minutes later the server holds 0 tasks and the screen still shows "Old title". The same probe passes when the disk answers before the read leaves. Cause: `wasChangeWaiting` is false, and the invalidation the outbox announces while the first read is in flight starts no new read, because query-core cancels a fetch only when the query has data (`query.js:355`). Introduced: pre-existing, left by this fix | FAIL (blocking) |
| D03 | 11: "The first read of a list opens at once", when the change is made while that read is on its way | None, and the list never opens. **Failing case:** open Tasks with no saved copy on a slow network, and add a task before the list answers. Probe: the read takes 2 s, `useCreateTask` is called 10 ms after it left, the server saves in 100 ms. Ten minutes later `useTasksList` has no data, `status: 'pending'`, `fetchStatus: 'idle'`, and only one read ever left. The page then shows neither list nor sentence, because `selectReadOutcome` answers `unread` and `ReadStatus` draws nothing for it (read, not measured). Cause: `onMutate` calls `cancelQueries` (S/lib/queries/tasks.queries.ts:70), and nothing reads again after an undelayed save. The probe has no live connection, and leaving the page and returning would read again (inferred). Introduced: pre-existing | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this revision | Does it write to a database or keep server state? | `git diff --stat 713d9794c..HEAD` lists only `site/src` files and documents. No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |

## Blocking findings

- A02 and D02 — One defect. A change waiting on disk is not seen by a first read that leaves before IndexedDB answers, so a deleted row comes back and stays.
- D03 — A change made while the first read of its list is on its way cancels that read for good, so the list never opens.

## Non-blocking findings

- None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- How often D02 happens is not measured. The saved copy is read from `localStorage` and the waiting changes from IndexedDB, so the read leaving first is likely at any opening (inferred). It needs a list with no saved copy, for example a screen never opened that reads the same root, or a copy older than seven days while a change is kept for 14.
- D03 was probed on tasks only. `cancelQueries` is called at 58 places in the site's non-test sources. Do the other lists stay unread in the same way?
- The new test of `AppShell.test.tsx:97` renders `BottomActions` beside the shell, not inside its `main`, and checks class names. It does not show that the selectors match on a real page. Is that covered by the visual pass?

## Verdict: FAIL
