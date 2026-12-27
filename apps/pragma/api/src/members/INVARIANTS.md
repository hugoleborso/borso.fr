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
- When two members type over one field of one member, contact details included, they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one member, contact details included, both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
- Two members who each add or take away an instrument of one member both keep
  their change, whichever arrives first. Each instrument of the set is a part
  of its own, so such a change is never refused.
Held by: `members.controller.test.ts` › keeps the instrument each of two members gave one member, and the one each took away, whichever arrives first
