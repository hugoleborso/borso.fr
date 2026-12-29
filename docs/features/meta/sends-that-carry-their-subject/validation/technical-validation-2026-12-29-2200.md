# Technical validation — A screen shows the failure and the wait of the send it is about

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/quirky-darwin-wbesov
- Base: 4ea5ca4fc2f40a0d3e0918384de1032ed9f1c628
- Run at: 2026-12-29T21:54:39+00:00
- Round: 2
- Reviewed: d59f973851bea605a4ad6d3605e23f22aeb0392e
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/talos

This is round 2 of `technical-validation-2026-12-29-2145.md`, which failed. It reads `73d221e32fc58bd37da9c715f8e670b765397039..HEAD`. The commit of this spec is `0258216d4`. The other one, `d59f97385`, belongs to other specs and is not read here. Every row outside this diff stands in the earlier reports.

No commit message names a finding. A02, A06 and A10 are answered by sentences that `0258216d4` changes in the spec, so I checked the reasons written there as dismissals.

0 use cases routed to /visual-validation; out of scope for this report. Paths starting with `components/`, `lib/` or `routes/` are relative to `apps/<app>/site/src/`. LLL is last-loop-lepin.

"Red" means that I planted the defect and saw the named test fail. Every file was restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 4, amended | "the history holds only the rows whose decision is being recorded or taken back" | Talos components/organisms/ProposalHistorySheet.tsx:32, :54 | `const slugsBeingWritten = useProposalsBeingWritten();` then `isDisabled={slugsBeingWritten.has(proposal.slug)}` | PASS |
| A02 | 18, amended | "Two that failed name both runners, as far as 40 characters go. Past that, the first is named and the others are counted" | LLL components/organisms/FollowFailure.tsx:18, components/organisms/admin-errors.core.ts:321 | `const name = selectShownNames(names);` and `if (longer.length > LONGEST_LIST_OF_CHANGED_NAMES) break;`, the constant being 40 | PASS |
| A03 | Decided, new | "Each answer to a follow is followed by a new reading of the list" | LLL lib/queries/follows.queries.ts:77 | `void queryClient.invalidateQueries({ queryKey: followed, exact: true });` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02 (blocking) | `0258216d4` keeps the code, and changes behaviour 4 to match it. Code and sentence now agree (A01). The reason given at spec.md:55 is false: "A decision of Talos being recorded holds its row in the history too, because taking it back could reach the server first." Both mutations carry `scope: PROPOSALS_WRITE_SCOPE` (Talos lib/queries/proposals.queries.ts:93, :130), and the library runs one scope in order. Replayed with the real hooks and the application's own `queryClient`: a decision held by the server, then its cancellation sent. The requests were `sent POST`, `answered POST`, `sent DELETE`, `answered DELETE`, and no `DELETE` left while the `POST` was held. Another tab or a reloaded page does not know of the pending decision, so the held row does not protect that case either | FAIL (blocking) |
| R02 | A06 (blocking) | `0258216d4` states the limit of 40 characters in behaviour 18, and tests it at LLL components/organisms/FollowFailure.test.tsx:12 | PASS |
| R03 | D09 (blocking) | `0258216d4` LLL routes/follow-stars.test.tsx:279, `says on the page of a runner that his follow failed`. Red with `runnersNotSaved.length > 99` planted at routes/RunnerProfilePage.tsx:115 | PASS |
| R04 | A08 (non-blocking) | `0258216d4` removes the sentence that said the failure does not name the runner | PASS |
| R05 | A10 (non-blocking) | Dismissed at spec.md:53: "His star is empty there, which shows it. Behaviour 3 treats a refused proposal the same way." Both hold. Round 1 replayed the case and found the star free and empty. Behaviour 3 opens the question again with no alert | PASS |
| R06 | B02 (non-blocking) | `0258216d4` LLL lib/queries/follows.queries.ts:77 reads the list again after each answer | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a pessimistic mutation writes what the response holds, then invalidates the affected key" | `follows.queries.ts`, the one source file of the fix, read in full against `query-pessimistic-mutation` | `setQueryData(followed, …)` at :72, then `invalidateQueries` at :77 | PASS |
| B02 | Standards checklist, the other `reviewer` bullets | same file read in full | No finding | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` on the four changed files, the diff read for `as` | No match, and no assertion added | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 73d221e32fc58bd37da9c715f8e670b765397039` printed `typecheck-last-loop-lepin`, `typecheck-talos`, `knip`, `oxlint`, `tests-last-loop-lepin`, `tests-talos`, `commitlint` and `tooling`. The range changes neither `pnpm-lock.yaml` nor `pnpm-workspace.yaml`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 73d221e32fc58bd37da9c715f8e670b765397039 --coverage --reporter=verbose`: 7 files, 211 tests, `follow-stars.test.tsx` and `FollowFailure.test.tsx` among them. The coverage summary of this run is empty (0/0), so it measures nothing | 0 | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --changed 73d221e32fc58bd37da9c715f8e670b765397039 --coverage --reporter=verbose`: 1 file, 14 tests, `ProposalBoard.test.tsx`. Same empty coverage summary | 0 | PASS |
| C03 | both | e2e: not run: no api/ or domain/ file changed | n/a | PASS |
| C04 | both | every `*.utils.ts` has a sibling `*.utils.test.ts` (loop over `find`) | no file missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4. The history holds the row whose decision is being taken back, and leaves the other free | `holds in the history the decision being taken back alone`, Talos components/organisms/ProposalBoard.test.tsx:378, `expect(heldTitles).toEqual([expect.stringContaining('Réserver la salle')])` :402. Not planted again in this round | PASS |
| D02 | 4. The history holds the row whose decision is being recorded | `holds in the history the decision being recorded alone`, same lines. Red when the sheet reads cancellations only: `expected [] to deeply equal [ Array(1) ]` | PASS |
| D03 | 18. Past 40 characters, the first is named and the others are counted | `names the first runner and counts the others, when their names pass 40 characters`, LLL components/organisms/FollowFailure.test.tsx:12, `'Maximilien_Robespierre +1'`. Red with `names.join(', ')` | PASS |
| D04 | 18. The failure shows on a runner's page | `says on the page of a runner that his follow failed`, LLL routes/follow-stars.test.tsx:279, `expect(screen.getByRole('alert').textContent).toBe(` :287. Red | PASS |
| D05 | Decided. A runner followed from another tab appears | `shows a runner followed from another tab once a follow is answered`, LLL routes/follow-stars.test.tsx, `toEqual(['Alice', 'Bruno', 'Chloe'])` :252. Red without `invalidateQueries`: `expected [ 'Alice', 'Chloe' ]` | PASS |
| D06 | 17. A list being read meanwhile takes neither off, page open | `keeps a follow answered before a reading of the list that left first`, rewritten by the fix, `toEqual(['Alice', 'Chloe'])` :244. Red with both `cancelQueries` and `invalidateQueries` removed: `expected [ 'Chloe' ]`. Either one alone holds this case | PASS |
| D07 | 17. The same, when the page is left before the answer | (none found). Only `cancelQueries` (follows.queries.ts:71) holds this case, because `invalidateQueries` reads nothing again for a page that is closed. Without that line the 13 tests of the file stay green. Failing case, replayed with it removed: a reading leaves, Alice is followed, her page is left, the follow is answered, then the older reading lands. The list kept is `['chloe']`, where the server holds Alice too. With the line it is `['chloe', 'alice']`, so the code is right today. Before the fix, a test went red without this line | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None changed | Does the fix write to a database or keep state in a process? | `git diff --name-only 73d221e32..HEAD -- apps packages infra` lists `follows.queries.ts` and three site tests | PASS |

## Blocking findings

- R01 — The spec justifies the held history row of Talos by a race that the shared write scope already prevents. The code needs no change. The sentence needs its true reason, or the row reads `proposalKeys.cancellation()`.

## Non-blocking findings

- D07 — Since the fix, no test sees `cancelQueries` removed from `useToggleFollow`, and it alone protects a follow answered after its page was left.

## Notes

- R01 is typed blocking because my definition makes a dismissal with a false reason blocking. Nothing breaks for the user: a row is held a moment longer than it needs to be.

## Verdict: FAIL
