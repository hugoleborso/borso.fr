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
- When two members type over one field of one task they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one task both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
- A change of a task kept with no network names what its author saw. Refused, it
  tells its author the task and what they typed.
Held by: `test/two-members.test.ts` › refuses the later title of a task kept with no network, and tells its author what they typed
- A task change sent again names what the phone holds then, so it is refused in
  turn when a third member changed the same field since, and taken once the
  phone drew that change.
Held by: `test/two-members.test.ts` › refuses a task title sent again over what a third member wrote since, then takes it once the phone drew that
