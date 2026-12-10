# Invariants of pragma, in `api/src/calendar-feeds`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Calendar feed

- A member keeps up to ten calendars, even when two saves arrive at the same
  moment.
Held by: `api/src/free-slots/free-slots.controller.test.ts` › holds the cap when two calendars are added at once to a member one short of it
- Every calendar of a member goes with the member.
Held by: `api/src/free-slots/free-slots.controller.test.ts` › deletes every address with its member
