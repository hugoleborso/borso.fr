# Invariants of pragma, in `api/src/outreach`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Outreach template

- The band has one pitch. Saving it again replaces it.
Held by: `outreach.controller.test.ts` › overwrites the single template row rather than adding a second one
- When two members type over one field of the outreach template they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Of two members who each write the first pitch at the same moment, having both seen none, one
  is refused and told.
Held by: `test/two-changes-to-one-row.test.ts` › refuses one of two first writes of $route sent at the same moment by members who both saw nothing
