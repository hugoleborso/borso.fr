# Invariants of talos, in `api/src/day-plan`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Day plan

- A day plan shows only today's plan in Paris time, so yesterday's meetings and
  todos never show as today's.

Held by: `day-plan.core.test.ts` › answers no plan when the state is missing, not JSON, undated or of another day

- A meeting without a title, or without a start time that carries its time
  zone, is dropped.

Held by: `day-plan.core.test.ts` › drops a meeting without a start that carries an offset, or without a title

- Talos only reads the day plan and never writes it.

Held by: `day-plan.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
