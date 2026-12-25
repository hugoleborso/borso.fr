# Technical validation — A refused write takes back only its own change

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/lessons-from-pr-574
- Base: 2f5a415ba062511307f9ebaff76aff61b557395a
- Run at: 2026-12-24T10:12:01+00:00
- Round: 1
- Reviewed: 22253863983008c26f0184834d0afe69db428e72
- Touched workspaces: @borso-app/pragma, @borso-app/talos, @borso-app/last-loop-lepin, @borso-app/mois-des-darons, @borso/shared, and the root (`lint-rules`, `scripts`)

2 claims of behaviour 9 routed to /visual-validation; out of scope for this report. The files were taken from the diff. Five probe tests were written on the real hooks, run, and deleted. Each one failed, and rows A03, A04, A05 and A08 quote them.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | Two tasks added, first refused, the list ends with the second alone | apps/pragma/site/src/lib/queries/tasks.queries.ts:63-79 | `const undo = writeOptimistically<TasksListResponse>(queryClient, listKey, (old) => {` and `onError: (_err, _vars, context) => context?.undo()` | PASS |
| A02 | 2 | Same for an edit, a delete, a new order, and a later change of another field of the row | packages/shared/query-cache/undo-own-change.core.ts (`undoInList`, `undoInFields`) | `const rows = (isOrderWritten ? selectOrder(beforeByKey) : orderNow)` and `return undoInFields(before, written, now, ownKey === undefined ? undoOwnChange : undoWholeValue)` | PASS |
| A03 | Goal, title, 2 | A refusal takes back only its own change | packages/shared/query-cache/optimistic-write.core.ts:30-35 | `const isUntouchedSince = isSame(now, (later.at(-1) ?? refused).written);` then `write.replay(state)` from `refused.before`. What was stored **between** the refused write and a later one is inside the later `written`, so the test says "untouched", and the replay drops it. **Case 1**, Pragma tasks: create "Book the van" is in flight, `amp` → `doing` waits, the create answers 201 with id `van`, the member retitles `amp`, then `doing` is refused. The list ends with the van under its temporary UUID instead of `van`, so the accepted answer is lost and a later edit of that task names an id the server does not know. **Case 2**: `amp` → `doing` is in flight, a list holding a new row `other` is stored (written directly in the probe, as a read would), the member retitles `amp`, `doing` is refused. The list ends as `[amp]`, and `other` is gone. Both measured | FAIL (blocking) |
| A04 | 3 | Two changes of one field both refused end on the value before the first | apps/pragma/site/src/lib/queries/setlists.queries.ts:140 | `return { undos: [undoSession, () => writeLink(!link.isLinked)] };` The undo writes the opposite, not the earlier value. Setlist `s` is on session `x`; detach then attach, both answered 500. The setlists list ends with `sessionIds: []` where it was `['x']`, while the session's own list is right (measured). The attach dialog reads that field, so it offers a setlist already attached | FAIL (blocking) |
| A05 | 3, 5 | The same for a Talos counter | apps/talos/site/src/lib/queries/today.queries.ts:21-30 | `Math.max(0, old[countKey] + difference)` is applied on the undo too, so an undo clamped at 0 is lost and the next one is not. `readyDraftCount: 0`, a draft goes `envoye` → `pret` → `envoye`, both answered 500. The count ends at 1 (measured through `useChangeDraftStatus`) | FAIL (blocking) |
| A06 | 5 | A Talos counter keeps the later change when an earlier one is refused | apps/talos/site/src/lib/queries/today.queries.ts:28-30 | `const difference = readCount() - countBefore; return () => shiftBy(-difference);` | PASS |
| A07 | 6 | The read after a refusal waits until no write of the same kind is pending | apps/pragma/site/src/lib/queries/cache-write.queries.ts:43-53 | `if (queryClient.isMutating({ mutationKey }) > 0) return; unsubscribe(); void queryClient.invalidateQueries({ queryKey });` Its callers (sketches, inspirations, registrations, draw) all declare that `mutationKey` | PASS |
| A08 | 4 | A refused change followed by an accepted change to the same value keeps it | packages/shared/query-cache/optimistic-write.core.ts:31 | Holds only while nothing else was stored. Pragma tasks: create "Book the van" in flight, then `amp` → `done`, → `todo`, → `done`. The create is accepted, the first `done` is refused, the last two are accepted. `amp` ends on `todo`, where the server holds `done` (measured). After the create settles, `undo(now)` compares values and cannot tell the later `done` from the refused one | FAIL (blocking) |
| A09 | 7 | A refused comment on a transition never read leaves the screen | packages/shared/query-cache/optimistic-write.queries.ts (undo of `writeOptimistically`) | `if (undone === undefined) void queryClient.resetQueries({ queryKey, exact: true });` | PASS |
| A10 | 8 | A single refused write goes back to what it was, messages unchanged | apps/talos/site/src/lib/queries/drafts.queries.ts:108-111 | `toasts.fail(failure, 'drafts.error'); for (const undo of context?.undos ?? []) undo();` No message key changes in the diff | PASS |
| A11 | 9 | `Fil` is one list, each day's band above its successes | apps/mois-des-darons/site/src/components/organisms/FeedBoard.tsx | One `<ul>`; per day, `<li className="sticky top-0 …"><h2>{formatWeekday(day)}</h2></li>` precedes `declared.map(…)` | PASS |
| A12 | 10 | The failure message leaves on typing and stays away until another failure | apps/mois-des-darons/site/src/components/organisms/VotePanel.tsx:37, 74 | `if (points === null) castVote.reset();` and `if (castVote.isError) castVote.reset();` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed-files>` | exit 0, no output | PASS |
| B02 | No assertion but `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on the changed code files | 12 hits: comment prose and one import alias in a test string | PASS |
| B03 | Standards checklist, every `reviewer` bullet | changed sources read against it | no finding on a bullet | PASS |
| B04 | Standard 02, *What counts as pure*: "It writes nothing outside its return value, which rules out mutating an argument" (not a `reviewer` bullet, no lint rule reads it) | read | `Object.assign(refused, { written: refused.before, … })` and `Object.assign(write, { before: …, written })` in `takeBackWrite`, packages/shared/query-cache/optimistic-write.core.ts:35-38; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## C. Tests pass

`<base>` is 2f5a415ba062511307f9ebaff76aff61b557395a.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose` (77 files, 633 tests, with `tasks`, `sketches`, `transitions`, `cache-write`, `voting.utils`) | 0 | PASS |
| C02 | @borso-app/talos | same command (18 files, 173 tests, with `drafts.queries`) | 0 | PASS |
| C03 | @borso-app/last-loop-lepin | same command (7 files, 119 tests, with `editions`, `punches`) | 0 | PASS |
| C04 | @borso-app/mois-des-darons | same command (4 files, 42 tests, with `FeedBoard`, `screens-fit`) | 0 | PASS |
| C05 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --coverage --reporter=verbose` (3 files, 29 tests) | 0 | PASS |
| C06 | root | `pnpm exec vitest run` on the three lint-rule tests and the hook test the diff touches (4 files, 66 tests) | 0 | PASS |
| C07 | e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C08 | mutation | `scripts/mutate-changed.sh <base>` on `packages/shared` (140 killed), `apps/pragma` (48), `scripts` (72), no survivor | 0 | PASS |
| C09 | typecheck | `run typecheck` in the four apps and `packages/shared` | 0 | PASS |
| C10 | `*.utils.ts` have a sibling test | `find apps packages infra scripts -name '*.utils.ts'` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. Two tasks, first refused | `takes back the refused task and keeps the one added after it` at apps/pragma/site/src/lib/queries/tasks.queries.test.tsx:34; `tasks: [{ id: 'van', title: 'Book the van' }]` at :55 | PASS |
| D02 | 2. Refused edit, later edit of the same row on another field | `takes back a refused edit and keeps a later edit of the same row` at packages/shared/query-cache/undo-own-change.core.test.ts:44; `{ ...amp, title: 'Sell the amp' }` at :45 | PASS |
| D03 | 2. Refused delete | `puts back the refused punch and keeps the one voided after it out` in apps/last-loop-lepin/site/src/lib/queries/punches.test.ts; `toEqual({ punches: [{ id: 'first' }] })` at :53 | PASS |
| D04 | 2. Refused new order | `takes back a refused order and keeps the row added after it` at undo-own-change.core.test.ts:54; `toEqual([amp, set, van])` at :55 | PASS |
| D05 | Goal. What was stored between the refused write and a later one stays | (none found) `keeps what else was stored since the refused write` at optimistic-write.queries.test.ts:74 stores after both writes, never between them. See A03 | FAIL (blocking) |
| D06 | 3. Two refusals of one field | `ends on the last status the server kept when both are refused` in tasks.queries.test.tsx; `status: kept` asserted at :81 | PASS |
| D07 | 3. Two refusals of a session link, of a clamped counter | (none found) See A04 and A05 | FAIL (blocking) |
| D08 | 4. Later accepted change to the same value | `keeps a later write of the same value` at optimistic-write.queries.test.ts:54; `toEqual({ lane: 'two', start: 4 })` at :61. It covers the untouched entry only; A08 is the other case | PASS |
| D09 | 5. Talos counter | `counts the refused draft again and not the one deleted after it` in apps/talos/site/src/lib/queries/drafts.queries.test.tsx; `toEqual({ readyDraftCount: 1 })` at :65 | PASS |
| D10 | 6. The read waits | `waits for the pending move, which stays on the screen, then runs once` at apps/pragma/site/src/lib/queries/sketches.queries.test.tsx:145; `expect(readSketchFromServer).not.toHaveBeenCalled()` then `toHaveBeenCalledOnce()` | PASS |
| D11 | 7. Transition never read | `takes a refused comment off the screen when the pair was never loaded` at transitions.queries.test.tsx:83; `toBeUndefined()` | PASS |
| D12 | 8. Single refusal, Pragma | `useDeleteBar removes the row and restores on 500` at bars.queries.test.tsx:125, among one or more per converted module that has a test file | PASS |
| D13 | 8. Single refusal and its message, Talos | `brings the commitment back and says the error when the deletion fails` at CommitmentBoard.test.tsx:139; `queryByText('Panne.')` and `getByText(HEADLINE)` | PASS |
| D14 | 8. Single refusal, Last Loop Lepin | `drops the predicted current edition when nothing was cached before the write` at editions.test.ts:36; `editionKeys.current()` back to `undefined` | PASS |
| D15 | 9. `Fil` is one list | `draws the successes of every day in one list, the only thing that may scroll` at FeedBoard.test.tsx:67; `getAllByRole('list')).toHaveLength(1)` at :72 | PASS |
| D16 | 9. It looks as it did, the band above its successes on a phone | routed to /visual-validation | routed to /visual-validation |
| D17 | 9. The `[screen-fits]` hook is silent | routed to /visual-validation | routed to /visual-validation |
| D18 | 10. The message leaves as soon as the member types | (none that fails) With `if (castVote.isError) castVote.reset();` deleted from VotePanel.tsx:74, `screens-fit.test.tsx` still passes 13 of 13 (measured). Its only assertions come after an empty number was submitted, which drops the message by the other line. Missing case: a failure shown, a digit typed, nothing submitted, the message gone | FAIL (blocking) |
| D19 | 10. It does not come back until another attempt fails | `says one thing about a vote, the refused number before the last failure` in apps/mois-des-darons/site/src/screens-fit.test.tsx; `queryByText(/Pas de réseau/u)).toBeNull()` after `'13'` is typed, then `findByText` after a new failure | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on a server | Does the diff write to a database? | `git diff --name-status` lists no `.service.ts`, `.repository.ts`, `.controller.ts`, `api/` or `domain/` file | PASS |
| E02 | `const lastWriteOf = new WeakMap<CachedQuery, OptimisticWrite>()` (packages/shared/query-cache/optimistic-write.queries.ts) | Per-process state | It lives in one browser tab, keyed by that tab's own query object, and holds no rule for the application | PASS |

## Blocking findings

- A03 — An undo drops whatever was stored between the refused write and a later one: an accepted row's server id, or a row just read. D05 is its missing test.
- A04 — Detach then attach a setlist, both refused, leaves it shown as detached in the setlists list.
- A05 — A Talos counter at 0 ends at 1 after two refusals. D07 is the missing test of A04 and A05.
- A08 — A later accepted change to the same value is lost when another answer landed meanwhile.
- D18 — No test fails when typing stops dropping the vote's failure message.

## Non-blocking findings

- B04 — `takeBackWrite` mutates its arguments in a `.core.ts` file, which standard 02 rules out.

## Notes

- A03 and A08 share one cause in `takeBackWrite`. Writes made through `writeKeepingStaleness` or `setQueryData`, such as the `onSuccess` of `useCreateTask`, never enter the chain it replays. Modules that settle through `writeOptimistically` (sketches, gear, inspirations, compositions, band links, improvements) do enter it.
- The five failing cases were run at the hook level. For A05, whether a member can reach both draft changes before the first answer was not checked on the screen.
- In Pragma, a live message defers its reload while a write is pending, so case 2 of A03 needs another read, such as one on focus or on mount. Case 1 needs none.
- Question: a composition rename writes the open sketch but carries `compositionKeys.all`, so a sketch reload waiting on `sketchKeys.all` does not wait for it. Is that a write "of the same kind" for behaviour 6?
- The spec does not name the worktree hook, the two brief templates, `PHONE_HEIGHT` in `scripts/phone.sh`, the Better Auth note or the new lint rule. They are rows of the sweep's `inventory.md`, which was not this report's contract. Their tests pass (C06), and `scripts/phone.sh` was read, not run.
- `bars.queries.test.tsx:145` and `:173` still say "put its snapshot back". The branch does not touch that file.

## Verdict: FAIL
