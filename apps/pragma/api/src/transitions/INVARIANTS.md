# Invariants of pragma, in `api/src/transitions`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Transition comment

- An assistant reads the comments of a setlist, and never writes one.
Held by: `api/src/setlists/setlists-tools.controller.test.ts` › reads what the band wrote about each transition into the next song, which the tools never write
- When two members type over one field of one transition comment they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Of two members who each write the first comment of one transition at the same moment, having
  both seen none, one is refused and told.
Held by: `test/two-changes-to-one-row.test.ts` › refuses one of two first writes of $route sent at the same moment by members who both saw nothing
