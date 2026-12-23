---
status: done
summary: Any member proposes a task, admins vote its points or refuse it for 24 hours with every other vote hidden, and the closed vote gives its value and names who voted what.
artifacts:
  - apps/mois-des-darons/api/src/tasks/
  - apps/mois-des-darons/api/src/database/migrations/0001_tasks.sql
  - apps/mois-des-darons/test/competition-utils.ts
  - apps/mois-des-darons/domain/INVARIANTS.md
  - apps/mois-des-darons/VOCABULARY.md
---

## For the next slices

- `TaskView` in `api/src/tasks/task-view.core.ts` has two shapes. An open vote has `ownVote`, a closed one has `votes`, each with `adminId`, `adminPseudo` and `vote`. `status.kind` tells them apart. Tools read this view, never a row.
- `listTasks(reading)` and `getTask(taskId, reading)` take `{ viewerId, now }`. Slice 6 reads `status.kind === 'adopted'` from `getTask` before a declaration.
- Slice 8 sends the push from `proposeTask` in `tasks.service.ts`, after `recordProductEvent`.
- `castVote` and `changeTaskLimit` do not check the admin right. The router does. A tool of slice 10 calls `assertIsAdmin` first.
- `buildTaskAdminRouter` guards `/api/tasks/:id/*` only, so a member route under a task id needs its own router mounted before it.
- `DatabaseExecutor` is exported by `database/client.ts` since this slice.
- `test/competition-utils.ts` gives `signUpAdmin`, `proposeTask`, `castVote`, `readTasks`, and `askProposal`, `askVote`, `askLimit` for a refusal. Its strict schemas refuse an answer that holds both shapes.
- `domain/INVARIANTS.md` states the 24 hours under Task, because the glossary check sends each term to one invariants file.

## Choices, for the pull request

- A vote locks the task row before it reads the other votes. Without it, a vote sent at the instant of the second refusal could reopen a task whose votes were already shown.
- The task list comes newest first. The site may order each view another way.
- A limit can be corrected at any time until the end, during the vote and after it.
- Two tasks may have the same title. The spec sets no rule.
- The request log names the member who sent a vote, as it does for every request, and never says how they voted.

## Checks

The 24 changed core tests and the 62 back-end tests the change touches pass on Postgres, and no mutant survives in the two new pure files. Lint, format, types and the commit checks pass. A simulated conflict on the first commit is retried. DSQL itself was not called.
