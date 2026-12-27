# Invariants of pragma, in `api/src/bars`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Bar

- Deleting the member in charge of a bar leaves the bar with nobody in charge
  and deletes no bar.
Held by: `bars.controller.test.ts` › carries the owner through create and clears it when that member goes
- A bar is never put in the charge of a member who does not exist, even one
  deleted while the bar is written.
Held by: `bars.controller.test.ts` › never leaves in charge a member deleted while the bar was written
- When two members type over one field of one bar they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one bar both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
