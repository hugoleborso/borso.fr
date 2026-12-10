# Invariants of talos, in `api/src/todos`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Todo

- Restoring one line twice at once writes one todo.
Held by: `todos.controller.test.ts` › keeps one todo when the same line the memory never held is restored twice at once
- A todo pair never holds a separator or a line break, whichever operation
  writes it, since a todo is written back as one line.
Held by: `api/src/agent/agent.controller.test.ts` › refuses a todo.add extra pair holding a separator and stores no todo
