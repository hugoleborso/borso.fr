# Technical validation — The author of a task deletes it while it is at the vote

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/mois-des-darons-delete-own-task
- Base: 4ce80aefed607684ed016370f6290a7b5d9bd8c3
- Run at: 2026-12-26T23:29:26Z
- Round: 1
- Reviewed: a1751d81ebf72754c5a5febd7b82310c03ab4ff9
- Touched workspaces: @borso-app/mois-des-darons

The spec is in the short form, so rows come from *Behaviours* and *Data*. 1 use case is routed to /visual-validation (the sheet fits at 375 by 540 with every error it can show); it is out of scope for this report. *Out of scope* bullets are skipped. Paths below are relative to `apps/mois-des-darons/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1 | The author deletes a `voting` task, with its votes | api/src/tasks/votes.repository.ts:68-71 | `await executor.delete(taskVoteTable).where(eq(taskVoteTable.taskId, taskId));` then `await executor.delete(taskTable).where(eq(taskTable.id, taskId));` | PASS |
| A02 | B2 | Votes cast never prevent it, only the end of the vote | api/src/tasks/vote-gate.core.ts:26-29 | `if (task !== null && task.proposedBy !== viewerId) {…}` then `assertVoteIsOpen(task, votes, now);`, which refuses only when the status is not `voting` | PASS |
| A03 | B3 | Adopted or discarded gives `vote-closed` | api/src/tasks/vote-gate.core.ts:16-17 | `if (decideTaskStatus(…).kind !== 'voting') { throw new CompetitionRefusalError('vote-closed');` (the instant of the close is E02) | PASS |
| A04 | B4 | Anybody else gets `task-not-owned`, whatever the status | api/src/tasks/vote-gate.core.ts:26-27, site/src/i18n/fr/common.json | Ownership is tested before the status. `"task-not-owned": "Cette tâche a été proposée par quelqu'un d'autre."` | PASS |
| A05 | B5 | After the month, `competition-over` | api/src/tasks/tasks.service.ts:68 | `assertCompetitionIsOpen(reading.now);` before the transaction | PASS |
| A06 | B6 | A vote and a deletion run one after the other | api/src/tasks/tasks.service.ts:69-75, api/src/tasks/votes.service.ts:27-31 | Both open `runVoteTransaction` with `await lockTask(executor, taskId)`, which is `.for('update')` | PASS |
| A07 | B7 | Icon button for the author, vote open and month not over | site/src/components/organisms/task-detail.core.ts:35-37 | `return task.proposedBy.memberId === memberId && phase !== 'over' && isVoteOpen(task, now);` | PASS |
| A08 | B7 | It steps aside while the limit choice is open | site/src/components/organisms/TaskDetailSheet.tsx:124 | `canDelete={isDeletable && !isChangingLimit}` | PASS |
| A09 | B7 | Question with one button, then the detail closes and the list drops the task | site/src/components/organisms/DeleteTaskButton.tsx:38-46, site/src/lib/queries/tasks.queries.ts:102-105 | `question={t('tasks.delete-question')}`, `action={t('tasks.remove')}`, `deletion.mutate(undefined, { onSuccess: onDeleted });`, `removeTask(known, taskId)` | PASS |
| A10 | B8 | A refusal keeps the question open and says why; a task already gone closes the detail | site/src/components/organisms/DeleteTaskButton.tsx:42, site/src/lib/queries/tasks.queries.ts:106 | `failure={deletion.error}`; `onError` invalidates the list, and `openedTask === undefined ? null` (site/src/routes/TasksPage.tsx:83) removes the sheet | PASS |
| A11 | B9 | `delete_task` by identifier or exact title, same rules, asks for confirmation | api/src/tasks/tasks-tools.controller.ts:39-47, api/src/tasks/task-tool.service.ts:35-39 | `It is gone for good with its votes, so confirm with the user first.`; `await deleteTask(taskId, reading);` | PASS |
| A12 | B9 | `propose_task` no longer says a task cannot be deleted | api/src/tasks/tasks-tools.controller.ts:34 | `It cannot be edited, only deleted before the vote closes.` | PASS |
| A13 | Data | `DELETE /api/tasks/:id` answers 204 with no body, no table change | api/src/tasks/tasks.controller.ts:38-48 | `return context.body(null, NO_CONTENT);`; the diff holds no migration | PASS |
| A14 | Data | "No success can point to the task, because only an adopted task is declared." | api/src/tasks/tasks.service.ts:69-75, api/src/successes/successes.service.ts:71-94 | False at the instant of the close. The failing case is E02, counted there once | FAIL (blocking), see E02 |
| A15 | Data | One request event with the task and the vote count; `task_deleted` without title or author | api/src/tasks/tasks.service.ts:67, 72, 76 | `addWideEventFields({ 'vote.count_before': votes.length });`, `recordProductEvent({ event: 'task_deleted' });` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts/.tsx files>` | exit 0, nothing printed | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the changed files | Only `as const`; `any` appears in strings and in `expect.any(String)` | PASS |
| B03 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" (01-naming) | read in full | api/src/tasks/INVARIANTS.md:9-17. "only while its vote is open" and "A task that has left the vote is never deleted" name tests that cover a stranger and a discarded task. No named test covers an **adopted** task. `refuses the author once the task is adopted or discarded` (api/src/tasks/votes.controller.test.ts:283) does and is named nowhere. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist, every other `reviewer` bullet | Each changed source file, `VOCABULARY.md` and `INVARIANTS.md` read in full, beside the blueprints they name | No other finding. The two-table delete sits in one transaction and spells out the cascade; the cache is reconciled from the answer | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed 4ce80aefed607684ed016370f6290a7b5d9bd8c3 --coverage --reporter=verbose` | 0 (48 files, 451 tests, 100 % coverage; ran `vote-gate.core`, `tasks.schema`, `task-detail.core`, `task-cache.core`, `TasksPage`, `screens-fit`) | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed 4ce80aefed607684ed016370f6290a7b5d9bd8c3 --reporter=verbose` | 0 (28 files, 232 tests; ran `votes.controller`, `mcp.controller`, `tool-coverage`, `tool-budget`, `wide-event-fields`, `route-gates`) | PASS |
| C03 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: leaves the list of every member | `takes the task of its author away from everyone with its votes, and leaves the others`, api/src/tasks/votes.controller.test.ts:256; line 263 `expect((await readTasks(first.browser)).map(({ id }) => id)).toEqual([other.id])` | PASS |
| D02 | B1: its votes are deleted | same test, line 265 `expect(votes).toEqual([{ taskId: other.id }])` | PASS |
| D03 | B2: points and a refusal already cast do not prevent it | same test, votes cast at 259-260, line 262 `expect((await askTaskDeletion(author.browser, task.id)).status).toBe(204)` | PASS |
| D04 | B3: adopted, then discarded, gives `vote-closed` | `refuses the author once the task is adopted or discarded`, api/src/tasks/votes.controller.test.ts:283; line 293 `expect(await readRefusal(response)).toBe('vote-closed')` | PASS |
| D05 | B4: a member and an admin get `task-not-owned` | `refuses a member and an admin who did not propose it, and changes nothing`, api/src/tasks/votes.controller.test.ts:271; line 278 `toBe('task-not-owned')` | PASS |
| D06 | B4: whatever the status | `refuses anybody else at %s`, api/src/tasks/vote-gate.core.test.ts:67, at the last instant and at the close; `toThrow(new CompetitionRefusalError('task-not-owned'))` | PASS |
| D07 | B5: `competition-over` after the month | `refuses each write after the end, even to the first admin`, test/route-gates.test.ts:147; line 152 `toEqual(expectOnEach(routes, '409 competition-over'))`. On a task the caller owns: api/src/mcp/mcp.controller.test.ts:351, line 358 | PASS |
| D08 | B6: a vote that comes second gets `task-not-found` and stores nothing | `stores no vote on a task its author has just deleted`, api/src/tasks/votes.controller.test.ts:303; lines 312-313 `toBe('task-not-found')`, `expect(await getDatabase().select().from(taskVoteTable)).toEqual([])` | PASS |
| D09 | B6: a deletion after the second refusal gets `vote-closed` | `never deletes a task the second refusal has just discarded`, api/src/tasks/votes.controller.test.ts:316; line 325 `expect(await readRefusal(deletion)).toBe('vote-closed')` | PASS |
| D10 | B7: shown to the author only, vote open, month not over | `canDeleteTask`, site/src/components/organisms/task-detail.core.test.ts:128; lines 132-133 `toBe(true)`, line 148 `expect(canDeleteTask(task, reader)).toBe(false)` for six cases | PASS |
| D11 | B7: steps aside while the limit choice is open | `leaves the room of the deletion to the limit while it is chosen`, site/src/screens-fit.test.tsx:158; line 171 `expect(screen.queryByRole('button', { name: 'Supprimer cette tâche' })).toBeNull()` | PASS |
| D12 | B7: closing the question deletes nothing | `deletes the own task of a member after a question, then closes its detail`, site/src/routes/TasksPage.test.tsx:272; line 283 `expect(listRequests()).not.toContain('DELETE /api/tasks/voting')` | PASS |
| D13 | B7: once deleted, the detail closes and the list drops the task | same test, line 288 `expect(screen.queryByRole('dialog')).toBeNull()`, line 291 `expect(screen.queryByText('Changer les draps')).toBeNull()` | PASS |
| D14 | B7: the sheet fits at 375 by 540 with every error | routed to /visual-validation | routed to /visual-validation |
| D15 | B8: a refusal keeps the question open and says why | `keeps the question open and says why a deletion is refused`, site/src/routes/TasksPage.test.tsx:296; line 307 `toBe('Le vote est clos.')` | PASS |
| D16 | B8: a task already deleted from another device closes its detail | (none found). The only refused deletion tested on the screen is `vote-closed`, with a list that still holds the task. Input for the test: `DELETE` answers 404 `task-not-found` and the next `GET /api/tasks` answers an empty list. If `onError` stopped invalidating the list, the detail would stay open and no test would fail. A temporary probe of this input showed no dialog left, so the code is right today | FAIL (non-blocking) |
| D17 | B9: `delete_task` by title, same rules | `deletes the own task of the member by its title, and refuses one of somebody else`, api/src/mcp/mcp.controller.test.ts:135; line 141 `refusal('task-not-owned')`, line 143 `toEqual({ deletedId: id })` | PASS |
| D18 | B9: by identifier | `refuses a title two tasks share, and still takes the identifier of one`, api/src/tasks/task-tool.core.test.ts:80, `expect(pickTaskId(tasks, 'task-3')).toBe('task-3')`; `deleteTaskForTool` resolves its reference with this function alone (api/src/tasks/task-tool.service.ts:36) | PASS |
| D19 | B9: the two descriptions | **structural:** constant strings at api/src/tasks/tasks-tools.controller.ts:34 and 43 | PASS |
| D20 | Data: 204 | api/src/tasks/votes.controller.test.ts:262 `toBe(204)`. No body is **structural:** `context.body(null, NO_CONTENT)`, api/src/tasks/tasks.controller.ts:47 | PASS |
| D21 | Data: no success can point to the task | (none found). Its failing case is E02 | FAIL (blocking), see E02 |
| D22 | Data: the request event holds the task and the vote count | `counts the votes deleted with it, and says neither how they voted nor the title`, api/src/wide-event-fields.test.ts:136; lines 141-145 `'vote.count_before': 1` | PASS |
| D23 | Data: `task_deleted` holds neither title nor author | **structural:** `recordProductEvent({ event: 'task_deleted' })`, api/src/tasks/tasks.service.ts:76 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `deleteTask` → `deleteTaskRows` against `castVote` (api/src/tasks/tasks.service.ts:69-75) | Check-then-write | Held by the row lock both take first, `lockTask(…).for('update')`. On Aurora DSQL, where the lock does not wait, both transactions write the `task` row (`saveFirstPointsAt` always updates it), so the later commit conflicts and `retryingConflictAbortsOf` (api/src/database/client.ts:95) runs it again on fresh rows. That DSQL half is inferred from the code. Concurrent tests at api/src/tasks/votes.controller.test.ts:303 and :316 | PASS |
| E02 | `deleteTask` against `declareSuccess` (api/src/tasks/tasks.service.ts:69-75, api/src/successes/successes.service.ts:71-94) | Check-then-write | **Reproduced on the local Postgres.** In January a task voted 37 closes at 10:00:00.000. Its author sends `DELETE` at 09:59:59.990; another member sends `POST /api/successes` at 10:00:00.100, while the deletion has not committed. The declaration answers **201 with 37 points**, the deletion answers **204**, and the database keeps **1 row in `success` and 0 in `task`**. `GET /api/successes` then lists nothing, so the member loses a success they were told they had. The spec says "No success can point to the task" and "An adopted or discarded task is never deleted". Cause: the deletion judges the vote with the `now` of its arrival, and `declareSuccess` reads the task without taking its lock and never writes its row, so neither request sees the other. The probe held the row lock about 300 ms to make them overlap. In production the window is the time between the arrival and the commit of the deletion, so it is rare. No test covers it | FAIL (blocking) |
| E03 | `deleteTask` sent twice | Check-then-write | Same row lock. The second finds no row and gets `task-not-found`, api/src/tasks/votes.controller.test.ts:266-268 (one after the other) | PASS |
| E04 | `changeTaskLimit` against `deleteTask` | Check-then-write | One `UPDATE … WHERE id … RETURNING` decides (api/src/tasks/tasks.repository.ts:42-47); on a deleted row it returns nothing, hence `task-not-found` | PASS |
| E05 | Per-process state | Module-level variables | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let ' api/src/tasks/*.ts` prints nothing | PASS |

## Blocking findings

- E02 (also A14 and D21) — a success declared at the instant the vote closes survives the deletion of its task, against the spec's "No success can point to the task", and the member loses the points the API confirmed.

## Non-blocking findings

- B03 — `INVARIANTS.md` names no test that holds the rule for an adopted task, though one exists.
- D16 — no test covers a task already deleted from another device; the behaviour itself is right today.

## Notes

- Nothing is UNVERIFIABLE.
- After a `task-not-found` deletion the detail closes but the address keeps `&tache=<id>`, seen in the D16 probe. The spec does not speak of the address. Is it meant to stay?
- *Out of scope* of the competition spec still reads "editing or deleting a task" (docs/features/mois-des-darons/competition/spec/spec.md:156). The new spec says it replaces those words. Should the older one point to it?

## Verdict: FAIL
