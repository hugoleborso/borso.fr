# Invariants of talos, in `api/src/week-load`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Week load

- A week load is the current week's or none. The state `semaine` reads as no week when it is missing, is not JSON, has no `genere`, no valid `du` or `au`, or when today in Europe/Paris is before `du` or after `au`. Today equal to `du` or to `au` is inside.
Held by: `api/src/week-load/week-load.core.test.ts` › answers the week from its first day to its last, and none outside
Held by: `api/src/week-load/week-load.controller.test.ts` › answers no week when today is past its last day
- A `note` other than an integer from 1 to 5 is no score. Meeting hours that are not a number, or negative, read as 0. Days are sorted by date.
Held by: `api/src/week-load/week-load.core.test.ts` › reads meeting hours that are not a number, or negative, as zero
Held by: `api/src/week-load/week-load.core.test.ts` › drops a day without an ISO date and sorts the others by date
- Read only. The app never writes the state, and the assistant's `week` section still prints its `markdown`.
Held by: `api/src/week-load/week-load.controller.test.ts` › answers 404 to a POST, a PUT and a DELETE and leaves the state as written
