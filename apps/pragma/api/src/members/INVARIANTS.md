# Invariants of pragma, in `api/src/members`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Member

- A member is never linked to an instrument that does not exist.
Held by: `members.controller.test.ts` › rejects an assignment that references an unknown instrument
- No link to a member outlives the member, even one deleted while their
  instruments are being given.
Held by: `members.controller.test.ts` › writes no instrument rows for a member deleted while the assignment was being checked
- No link to an instrument outlives the instrument, even one deleted while it
  is being given.
Held by: `members.controller.test.ts` › leaves no link to an instrument deleted while it was being assigned
