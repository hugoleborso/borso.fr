# Invariants of talos, in `api/src/day-plan`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Day plan

- A day plan is today's or none. The state `aujourdhui` reads as no plan when it is missing, is not JSON, has no valid `date` or no `genere`, or its `date` is not today in Europe/Paris (`formatParisDate`), so yesterday's meetings and todos never show as today's.
Held by: `api/src/day-plan/day-plan.core.test.ts` › answers no plan when the state is missing, not JSON, undated or of another day
Held by: `api/src/day-plan/day-plan.controller.test.ts` › answers no plan when the state was written for yesterday
- A meeting without a `debut` that carries an offset, or without a `titre`, is dropped. Only `compte: true` makes a meeting matter.
Held by: `api/src/day-plan/day-plan.core.test.ts` › drops a meeting without a start that carries an offset, or without a title
- Read only. The app never writes the state.
Held by: `api/src/day-plan/day-plan.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
