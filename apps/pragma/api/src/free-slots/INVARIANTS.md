# Invariants of pragma, in `api/src/free-slots`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Free slot

- Free slots are searched in Paris time, from 18:00 on weekdays and from
  10:00 at weekends, until midnight.

Held by: `free-slots.core.test.ts` › opens at 18:00 on weekdays and 10:00 at weekends, until midnight, Paris time

- A free slot starts on a quarter hour.

Held by: `free-slots.core.test.ts` › keeps free time of at least two hours, starting on a quarter hour

- Free time shorter than two hours, once rounded, is no free slot.

Held by: `free-slots.core.test.ts` › drops free time shorter than two hours once rounded

- Every calendar of every member counts.

Held by: `free-slots.controller.test.ts` › subtracts every calendar of a member, and never puts an address in the slots response

- A member without a calendar is named as left out.

Held by: `free-slots.controller.test.ts` › lists a member without a calendar as excluded, and computes slots from nobody

- A calendar that fails is named.

Held by: `free-slots.controller.test.ts` › names the calendar whose address is gone, and the one whose provider is down

- A practice booked from a free slot remembers that it came from one.

Held by: `api/src/sessions/sessions.core.test.ts` › keeps only the prepared concert and the origin for a practice
