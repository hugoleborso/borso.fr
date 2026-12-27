# A vote closes on 1 January, then 24 hours after its first points

## Goal

The admins of Mois des darons get a full day to vote from the moment one of them starts, whatever the day a task was proposed. The operator proposed 15 tasks on 2026-12-24 and shows the app that evening. Under the old rule their votes close on 2026-12-25 around 10:30, with nobody there on Christmas morning. He asked for the vote to close « 24 heures après que la première personne ait mis des points ».

On 2026-12-26 he asked that everyone can vote until 1 January, with no time limit in 2026, and that the 24 hours apply to the tasks that come after. The tasks are then all ready when the month starts.

This replaces the closing rule of [the competition spec](../../competition/spec/spec.md).

## Behaviours

1. A task without points stays at the vote, however long ago it was proposed. It has no closing time.
2. A vote whose first points came in 2026 closes at midnight on 1 January 2027, Paris time, even when they came on the last evening. A vote whose first points come later closes 24 hours after them, whenever the task was proposed. When a vote closes the task is adopted at the mean of its points.
3. The closing time never moves afterwards. An admin who changes their points, and another who votes later, leave the closing time as it was.
4. An admin who gave the first points and then refuses leaves the closing time as it was. If no points are left at that time, the task goes to `Écartées` with `Sans points`.
5. A lone refusal starts nothing. The vote stays open without a closing time.
6. Two refusals still discard the task at once, started or not.
7. Votes stay hidden while the vote is open. The closing time tells every member that points were given, and neither by whom nor how many.
8. Under `Au vote`, a task whose vote has started shows the time left, in days from 48 hours up, such as `5 j`, then in hours and minutes. One that has not started shows no time, in the list and in its detail, and an admin can vote on it.
9. An assistant reads no `closesAt` until the first points, because its answers leave out every empty field, and the description of `propose_task` states the new rule.
10. Under `Au vote`, the tasks an admin has not voted on come first. The ones they voted on follow, each with a check and their vote, a number of points or `Refus`. The time left of a voted task moves beside its limit, such as `Une fois · 5 j`. Another admin and a member see nothing of it. The operator asked on 2026-12-26 « que ce soit plus facile de voir les tâches pour lesquelles on a déjà voté ».

## Data

- `task.first_points_at`, a nullable instant, holds the start. The vote writes it under the row lock it already takes.
- `task_vote.cast_at` cannot hold it, because a changed vote overwrites it.
- A points vote written before the column was filled, by the old code or during the deployment, starts the vote at its `cast_at`. The next vote on the task stores that instant. No existing row is rewritten.
- `TaskStatus` keeps its `voting` kind, with `closesAt: Date | null`. The API answers `null` to the site.

## Consequences

- On 2026-12-24 at 10:40, production held these 15 tasks and no other, all at the vote. If the change ships after they close, they open again.
- On 2026-12-26 production held 54 tasks, all at the vote and none with a closing time, so the rule of 1 January cuts no vote short and opens none again.
- Before January no task is under `À faire`, because nobody can declare one yet.
- A task nobody ever gives points to stays under `Au vote`, after the end of the month too, when nobody can vote any more.

## Out of scope

- Closing early once every admin has voted.
- A reminder to the admins about a task without points.
