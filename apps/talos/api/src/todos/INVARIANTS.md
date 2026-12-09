# Invariants of talos, in `api/src/todos`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Todo

- Deleting one answers the removed `line` and its `position` among the task lines, which is what a restoration (`reinstateTodo`) needs to put it back.
- Its id is `sha1(text + "|" + addedOn)` cut to 10 hexadecimal characters (`domain/todo-id.core.ts`), so it survives a reordering of the file.
- Restoring a line the memory never held gives the todo that line's id when no todo holds it yet, so two restorations of the same line sent at once write one row. When an edited todo already holds the id, the restoration gets a new id and leaves that todo as is.
Held by: `api/src/todos/todos.controller.test.ts` › keeps one todo when the same line the memory never held is restored twice at once
Held by: `api/src/todos/todos.controller.test.ts` › restores a line as a new todo when an edited todo already holds its id, leaving that one as is
- Attributes the code does not know are kept on rewrite (`domain/line-attributes.core.ts`).
- Two files hold todos, each a `TodoList` named by `TodoListName` (`domain/todo-list.core.ts`): `main` for `todo.md`, `work` for `todo-taff.md`, the day-to-day work of the owner's assignments. Only `main` reaches the today screen (`isTodoListShownOnToday`).
- The Todo screen shows one merged list of `main` and `work`. A work todo wears « taff », and every row acts on its own list. The quick add always writes to `main`.
Held by: `site/src/components/organisms/todo-list.core.test.ts` › lists the personal todos then the work ones, each marked with its list
Held by: `site/src/App.todo.test.tsx` › keeps the tabs, opens by moment, and merges both lists without the old switches
Held by: `site/src/App.todo.test.tsx` › checks a work row on the work list, and adds to the personal list whatever the view
- A done todo shows on the Todo screen only on the day it was done (`doneOn` equal to today), struck through in its group, and does not count in the group.
Held by: `site/src/components/organisms/todo-moments.core.test.ts` › keeps a todo done today struck in its group without counting it, and hides older ones
- A todo is **topic**-tagged when its `extra` holds `sujet` with a non-empty value. It is « prêt » (it carries `ready`) only when its `extra` holds `pret_lien` with an absolute `http:` or `https:` address; `pret_recap` alone makes nothing ready, and a `javascript:` or relative link gives no `ready`. When a key appears twice, the last pair wins. Other `extra` keys are kept on rewrite and never reach the payload.
Held by: `api/src/todos/todos.core.test.ts` › carries the ready step of a web address with its trimmed recap
Held by: `api/src/todos/todos.core.test.ts` › gives no ready step for a recap alone
Held by: `api/src/todos/todos.core.test.ts` › reads the last pair when a key appears twice, and keeps other keys off the payload
