# Technical validation — A screen shows the failure and the wait of the send it is about

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/quirky-darwin-wbesov
- Base: 4ea5ca4fc2f40a0d3e0918384de1032ed9f1c628
- Run at: 2026-12-29T21:46:10+00:00
- Round: 1
- Reviewed: 73d221e32fc58bd37da9c715f8e670b765397039
- Touched workspaces: @borso-app/last-loop-lepin, @borso-app/talos

This is a round 1 on the revision made since `technical-validation-2026-12-29-2012.md`, which passed. It covers what that revision adds to the spec: the second half of behaviour 4, behaviours 16 to 18, and three sentences of *Decided while building*. The other rows stand in that report. The range also carries other specs. This report reads the files of `b6f97c6b4` and `32bc02a50`, less the error reporting of Last Loop Lepin (`main.tsx`, `observability/`), which belongs to another spec.

No commit message dismisses a finding of that report. Its one finding, B04, is fixed: the dantotsu now quotes `expected [ 'Alice' ] to deeply equal [ 'Alice', 'Bruno' ]`.

0 use cases routed to /visual-validation; out of scope for this report. Paths starting with `components/`, `lib/` or `routes/` are relative to `apps/<app>/site/src/`. LLL is last-loop-lepin.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 4 | The page of a proposal opened again during its decision holds its buttons | Talos components/organisms/ProposalView.tsx:41 | `const isWriting = useProposalsBeingWritten().has(slug);` | PASS |
| A02 | 4 | "the history holds only the decision being taken back" | Talos components/organisms/ProposalHistorySheet.tsx:32, :54 | `useProposalsBeingWritten()` with no argument reads every write, decisions included. Failing case, replayed: accept « Envoyer le CV », hold its answer, open the history. The button `Revenir sur ma décision` of that row is disabled, and nothing is being taken back. With the line before this revision, `cancelDecision.isPending`, the same button is enabled. `useProposalsBeingWritten(proposalKeys.cancellation())` reads what the sentence says | FAIL (blocking) |
| A03 | 16 | Each star waits for its own runner, on the four places | LLL RunnerList.tsx:194, RelayRanking.tsx:136, FollowSheet.tsx:193, RunnerFocusCard.tsx:89 (components/organisms/), routes/RunnerProfilePage.tsx:110 | `isPending={controls.runnersBeingSaved.has(entry.runner.slug)}`, and the same reading on the others | PASS |
| A04 | 17, Decided | An answer changes its own runner, and stops a reading that left before it | LLL lib/queries/follows.queries.ts:71-75 | `await queryClient.cancelQueries({ queryKey: followed, exact: true });` then `{ runnerSlugs: applyFollowChange(known.runnerSlugs, variables) }` | PASS |
| A05 | 18 | A failed follow names its runner, even when another left after it | LLL components/organisms/follow-stars.hook.ts:26 | `setRunnersNotSaved((others) => [...others, runnerSlug]);`, on the promise of each send | PASS |
| A06 | 18 | "Two that failed name both runners" | LLL components/organisms/FollowFailure.tsx:18 | `selectShownNames(names)` stops at 40 characters for the whole list. Failing case, replayed on the live page with the names `Maximilien_Robespierre` and `Alexandre_Montgolfier`, 22 and 21 characters: the alert reads `Maximilien_Robespierre +1 · Follow not saved. Try again.` The second runner is not named | FAIL (blocking) |
| A07 | 18 | The failure leaves at the next try | LLL components/organisms/follow-stars.hook.ts:24 | `clearFailure();` opens `toggle` | PASS |
| A08 | Decided | "The failure of a follow keeps its text and does not name the runner" | LLL i18n/en.json, `follow.failed` | `"{{name}} · Follow not saved. Try again."`. The text changed and names the runner, as behaviour 18 asks. The two sentences of the spec contradict each other, and the code follows the behaviour. The application is right, so the sentence is what to correct | FAIL (non-blocking) |
| A09 | Decided | A mutation that serves several rows returns a `RowSend`; `useCorrectPunch` does not | LLL lib/row-send.types.ts:7 | `readonly mutateAsync: (variables: Variables) => Promise<unknown>;`, returned by the eight row mutations of `punches.ts`, `passages.queries.ts`, `registration.queries.ts` and `follows.queries.ts`; `export function useCorrectPunch() {` | PASS |
| A10 | 18 | A follow refused after its page was left and opened again | LLL components/organisms/follow-stars.hook.ts | The names live in the state of the page that sent. Failing case, replayed: follow Alice on her page, leave it, open it again, then the server answers 500. Her star is held, then free and empty, and no alert shows. The spec does not speak of this case for the failure, only for the wait | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist: "a row, a card or a question whose subject can change while a write is in flight reads the send of that subject" | changed source files read | Every star, the proposal page and the history rows read a set of subjects | PASS |
| B02 | Standards checklist: "a pessimistic mutation writes what the response holds, then invalidates the affected key" | read in full, and replayed | `useToggleFollow`, `onSuccess`, at lib/queries/follows.queries.ts:69-77 invalidates nothing. It now also ignores the rest of the answer and cancels a reading on its way. With Bruno followed from another tab, a reading that would bring him is cancelled by the answer to Alice, and the list shows `[ 'Alice', 'Chloe' ]` where the server holds the three. Ignoring the rest is decided in the spec; not reading again is not. Introduced: the missing invalidation is pre-existing, its effect is this branch; Fix size: one line | FAIL (non-blocking) |
| B03 | Standards checklist, the other `reviewer` bullets | changed source files read, against `organism-presentational`, `hook-stateful-helper`, `query-pessimistic-mutation`, `organism-mutation-panel` and `row-send-type` | No finding | PASS |
| B04 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` on the changed LLL files, the diff read for `as` | No match, and only `as const` | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 4ea5ca4fc2f40a0d3e0918384de1032ed9f1c628` printed `tests-last-loop-lepin` and `tests-talos`. The range changes `pnpm-lock.yaml` (the patched Stryker), so both core suites ran again in full.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --coverage --reporter=verbose`: 170 files, 2239 tests, `follow-stars.test.tsx` among them, coverage 100 % | 0 | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:core --coverage --reporter=verbose`: 214 files, 1867 tests, coverage 100 % | 0 | PASS |
| C03 | both | e2e: not run: this spec changes no `api/` or `domain/` file | n/a | PASS |
| C04 | @borso-app/last-loop-lepin | `pnpm run typecheck` | 0 | PASS |
| C05 | both | every `*.utils.ts` has a sibling `*.utils.test.ts` (loop over `find`) | no file missing | PASS |

## D. Test coverage of spec

"Red" means that I planted the old reading, or a wrong one, and saw the named test fail. Every file was restored. Tests without a path are in `apps/last-loop-lepin/site/src/routes/follow-stars.test.tsx`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 4. The page opened again holds its buttons, and the page of another proposal does not | `opened again on %s while one is being decided, holds its buttons: %s`, Talos ProposalView.test.tsx:226, `expect(findButton(tree, 'Accepter')?.disabled).toBe(held)` :238. Red both ways | PASS |
| D02 | 4. The history leaves the other rows free | `holds in the history the decision being taken back alone`, Talos ProposalBoard.test.tsx:375, `expect(heldTitles).toEqual([expect.stringContaining('Réserver la salle')])` :399. Red. It sets up no decision being recorded, which is the case of A02 | PASS |
| D03 | 16. Runner list, relay list and follow sheet: the others are free, his own is held until his answer | `holds in the $place each star until its own answer, and no other`, :178, `expect(listHeld()).toEqual([first, second])` :185 and `toEqual([first])` :187. Red on the three | PASS |
| D04 | 16. The star beside the map stays free | `leaves the star of the runner beside the map free while another one is saved`, :191, `expect(listHeld()).toEqual(['Alice'])` :196. Red | PASS |
| D05 | 16. The star of a runner's page is held until his answer | `holds the star of a runner whose page is opened again while it is saved`, :258, `toEqual(['Alice'])` :268 and `toEqual([[], ['Alice']])` :271. Red | PASS |
| D06 | 17. Both are followed, whichever answer arrives first | `keeps both runners when two follows are answered in $order`, :206, `toEqual(['Alice', 'Bruno', 'Chloe'])` :212. Red | PASS |
| D07 | 17. A list being read meanwhile takes neither off | `keeps a follow answered before a reading of the list that left first`, :224, `toEqual(['Alice', 'Chloe'])` :231. Red without `cancelQueries` | PASS |
| D08 | 18. The failure names its runner on the live page, even when another left after it | `says that a follow failed even when another one left after it, until the next try`, :234, `toBe(english.follow.failed.replace('{{name}}', 'Alice'))` :240. Red | PASS |
| D09 | 18. The failure shows on a runner's page | (none found). With `runnersNotSaved.length > 0` replaced by `> 99` at RunnerProfilePage.tsx:115, the page never says that a follow failed, and the 2239 core tests stay green. A copy of the test of :258 that stays on the page and answers 500 finds the alert, so the code is right today | FAIL (blocking) |
| D10 | 18. Two that failed name both runners | `names every runner whose follow failed`, :247, `'Bruno, Alice'` :253. Red. It uses two names of five letters, so it does not see A06 | PASS |
| D11 | 18. The failure leaves at the next try | same test as D08, `expect(screen.queryByRole('alert')).toBeNull()` :244. Red | PASS |
| D12 | Decided: the rest of an answer is ignored once a list is known | `keeps a runner no longer followed out of the list, whatever is answered after`, :215, `toEqual(['Alice'])` :221. Red | PASS |
| D13 | Decided: a `RowSend` has no `isPending` | **structural:** lib/row-send.types.ts:7. `registerPunch.isPending` planted at PunchPanel.tsx:287 makes `pnpm run typecheck` exit 1 with TS2339 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None changed on the server | Does this revision write to a database or keep state in a process? | `git diff --name-only 4ea5ca4fc..HEAD` on `api/` and `domain/` of the two apps lists one test file, `agent-changes-failure.test.ts`, of another spec | PASS |
| E02 | `saveFollow` (LLL api/src/notifications/notifications.repository.ts:130), which one device can now call twice at once | Check-then-write | `insert(followsTable).values(follow).onConflictDoNothing()`, on the primary key (edition, device, runner) at notifications.schema.ts:34. Two runners are two rows, and no rule spans them | PASS |

## Blocking findings

- A02 — The history of Talos holds the row of a decision being recorded, where the spec holds only the one being taken back.
- A06 — Two failed follows name one runner and `+1` once the two names pass 40 characters together.
- D09 — No test sees the failure of a follow on a runner's page.

## Non-blocking findings

- A08 — *Decided while building* says that the failure does not name the runner, against behaviour 18 and the code.
- A10 — A follow refused after its page was left and opened again is said nowhere.
- B02 — `useToggleFollow` cancels a reading of the list and never asks for it again.

## Notes

- The live page shows the failure of the latest kind of action only (`selectLiveFailureKey`). A follow that fails after the spectator pressed the alert switch is not shown. That rule is older than this branch. Should behaviour 18 hold there too?
- `validation/covering-tests.md` stops at behaviour 15. The gate that asked for it is deleted. Should the file go too?

## Verdict: FAIL
