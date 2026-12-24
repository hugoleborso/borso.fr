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
- Adding one todo twice at once stores it once and refuses the second.
Held by: `todos.controller.test.ts` › adds one todo when the same one is sent twice at once, and refuses the other
- Two todos of one list with the same day added never take the same text from
  the app, even when both are renamed to it at once. An agent has the
  same protection only when it asks for it.
Held by: `todos.controller.test.ts` › gives one text to one of two todos renamed to it at once
- Adding a todo while the same line is restored stores one todo.
Held by: `todos.controller.test.ts` › keeps one todo when it is added while the same line is restored
