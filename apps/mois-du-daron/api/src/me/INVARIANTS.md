# Invariants of mois-du-daron, in `api/src/me`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-du-daron/`.

## Goal

- A goal changes until 1 January 2027 at midnight in Paris, then never again.
Held by: `me.controller.test.ts` › refuses a change from the Paris midnight of 1 January, and keeps the goal
- A member who signs up during the month picks a goal that is locked at once.
Held by: `me.controller.test.ts` › locks at once the goal of a member who signs up during the month
