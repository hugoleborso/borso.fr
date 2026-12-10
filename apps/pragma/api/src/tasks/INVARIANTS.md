# Invariants of pragma, in `api/src/tasks`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Task

- A task needs a title that is not blank.

Held by: `tasks.schema.test.ts` › trims the title and refuses whitespace alone

- A task is to do, in progress or done, and every task not done counts as
  open.

Held by: `tasks.schema.test.ts` › accepts the three statuses the board draws and nothing else

- A task names only a member, a song and a session that exist, even when one
  is deleted while the task is written.

Held by: `tasks.controller.test.ts` › never leaves a task assigned to a member deleted while the assignment was written

- Deleting the member or the session a task names keeps the task.

Held by: `tasks.controller.test.ts` › keeps a task when the member it was assigned to is deleted

- A task write that collides with another is tried again and stored once,
  and gives up writing nothing when every try collides.

Held by: `tasks.controller.test.ts` › gives up and writes nothing once every commit has lost a conflict

- Tasks come most urgent first. In progress, then waiting, then done, then
  the nearest due date, an undated task last, then the title.

Held by: `tasks.controller.test.ts` › orders the list by what is most urgent

- The task board gives every member a column, and adds one for unassigned
  tasks only when there are some.

Held by: `site/src/routes/band/band-tasks.core.test.ts` › adds the unassigned column only when something is unassigned
