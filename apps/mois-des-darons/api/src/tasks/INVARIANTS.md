# Invariants of mois-des-darons, in `api/src/tasks`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Deletion of a task

- Only its author deletes a task, and only while its vote is open. An admin who
  did not propose it cannot.
Held by: `votes.controller.test.ts` › refuses a member and an admin who did not propose it, and changes nothing
- A task is deleted with its votes. A vote sent at the same instant stores nothing
  on a deleted task.
Held by: `votes.controller.test.ts` › stores no vote on a task its author has just deleted
- A task that has left the vote is never deleted, even by a deletion sent at the
  instant of the second refusal.
Held by: `votes.controller.test.ts` › never deletes a task the second refusal has just discarded
- An adopted task is never deleted either.
Held by: `votes.controller.test.ts` › refuses the author once the task is adopted or discarded
- No success points to a deleted task, even one declared at the instant the vote
  closes. The deletion and the declaration lock the same task row.
Held by: `votes.controller.test.ts` › never deletes a task a member has just declared
- The votes already cast never prevent a deletion, because the answer would tell
  the author that somebody voted.
Held by: `votes.controller.test.ts` › takes the task of its author away from everyone with its votes, and leaves the others

## Vote

- While a vote is open, no answer holds an amount, a refusal, a count or a
  voter, and no log line an amount or a refusal. An admin reads their own vote
  only.
Held by: `votes.controller.test.ts` › shows no amount, refusal, count or voter in any answer but the own vote, and no log says how one voted
- The first points of a task fix its closing time. A changed vote, a refusal in
  their place or a later vote never moves it.
Held by: `votes.controller.test.ts` › keeps the closing time of the first points when the vote changes, turns into a refusal or gets company
- Once the vote is closed, everyone reads who voted what.
Held by: `votes.controller.test.ts` › adopts the task on the mean of the points votes and names each vote to everyone
- A closed vote never opens again, even for a vote sent at the instant of the
  second refusal.
Held by: `votes.controller.test.ts` › lets no vote reopen a task the second refusal has just discarded
- An admin's vote on their own proposal counts like any other.
Held by: `votes.controller.test.ts` › counts the first admin's vote on their own proposal, which sets the value alone
