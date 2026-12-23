# Invariants of mois-des-darons, in `api/src/me`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Goal

- A goal changes until 1 January 2027 at midnight in Paris, then never again.
Held by: `me.controller.test.ts` › refuses a change from the Paris midnight of 1 January, and keeps the goal
- A member with no goal on 1 January can still pick one, once. It is locked at once.
Held by: `me.controller.test.ts` › lets a member with no goal pick one during the month, then locks it
- Two first goals sent at the same instant during the month leave one.
Held by: `me.controller.test.ts` › keeps one of two first goals sent at once during the month
