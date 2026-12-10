# Invariants of talos, in `api/src/week-load`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Week load

- A week load shows only the current week, from its first day to its last in
  Paris time, and nothing once the week is over.

Held by: `api/src/week-load/week-load.core.test.ts` › answers the week from its first day to its last, and none outside
Held by: `api/src/week-load/week-load.controller.test.ts` › answers no week when today is past its last day

- Days are shown in date order, and meeting hours that are not a number, or
  negative, count as zero.

Held by: `api/src/week-load/week-load.core.test.ts` › reads meeting hours that are not a number, or negative, as zero
Held by: `api/src/week-load/week-load.core.test.ts` › drops a day without an ISO date and sorts the others by date

- Talos only reads the week load and never writes it.

Held by: `api/src/week-load/week-load.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
