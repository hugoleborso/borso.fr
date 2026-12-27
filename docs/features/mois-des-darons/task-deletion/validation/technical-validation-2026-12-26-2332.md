# Technical validation — The author of a task deletes it while it is at the vote

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/mois-des-darons-delete-own-task
- Base: 4ce80aefed607684ed016370f6290a7b5d9bd8c3
- Run at: 2026-12-26T23:36:39Z
- Round: 2
- Reviewed: 905ac7f2d72936ed2eab85eb3f224e5907132b96
- Touched workspaces: @borso-app/mois-des-darons

This round reads only `a1751d81ebf72754c5a5febd7b82310c03ab4ff9..905ac7f2d72936ed2eab85eb3f224e5907132b96`, the fix of [round 1](./technical-validation-2026-12-26-2324.md). The other rows stand in that report. The commit dismisses no finding; it claims to fix E02, B03 and D16. 0 use cases newly routed to /visual-validation. Paths below are relative to `apps/mois-des-darons/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B6, sentence added by the fix | A declaration that comes second gets `task-not-found` | api/src/successes/successes.service.ts:82-83, api/src/tasks/tasks.service.ts:68-71 | `await lockExistingTask(executor, taskId);` opens the transaction, and `if (task === null) throw new CompetitionRefusalError('task-not-found');` | PASS |
| A02 | B6, sentence added by the fix | A deletion that comes second gets `vote-closed` | api/src/tasks/tasks.service.ts:81-83 | `const isDeclared = await hasSuccess(executor, taskId);` `if (isDeclared) throw new CompetitionRefusalError('vote-closed');` then `await deleteTaskRows(executor, taskId);` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | E02 (blocking): a success declared at the instant of the close survives the deletion of its task | `905ac7f2d` api/src/successes/successes.service.ts:83 and api/src/tasks/tasks.service.ts:81-82. Both requests lock the same task row. Both orders are tested, see D01 and D02 | PASS |
| R02 | A14 (blocking): "No success can point to the task" | Same fix as R01 | PASS |
| R03 | D21 (blocking): no test of that claim | `905ac7f2d` api/src/tasks/votes.controller.test.ts:347 and :359 | PASS |
| R04 | B03: the invariant names no test of an adopted task | `905ac7f2d` api/src/tasks/INVARIANTS.md:18-19, `An adopted task is never deleted either.`, held by `refuses the author once the task is adopted or discarded`. That test loops over an adopted and a discarded task and asserts `toBe('vote-closed')` (votes.controller.test.ts:309) | PASS |
| R05 | D16: no test of a task already deleted from another device | `905ac7f2d` site/src/routes/TasksPage.test.tsx:313. Red probe: without `onError` in `useDeleteTask` (site/src/lib/queries/tasks.queries.ts:106) this test fails | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 5 .ts/.tsx files of the fix>` | exit 0, nothing printed | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the 5 files | Only `as const`; `any` appears once, in a test title | PASS |
| B03 | Standards checklist, every `reviewer` bullet | The files the fix changed, read against the bullets and the `service-orchestration` blueprint | No finding. The new invariant is true of the code, and the test it names asserts it | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:core --changed a1751d81ebf72754c5a5febd7b82310c03ab4ff9 --coverage --reporter=verbose` | 0 (1 file, 19 tests: `TasksPage.test.tsx`; the coverage table is empty, 0/0) | PASS |
| C02 | @borso-app/mois-des-darons | `pnpm --filter @borso-app/mois-des-darons run test:e2e --changed a1751d81ebf72754c5a5febd7b82310c03ab4ff9 --reporter=verbose` | 0 (23 files, 219 tests; ran `votes.controller`, `successes.controller`, `tool-coverage`) | PASS |
| C03 | @borso-app/mois-des-darons | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B6: the declaration comes second, gets `task-not-found` and stores nothing | `declares nothing on a task its author has just deleted`, api/src/tasks/votes.controller.test.ts:347; line 355 `expect(await readRefusal(declaration)).toBe('task-not-found')`, line 356 `expect(await getDatabase().select().from(successTable)).toEqual([])`. Red probe: fails without `lockExistingTask` | PASS |
| D02 | B6: the deletion comes second and gets `vote-closed` | `never deletes a task a member has just declared`, api/src/tasks/votes.controller.test.ts:359; line 367 `expect(await readRefusal(deletion)).toBe('vote-closed')`, line 368 `expect(await vote.readTasks()).toHaveLength(1)`. Red probe: fails without the `isDeclared` refusal | PASS |
| D03 | B8: a task already deleted from another device closes its detail | `closes the detail of a task already deleted from another device`, site/src/routes/TasksPage.test.tsx:313; line 325 `expect(screen.queryByRole('dialog')).toBeNull()` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `deleteTask` against `declareSuccess` (api/src/tasks/tasks.service.ts:76-84, api/src/successes/successes.service.ts:82-96) | Check-then-write | Held by the task row, which both read with `.for('update')` (api/src/tasks/votes.repository.ts:37) before deciding. On Postgres the second waits, then reads the first's commit. On Aurora DSQL the AWS guide "Concurrency control in Aurora DSQL", read this session, says the selected rows are adjudicated "as if the transaction writes to them", and that a concurrent `SELECT ... FOR UPDATE` that commits first fails the other with `OC000`. `retryingConflictAbortsOf` (api/src/database/client.ts:95) then runs the loser again on fresh rows. The DSQL half is read, not run. Concurrent tests at votes.controller.test.ts:347 and :359 | PASS |
| E02 | `declareSuccess` → `touchMemberTask`, `insertSuccess` (api/src/successes/successes.service.ts:84-95) | Check-then-write: the limit per member | Unchanged by the new lock. Still held by the `member_task` row both declarations write; `writes one success and refuses the other` (api/src/successes/successes.controller.test.ts:150) passes | PASS |
| E03 | Per-process state | Module-level variables | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let ' api/src/tasks/*.ts api/src/successes/*.ts` prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- Nothing is UNVERIFIABLE.
- Declarations of one task by different members now meet on the task row, where each used to write only its own `member_task` row. On DSQL they therefore conflict and retry, five attempts at most. Is that acceptable for a popular task? No failure was observed or measured. The same AWS page describes `FOR KEY SHARE`, which still conflicts with a deletion.

## Verdict: PASS
