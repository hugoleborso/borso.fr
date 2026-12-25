# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: `claude/pensive-gates-gch1fz`
- Base: b82c1b66b3c2d96e29c8108572cef68ef81af4f4
- Run at: 2026-12-24T03:25:45Z
- Round: 2
- Reviewed: e5bd169d027505a80d80bc42613b57b5daed3969
- Touched workspaces: `@borso-app/pragma`, its site only

This round reads `e0b963ccf91dc5f45d238744fc00962a5bfefb2c..e5bd169d027505a80d80bc42613b57b5daed3969`, one commit. No use case of this diff is routed to /visual-validation. The commit also changes behaviour 15 of the spec, so its new sentences are rows here. `S` is `apps/pragma/site/src`.

"Measured" means a throwaway test on the real `queryClient` and the real read transport, with a stubbed `fetch`. "Red probe" means the code was removed, the test run, and the file restored. No probe file is left.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 15 | "It starts from one second again after a success" | S/lib/query-client.setup.ts:50 | `query.setState({ ...query.state, errorUpdateCount: 0 });` in the cache's `onSuccess`. Measured with the read-ahead mounted: seven cuts of 2.5 s, each followed by a read 501 ms after the network is back, and 501 ms again after a cut of 20 s | PASS |
| A02 | 15 | "and at each opening" | S/lib/queries/persisted-query.core.ts:36 | `errorUpdateCount: 0,`. Measured through a save and a restore: the count goes from 4 to 0, and the next wait is one second | PASS |
| A03 | 15 | "The wait between two attempts doubles from one second" | S/lib/queries/network-retry.core.ts:26 | `return selectRetryDelay(read.state.errorUpdateCount - 1);`. Measured in a cut of 20 s: attempts start at 0, 2.0, 5.0, 10.0 and 19.0 s, so the waits after each failed attempt are 1, 2, 4 and 8 s | PASS |
| A04 | 15 | "An attempt sends the read, and sends it once more a second later before it counts as failed" | S/lib/read-batch.adapter.ts, `retryOnce` and `RETRY_DELAY_MS = 1000` | `waitBeforeRetry(() => {`. Measured: sends at 0 and 1.0 s, then 2.0 and 3.0 s, then 5.0 and 6.0 s | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A06, blocking: the wait grows from one cut to the next | `e5bd169d0` S/lib/query-client.setup.ts:50, S/lib/queries/persisted-query.core.ts:36, S/lib/queries/network-retry.core.ts:26. The reported case now gives 501 ms at each cut, where it gave 14.5 s at the fourth and 28.5 s at the fifth | PASS |
| R02 | D45, blocking: no test cuts the network again after a recovery | `e5bd169d0` S/lib/query-client.setup.test.tsx:286. Red probe: it fails without the reset, and without the `- 1` | PASS |
| R03 | D39: no test holds the mount of the read-ahead | `e5bd169d0` S/App.test.tsx:46. Red probe: it fails without `<OfflineReading />` | PASS |
| R04 | D51: no test holds the read-ahead flag | `e5bd169d0` S/lib/queries/offline-reading.queries.test.tsx:298. Red probe: it fails with `isReadAhead: false` | PASS |
| R05 | D52: no test holds the consent page fix | `e5bd169d0` S/App.test.tsx:182. Red probe: it fails with the former `<View />` | PASS |
| R06 | Note on a deleted song coming back, dismissed by the commit message: "A list read cancelled by a deletion may leave the detail of the deleted song in the copy. No screen links to it." | The reason does not hold. S/components/organisms/SketchHeaderActions.tsx:39 links to it: `to={`/catalog/${songId}`}`, and the sketch the phone holds keeps that `songId` after the deletion. **Failing case, measured with the real `SketchPage`, `SongDetailPage` and hooks:** open the sketch of a composition that is in the catalogue. Delete its song while the song list is being read, and let that read answer with the list from before the deletion. Go back to the sketch and tap "Open the song". The page of the deleted song opens in full, with Edit and "Record a take", and no word that it is gone. The same steps with no list read in flight show "This song is no longer in the catalog." Cause: S/lib/queries/songs.queries.ts:53 writes each song's detail even when the list read was cancelled. Introduced: this branch, since the base wrote no detail from the list | FAIL (blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 8 changed files | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | grep on the 8 changed files | every match is prose in a test title | PASS |
| B03 | Types | `pnpm --filter @borso-app/pragma run typecheck` | no error printed | PASS |
| B04 | Standards checklist | S/lib/query-client.setup.ts, S/lib/queries/network-retry.core.ts and S/lib/queries/persisted-query.core.ts read in full | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed e0b963ccf91dc5f45d238744fc00962a5bfefb2c --coverage --reporter=verbose` | 0, 23 files, 413 tests, coverage 100%. The five changed test files are in the run | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh e0b963ccf91dc5f45d238744fc00962a5bfefb2c apps/pragma` | 0, 2 files, 52 mutants killed, none survived | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 15: the wait starts from one second again after a success | "waits one second again at each new cut, however many cuts came before", S/lib/query-client.setup.test.tsx:286, `expect(waitsOfEachCut).toEqual([` with `[1_000, 2_000]` four times | PASS |
| D02 | 15: it starts from one second again at each opening | "opens a failed read on its copy, to be read again", S/lib/queries/persisted-query.core.test.ts:71, `errorUpdateCount: 0,` at line 79. Red probe: it fails without the reset | PASS |
| D03 | 15: the wait doubles from one second, up to the ceiling | "reads again after a network drop, later at each failure", S/lib/queries/network-retry.core.test.ts:9, `expect(delays).toEqual([1_000, 2_000, 4_000, 30_000]);` | PASS |
| D04 | 15: an attempt sends the read twice before it counts as failed | "rejects every caller when the network drops twice, and reports neither drop", S/lib/read-batch.adapter.test.ts:365, `rejects.toMatchObject({ name: 'NetworkDropError', cause: offline })` | PASS |
| D05 | 15: the second send leaves a second later | "retries a refused batch once, a second later, as one batch", S/lib/read-batch.adapter.test.ts:667, `toStrictEqual(['/api/read-batch'])` at 999 ms, then two sends at 1,000 ms. It uses a 503; a dropped read goes through the same `retryOnce` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this diff | Does it write to a database or keep server state? | No `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file changed. The grep for a module-level `Map`, `Set` or `let` finds nothing in the three changed sources, which run in the browser | PASS |

## Blocking findings

- R06 — The commit dismisses the deleted song kept on the phone because "no screen links to it". The sketch page does, and the deleted song then opens as if it still existed.

## Non-blocking findings

None.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- R06 needs a narrow moment: the song is deleted while the song list is being read. It is blocking because the reason written in the history is false, as the rule on dismissals says. Both round-1 blocking findings are fixed.
- Without that moment, the sketch page still shows "Open the song" after the deletion, and the link ends on "This song is no longer in the catalog." I did not check whether the base does the same.
- Row B08 of round 1, the merge resolution files not read in full against the checklist, stays as that report left it. This round reads only the fix.

## Verdict: FAIL
