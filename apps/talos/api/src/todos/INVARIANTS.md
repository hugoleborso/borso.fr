# Invariants of talos, in `api/src/todos`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Todo

- Deleting a todo answers its line and its place in the list, so the owner
  can put it back where it was.

Held by: `api/src/todos/todos.controller.test.ts` › removes a todo with its line and position, then puts it back where it was

- A todo's id comes from its text and the day it was added, so it survives a
  reordering of the file.

Held by: `domain/todo-id.core.test.ts` › keeps the first ten hexadecimal characters of sha1(text|added)

- Restoring one line twice at once writes one todo. A restored line whose id
  an edited todo already holds becomes a new todo and leaves that one as is.

Held by: `api/src/todos/todos.controller.test.ts` › keeps one todo when the same line the memory never held is restored twice at once
Held by: `api/src/todos/todos.controller.test.ts` › restores a line as a new todo when an edited todo already holds its id, leaving that one as is

- Attributes Talos does not know are kept when a todo is written back.

Held by: `api/src/todos/todos.core.test.ts` › writes the line of todo.md back, unknown attributes last

- Only the personal list reaches the today screen. The work list stays on the
  Todo screen.

Held by: `domain/todo-list.core.test.ts` › show only the main list on the today screen

- The Todo screen merges the personal and the work lists, marks each work
  todo, and acts on each row's own list. A quick add always goes to the
  personal list.

Held by: `site/src/components/organisms/todo-list.core.test.ts` › lists the personal todos then the work ones, each marked with its list
Held by: `site/src/App.todo.test.tsx` › keeps the tabs, opens by moment, and merges both lists without the old switches
Held by: `site/src/App.todo.test.tsx` › checks a work row on the work list, and adds to the personal list whatever the view

- A done todo shows on the Todo screen only on the day it was done, struck
  through in its group, and does not count in the group.

Held by: `site/src/components/organisms/todo-moments.core.test.ts` › keeps a todo done today struck in its group without counting it, and hides older ones

- A todo is ready only when it carries a web link. A recap alone makes nothing
  ready.

Held by: `api/src/todos/todos.core.test.ts` › carries the ready step of a web address with its trimmed recap
Held by: `api/src/todos/todos.core.test.ts` › gives no ready step for a recap alone

- When a todo repeats a key, the last value wins. Keys Talos does not read
  never reach what the site receives.

Held by: `api/src/todos/todos.core.test.ts` › reads the last pair when a key appears twice, and keeps other keys off the payload
