# Invariants of talos, in `api/src/day-plan`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Day plan

- Talos only reads the day plan and never writes it.
Held by: `day-plan.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
