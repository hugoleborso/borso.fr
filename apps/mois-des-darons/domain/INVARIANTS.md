# Invariants of mois-des-darons, in `domain`

The rules the terms of [the vocabulary](../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Competition

- The month opens and ends at midnight in Paris, whatever the time zone of the
  phone or of the server.
Held by: `competition-phase.core.test.ts` › starts running at the Paris midnight of 1 January 2027

## Task

- A task is worth the mean of the points the admins voted, rounded half up, and
  a single refusal does not enter it.
Held by: `task-status.core.test.ts` › leaves a single refusal out of the mean
- A second refusal discards a task at once, whatever the points voted.
Held by: `task-status.core.test.ts` › discards the task at the second refusal, without waiting for the 24 hours
- A vote stays open for 24 hours after the proposal, even when every admin has
  voted, so an admin can still change their mind.
Held by: `task-status.core.test.ts` › keeps the vote open until 24 hours after the proposal, then adopts the task

## Limit

- A week is a Paris calendar one that starts on Monday, not the seven days
  after a success.
Held by: `task-limit.core.test.ts` › opens a new weekly period on Monday at the Paris midnight
