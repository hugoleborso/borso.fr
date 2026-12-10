# Invariants of talos, in `api/src/week-load`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Week load

- A week load shows only the current week, from its first day to its last, and
  nothing once the week is over.

Held by: `week-load.core.test.ts` › answers the week from its first day to its last, and none outside

- Days are shown in date order.

Held by: `week-load.core.test.ts` › drops a day without an ISO date and sorts the others by date

- Meeting hours that are not a number, or negative, count as zero.

Held by: `week-load.core.test.ts` › reads meeting hours that are not a number, or negative, as zero

- Talos only reads the week load and never writes it.

Held by: `week-load.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
