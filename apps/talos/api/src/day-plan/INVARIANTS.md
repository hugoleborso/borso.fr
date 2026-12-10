# Invariants of talos, in `api/src/day-plan`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Day plan

- A day plan shows only today's plan in Paris time, so yesterday's meetings and
  todos never show as today's.

Held by: `api/src/day-plan/day-plan.core.test.ts` › answers no plan when the state is missing, not JSON, undated or of another day
Held by: `api/src/day-plan/day-plan.controller.test.ts` › answers no plan when the state was written for yesterday

- A meeting without a title, or without a start time that carries its time
  zone, is dropped.

Held by: `api/src/day-plan/day-plan.core.test.ts` › drops a meeting without a start that carries an offset, or without a title

- Talos only reads the day plan and never writes it.

Held by: `api/src/day-plan/day-plan.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
