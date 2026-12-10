# Invariants of talos, in `api/src/recurring-tasks`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Recurring task

- Talos only reads the recurring tasks and never writes them.

Held by: `recurring-tasks.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
