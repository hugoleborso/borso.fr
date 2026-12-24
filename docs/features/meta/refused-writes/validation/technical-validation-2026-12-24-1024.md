# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: 2f5a415ba062511307f9ebaff76aff61b557395a
- Run at: 2026-12-24T10:32:02+00:00
- Round: 2
- Reviewed: 14aca20d4411fb9f36ca442b69fe8e4c3d80a5c5
- Touched workspaces: @borso-app/pragma, @borso-app/talos, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso/shared, and the root (`lint-rules`, `.oxlintrc.json`)

This round reads `22253863983008c26f0184834d0afe69db428e72..HEAD`, one commit. The other rows stand in [the round-1 report](./technical-validation-2026-12-24-1005.md). 0 use cases of this diff routed to /visual-validation; out of scope for this report.

The fix carries new scope. It routes the plain cache writes of Talos and Last Loop Lepin through the shared module, and `setlist-breaks.queries.ts` of Pragma through its undo. Categories A and D cover the files round 1 never read.

Ten probe tests were written on the real hooks and functions, run, and deleted. Four failed, and rows A01, A02 and B03 quote them.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A03 | `14aca20d4` packages/shared/query-cache/optimistic-write.queries.ts:41-54. `recordRead` puts a read in the log, and `replayWithout` plays every later write from `refused.before`. Both cases of the row pass: case 1 in `tasks.queries.test.tsx:61`, case 2 by a probe on the real client | PASS |
| R02 | A04 | `14aca20d4` apps/pragma/site/src/lib/queries/setlists.queries.ts:131-139. `return { undos: [undoLink, undoSession] };`, and no opposite write is left | PASS |
| R03 | A05 | `14aca20d4` apps/talos/site/src/lib/queries/today.queries.ts:22-23. The clamp is inside the replayed update, `Math.max(0, old[countKey] + delta)` | PASS |
| R04 | A08 | `14aca20d4` packages/shared/query-cache/optimistic-write.queries.ts:47-54. The exact case of the row (create accepted, `done` refused, `todo` and `done` accepted) now ends on `done` (measured by a probe) | PASS |
| R05 | D05 | `14aca20d4` `keeps an answer stored between the refused write and a later one` at packages/shared/query-cache/optimistic-write.queries.test.ts:110, and `keeps a list read between the refused write and a later one` at :125 | PASS |
| R06 | D07 | `14aca20d4` `stays attached when a detach then an attach are both refused` at setlists.queries.test.tsx:45, asserted at :66-67; `leaves the count at zero when it started there` at drafts.queries.test.tsx:78, asserted at :92 | PASS |
| R07 | D18 | `14aca20d4` apps/mois-des-darons/site/src/screens-fit.test.tsx:172, `expect(screen.queryByText(/Pas de réseau/u)).toBeNull();` before anything is submitted. With `if (castVote.isError) castVote.reset();` deleted from VotePanel.tsx the test fails at that line (measured) | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 2, 3 | A refused delete or new order takes back its own change, for the breaks of a Pragma setlist too | apps/pragma/site/src/lib/queries/setlist-breaks.queries.ts:112-118, called from apps/pragma/site/src/components/organisms/SetlistEditor.tsx:183, apps/pragma/site/src/routes/setlists/SetlistOrderPage.tsx:149 and setlist-breaks.hook.ts:57 | `removeEntry.mutate({ setlistId, entryId }, { onError: failRemoval });` The undo is passed to `mutate`, and TanStack Query drops that callback once the same hook calls `mutate` again. **Case 1**: songs `a b c d`, a break after `c` (`songsBefore: 3`). Remove `a`, then `b` while the first request is pending; `a` is refused, `b` accepted. The songs end right, `a c d`, and the break ends at `songsBefore: 1` where it should be 2, so it is drawn after `a`. The failure message is not shown either (0 calls of `onFailure`). **Case 2**: two reorders that move the break to 2 then to 1, both refused. The break ends at 2, where it was 3. Both measured with the same two hooks and the same call shape as the screens. The dropped callback is older than this branch | FAIL (blocking) |
| A02 | 5 | A Talos counter keeps the later change when an earlier one is refused | apps/talos/site/src/lib/queries/drafts.queries.ts:51-57 | `const wasReady = drafts.some((draft) => draft.slug === slug && isDraftReady(draft.status));` then `shiftTodayCount(queryClient, 'readyDraftCount', wasReady ? -1 : 0)`. The difference is read from the refused prediction and replayed as is. **Case**: `readyDraftCount: 2`, draft `first` is `envoye`. Put it back to `pret` (the undo of the toast), delete it while that request is pending; the first is refused, the deletion accepted. The count ends at 1, where 2 drafts are ready (measured through `useChangeDraftStatus` and `useDeleteDraft`). `ReadyDraftList` does not disable the delete button while a change is pending. On `main` the restored snapshot ended on 2 (inferred from its code) | FAIL (blocking) |
| A03 | 8 | A single write behaves as before in the files round 1 never read | Last Loop Lepin `auth.ts:29`, `edition-settings.queries.ts:74`, `follows.queries.ts:59`, `push.queries.ts:88`, `registration.queries.ts`, `unclaimed-request.queries.ts:99-100`; Talos `focus.queries.ts:63`, `push.queries.ts`, `session.queries.ts:44`, `query-client.setup.ts:19` | Each replaces `queryClient.setQueryData(key, answer)` with `writeKeepingStaleness(queryClient, key, answer)`, same key and same value | PASS |
| A04 | commit message | "Every cache write of Talos and Last Loop Lepin goes through that module, and the lint rule Pragma had now holds there too" | .oxlintrc.json:576-577 | `"files": ["apps/{pragma,talos,last-loop-lepin}/site/src/**/*.{ts,tsx}"]`; `grep setQueryData` finds none left in the two sites outside tests | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the changed code files | 4 hits, all prose in comments, a lint message and a test title | PASS |
| B03 | Standard 06, as this commit words it: "its update reads nothing but its argument" (not a `reviewer` bullet) | read | `deriveTheCurrentEdition(queryClient, cached),` at apps/last-loop-lepin/site/src/lib/queries/editions.ts:38 reads the list from the cache at replay time, and the commit removed the line that derived it again after an undo. Failing case, on `writeTheEditionsOptimistically`: editions `a b c d` by start date, delete `d` (refused), `a` (accepted), `b` (refused). The list ends right, `b c d`, and the current edition ends on `c` instead of `b` (measured). No screen reaches it as read: the setup panel deletes only the current edition. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B04 | Standards checklist, every `reviewer` bullet | changed sources read against it | no finding on a bullet | PASS |

## C. Tests pass

`<reviewed-sha>` is 22253863983008c26f0184834d0afe69db428e72.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose` (78 files, 634 tests, with `tasks`, `setlists`, `cache-write`, `bars`, `setlist-breaks.hook`, `voting.utils`) | 0 | PASS |
| C02 | @borso-app/talos | same command (18 files, 174 tests, with `drafts.queries`) | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | same command (8 files, 121 tests, with `editions`) | 0 | PASS |
| C04 | @borso-app/mois-des-darons | same command (1 file, 13 tests, `screens-fit`) | 0 | PASS |
| C05 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <reviewed-sha> --coverage --reporter=verbose` (2 files, 12 tests) | 0 | PASS |
| C06 | root | `pnpm exec vitest run` on the tests of `no-direct-query-cache-write`, `no-snapshot-restored-on-refusal` and `no-refetch-of-optimistically-written-query` (3 files, 57 tests) | 0 | PASS |
| C07 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C08 | mutation | `scripts/mutate-changed.sh <reviewed-sha> <path>` on the five workspaces: `packages/shared` 6 killed, `apps/pragma` 44 killed, no survivor, no gated file in the other three | 0 | PASS |
| C09 | typecheck | `run typecheck` in the four apps and `packages/shared` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 2, 3. Refused removal or reorder beside a later one, for the breaks | (none found) `setlist-breaks.hook.test.tsx` refuses no request, and `SetlistOrderPage.test.tsx:173` covers an accepted reorder alone. See A01 | FAIL (blocking) |
| D02 | 5. A draft reopened then deleted, the reopening refused | (none found) `drafts.queries.test.tsx` covers two deletions and two status changes, never one after the other. See A02 | FAIL (blocking) |
| D03 | 8. A single write of the files in A03 | **structural:** same key and value go to `queryClient.setQueryData(queryKey, update)` in `store`, packages/shared/query-cache/optimistic-write.queries.ts:59 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database? | `git diff --name-only <reviewed-sha>..HEAD` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |
| E02 | `const historyOf = new WeakMap<CachedQuery, History>()` (packages/shared/query-cache/optimistic-write.queries.ts) | Per-process state | It lives in one browser tab, keyed by that tab's own query object, and holds no rule for the application | PASS |

## Blocking findings

- A01 — In Pragma, two songs removed or two reorders in a row: the refusal of the first never moves the setlist's breaks back and shows no message. D01 is its missing test.
- A02 — In Talos, deleting a draft whose reopening is then refused leaves the ready count one too low. D02 is its missing test.

## Non-blocking findings

- B03 — The current edition of Last Loop Lepin is derived from the cache inside a replayed update, which can end on the wrong edition after three writes.

## Notes

- Every blocking finding of round 1 is fixed. A01 and A02 are new. Round 1 never read `setlist-breaks.queries.ts`. It read the counter of A02 and missed this case.
- The replay moved from a `.core.ts` file to `optimistic-write.queries.ts`, which the mutation gate does not grade. The gate killed 140 mutants of the shared module in round 1 and has 6 left to kill.
- Round 1's B04, the mutation of arguments in a `.core.ts` file, no longer applies. `takeBackWrite` is gone.
- Question: a read that returns exactly the predicted value keeps the same reference, so `recordRead` does not log it. If another member made the same change and the member's own write is then refused, would the undo take the stored value off the screen? It was not run.
- The spec does not name the plain cache writes of A03 or the wider lint rule. The commit message and standard 06 do.

## Verdict: FAIL
