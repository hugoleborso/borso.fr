# Invariants of pragma, in `api/src/tasks`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Task

- A task never stays assigned to a member deleted while the assignment is
  written.
Held by: `tasks.controller.test.ts` › never leaves a task assigned to a member deleted while the assignment was written
- A task never stays linked to a song deleted while the link is written.
Held by: `tasks.controller.test.ts` › never leaves a task linked to a song deleted while the link was written
- A task never stays linked to a session deleted while the link is written.
Held by: `tasks.controller.test.ts` › never leaves a task linked to a session deleted while the link was written
- Deleting the member a task is assigned to keeps the task.
Held by: `tasks.controller.test.ts` › keeps a task when the member it was assigned to is deleted
- Deleting the song a task names keeps the task, which stops naming it.
Held by: `tasks.controller.test.ts` › keeps a task and drops its song when the song is deleted
- Deleting the session a task names keeps the task.
Held by: `tasks.controller.test.ts` › keeps a task and drops its session when the session is deleted
