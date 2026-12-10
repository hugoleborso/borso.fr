# Invariants of pragma, in `api/src/free-slots`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Free slot

- Free slots are searched in Paris time, from 18:00 on weekdays and from
  10:00 at weekends, until midnight.

Held by: `api/src/free-slots/free-slots.core.test.ts` › opens at 18:00 on weekdays and 10:00 at weekends, until midnight, Paris time

- A free slot starts on a quarter hour and lasts at least two hours.

Held by: `api/src/free-slots/free-slots.core.test.ts` › keeps free time of at least two hours, starting on a quarter hour
Held by: `api/src/free-slots/free-slots.core.test.ts` › drops free time shorter than two hours once rounded

- Every calendar of every member counts. A member without one is named as left
  out, and a calendar that fails is named while that member's others count.

Held by: `api/src/free-slots/free-slots.controller.test.ts` › subtracts every calendar of a member, and never puts an address in the slots response
Held by: `api/src/free-slots/free-slots.controller.test.ts` › lists a member without a calendar as excluded, and computes slots from nobody
Held by: `api/src/free-slots/free-slots.controller.test.ts` › names the calendar whose address is gone, and the one whose provider is down

- A practice booked from a free slot remembers that it came from one.

Held by: `api/src/sessions/sessions.core.test.ts` › keeps only the prepared concert and the origin for a practice
