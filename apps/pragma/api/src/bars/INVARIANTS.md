# Invariants of pragma, in `api/src/bars`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Bar

- Deleting the member in charge of a bar leaves the bar with nobody in charge
  and deletes no bar.
Held by: `bars.controller.test.ts` › carries the owner through create and clears it when that member goes
