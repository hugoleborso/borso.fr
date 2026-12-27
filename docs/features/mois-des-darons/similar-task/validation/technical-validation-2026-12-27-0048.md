# Technical validation — A proposal that looks like an existing task says so first

- Spec: [`../spec/spec.md`](../spec/spec.md) (S below) and [`../../vote-start/spec/spec.md`](../../vote-start/spec/spec.md) (V below)
- Plan: none (Tier 1)
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 8fc961d2db28b844a2498f76ed33eb8ed04812d6
- Run at: 2026-12-27T00:43:49Z
- Round: 1
- Reviewed: 7e4ff1096d9a7dd1ce57cf7b2a4e6472eba24df9
- Touched workspaces: @borso-app/mois-des-darons

This is round 1 on the revision made since [the last report](./technical-validation-2026-12-27-0022.md), which passed. The revision is `8fc961d2db28b844a2498f76ed33eb8ed04812d6..7e4ff1096d9a7dd1ce57cf7b2a4e6472eba24df9`: two documentation commits and a merge of `main`. The merge resolved conflicts in `tasks-tools.controller.ts`, `vote-gate.core.test.ts` and `votes.controller.test.ts`, and brought in the deletion of a task by its author ([its spec](../../task-deletion/spec/spec.md), T below). The deletion was reviewed in its own reports. This one checks the three resolutions and how the deletion meets the behaviours of S and V. The other rows stand in the four earlier reports.

0 use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/mois-des-darons/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | S3 | A tap on a similar task closes the proposal and opens that task | site/src/components/organisms/ProposeTaskForm.tsx:64, :72; site/src/routes/TasksPage.tsx:76, :140-141 | `setDoubt({ proposal, similarTasks });` freezes the tasks, while the page opens from the live list, `knownTasks.find((task) => task.id === place.taskId)`. Failing case, reproduced in jsdom: the question shows « Changer les draps », its author deletes it, and the list is read again when the member returns to the window. The question still shows the row. A tap on it runs `stopProposing()` then `openTask('voting')`. No dialog is open, the typed title and detail are lost, and the address reads `?ecran=taches&tache=voting`. Nothing could be deleted before this merge | FAIL (blocking) |
| A02 | S8 | `propose_task` says to read the tasks first and to ask the member | api/src/tasks/tasks-tools.controller.ts:34 | ``Read `list_tasks` first: if one means the same, ask the member before proposing.`` kept by the merge | PASS |
| A03 | V9 | `propose_task` states the new closing rule | api/src/tasks/tasks-tools.controller.ts:34 | `the vote closes 24 hours after the first points, or on 1 January 2027 when they came before it` kept by the merge | PASS |
| A04 | T9 | `propose_task` no longer says that a task cannot be deleted | api/src/tasks/tasks-tools.controller.ts:34 | `It cannot be edited, only deleted before the vote closes.` | PASS |
| A05 | V2, T1 | The deletion follows the closing rule of 1 January | api/src/tasks/vote-gate.core.ts:29 | `assertVoteIsOpen(task, votes, now);`, the gate a vote uses, which reads `decideTaskStatus`. No second copy of the rule | PASS |
| A06 | S5 | Nothing is kept to be sent later, a deletion included | site/src/lib/query-client.setup.ts:8 | `mutations: { retry: 0, networkMode: 'always' }`. `useDeleteTask` sets no `networkMode` of its own | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` over the three files the merge resolved | exit 0, nothing printed. `run typecheck` also exits 0 | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE 'any\|as'` over the same files | only `as const`; `any` and `as` otherwise only in test titles | PASS |
| B03 | Standards checklist | `tasks-tools.controller.ts`, `VOCABULARY.md` and the three `INVARIANTS.md` read against the bullets | no finding. The definitions of *Similar task* and *Deletion of a task* both hold after the merge | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 8fc961d2db28b844a2498f76ed33eb8ed04812d6 --coverage --reporter=verbose` | 0. 53 files, 512 tests, coverage 100 %. Includes `TasksPage.test.tsx` and `vote-gate.core.test.ts` | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed 8fc961d2db28b844a2498f76ed33eb8ed04812d6 --reporter=verbose` | 0. 28 files, 235 tests. Includes `votes.controller.test.ts`, `mcp.controller.test.ts` and `competition-month.test.ts` | PASS |
| C03 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

`pnpm-lock.yaml` did not change in this range, so the whole core suite was not run again.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | S3: a tap opens a task that still exists | `opens the task a proposal looks like`, site/src/routes/TasksPage.test.tsx:413; `expect(screen.getByRole('dialog', { name: 'Trier ses papiers' })).toBeTruthy()`. The deleted task has no test, which is A01 | PASS |
| D02 | V2: first points in 2026 keep the vote open until 1 January | `takes votes until 1 January on a task that got its first points in 2026`, api/src/tasks/votes.controller.test.ts:156; `closesAt: expect.stringMatching(/^2026-12-31T23:00:00/u)` | PASS |
| D03 | V2: later ones close 24 hours after | `keeps a task without points open for days, then closes it 24 hours after the first ones`, votes.controller.test.ts:144; `closesAt: expect.stringMatching(/^2027-01-12T09:00/u)` | PASS |
| D04 | V2, T1: the author deletes until the last instant of the vote, and not after | `lets the author delete until the last instant of the vote, votes cast or not`, api/src/tasks/vote-gate.core.test.ts:55, `.not.toThrow()`; `refuses the author once the vote is closed` :61, `toThrow(new CompetitionRefusalError('vote-closed'))`. The merged dates are in January 2027, so the 24 hours are what they test | PASS |
| D05 | S5: a write made offline fails at once | `fails a write at once while the phone is offline, and never sends it later`, site/src/lib/query-client.setup.test.ts:11; `expect(write.state.isPaused).toBe(false)` :17 | PASS |
| D06 | S8, V9, T9: the description of `propose_task` | **structural:** a static string, api/src/tasks/tasks-tools.controller.ts:34 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `castVote` (api/src/tasks/votes.service.ts:27-39) | A vote against a deletion | Both take the task row first, `const task = await lockTask(executor, taskId);` at votes.service.ts:28 and tasks.service.ts:77, which is `.for('update')`. Concurrent test `stores no vote on a task its author has just deleted`, votes.controller.test.ts:335, asserts the 404 and no vote row | PASS |
| E02 | `deleteTask` (api/src/tasks/tasks.service.ts:83) | Check-then-write on the status of the vote | The status is decided under the same row lock. Concurrent tests `never deletes a task the second refusal has just discarded`, votes.controller.test.ts:348, and `never deletes a task a member has just declared`, :375, assert `vote-closed` and one task left | PASS |
| E03 | `proposeTask` (api/src/tasks/tasks.service.ts:43) | Two similar proposals at once | Unchanged. S *Limits* accepts two tasks alike, so no rule is at stake | PASS |
| E04 | Per-process state | Module-level `let`, `Map` or `Set` | The three resolved files hold none | PASS |

## Blocking findings

- A01 — a similar task deleted while the question is open stays in it, and a tap on it opens nothing and loses the typed proposal

## Non-blocking findings

- none

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- A01 was reproduced with a temporary copy of `TasksPage.test.tsx`, deleted since. The steps: list `[VOTING, ADOPTED]`, propose « Changer des draps », answer the next `GET /api/tasks` with `[ADOPTED]`, dispatch `visibilitychange`, wait for the second read, tap the row.
- The same frozen copy also keeps the points and the time left of a row as they were when the question opened. Should the rows read the live list, which would settle both?

## Verdict: FAIL
