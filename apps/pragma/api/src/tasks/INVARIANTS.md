# Invariants of pragma, in `api/src/tasks`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Task

- A task needs a title that is not blank.

Held by: `tasks.schema.test.ts` › trims the title and refuses whitespace alone

- A task is to do, in progress or done.

Held by: `tasks.schema.test.ts` › accepts the three statuses the board draws and nothing else

- Every task not done counts as open.

Held by: `domain/task-status.core.test.ts` › treats everything but done as open

- A task names only a member and a song that exist.

Held by: `tasks.controller.test.ts` › refuses a task pointed at a member or a song that does not exist

- A task never stays assigned to a member deleted while the assignment is
  written.

Held by: `tasks.controller.test.ts` › never leaves a task assigned to a member deleted while the assignment was written

- A task never stays linked to a session deleted while the link is written.

Held by: `tasks.controller.test.ts` › never leaves a task linked to a session deleted while the link was written

- Deleting the member a task is assigned to keeps the task.

Held by: `tasks.controller.test.ts` › keeps a task when the member it was assigned to is deleted

- Deleting the session a task names keeps the task.

Held by: `tasks.controller.test.ts` › keeps a task and drops its session when the session is deleted

- A task write that collides with another is tried again and stored once.

Held by: `tasks.controller.test.ts` › writes the task once when its first two commits lose a conflict on the claimed member

- A task write gives up, writing nothing, when every try collides.

Held by: `tasks.controller.test.ts` › gives up and writes nothing once every commit has lost a conflict

- Tasks come most urgent first. In progress, then waiting, then done, then
  the nearest due date, an undated task last, then the title.

Held by: `tasks.controller.test.ts` › orders the list by what is most urgent

- The task board gives every member a column, even one with no task.

Held by: `site/src/routes/band/band-tasks.core.test.ts` › gives every member a column, empty ones included

- The task board adds a column for unassigned tasks only when there are some.

Held by: `site/src/routes/band/band-tasks.core.test.ts` › adds the unassigned column only when something is unassigned
