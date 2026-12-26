# The author of a task deletes it while it is at the vote

## Goal

A member of Mois des darons who proposed a task with a wrong title takes it back alone. The operator asked for it: « pouvoir supprimer une tâche qu'on a proposée. Quand elle est encore juste proposée, et que c'est nous qui l'avons créée ». Today such a task leaves the vote only when two admins refuse it, and it then stays under `Écartées`.

This replaces the words « editing or deleting a task » in the *Out of scope* of [the competition spec](../../competition/spec/spec.md), for deleting only.

## Behaviours

1. The author of a task whose status is `voting` deletes it. It leaves the list of every member, and its votes are deleted with it.
2. Votes already cast do not prevent it, points or refusal. An answer that depended on them would tell the author that an admin voted, and a vote stays hidden while it is open (`api/src/tasks/INVARIANTS.md`). Only the end of the vote prevents it.
3. An adopted or discarded task is never deleted. The author gets `vote-closed`.
4. Nobody else deletes it, an admin included. They get `task-not-owned`, « Cette tâche a été proposée par quelqu'un d'autre. », whatever the status of the task.
5. After the end of the month nothing is deleted, as for every other write. The answer is `competition-over`.
6. A vote and a deletion sent at the same instant run one after the other. A vote that comes second gets `task-not-found` and stores nothing. A deletion that comes after the second refusal gets `vote-closed`. A deletion and a declaration, at the instant the vote closes, do the same: the second one gets `task-not-found` when it is the declaration, and `vote-closed` when it is the deletion.
7. On the screen, the detail of a task shows a `Supprimer cette tâche` icon button to its author, while the vote is open and the month is not over. For an admin it steps aside while the limit choice is open, so the sheet still fits at 375 by 540 and at 375 by 553 with every error it can show. It opens the question « Supprimer cette tâche ? » with one button, `Supprimer`. Once deleted, the detail closes and the list no longer holds the task. Closing the question deletes nothing.
8. When the deletion is refused, the question stays open and says why. The vote may end while the question is open: the button stays live, and pressing it says « Le vote est clos. ». A task already deleted from another device is the exception: its detail closes as after a deletion, and the address no longer names it. The same holds when the list read again no longer has the opened task, before any press.
9. An assistant deletes a task with `delete_task`, by its identifier or its exact title, under the same rules. Its description asks for the confirmation of the member first. The description of `propose_task` no longer says that a task cannot be deleted.

## Data

- `DELETE /api/tasks/:id` answers 204 with no body. No table or column changes.
- The deletion takes the lock on the task row that a vote takes, then deletes the rows of `task_vote` and the row of `task`.
- No success can point to the task, because only an adopted task is declared.
- One request event holds the task and the number of votes deleted with it. One product event, `task_deleted`, holds neither the title nor the author.

## Out of scope

- Editing the title, the detail or the limit of a proposed task by its author.
- Telling the admins that a task they were alerted about is gone. An alert opened afterwards shows the list.
