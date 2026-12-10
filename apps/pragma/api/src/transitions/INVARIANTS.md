# Invariants of pragma, in `api/src/transitions`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Transition comment

- A comment is about going from one song into another, so going from A into
  B and from B into A are two comments.

Held by: `api/src/transitions/transitions.controller.test.ts` › treats A→B and B→A as distinct rows

- A comment of blank spaces is refused, because it would say nothing.

Held by: `api/src/transitions/transitions.schema.test.ts` › refuses whitespace alone, which would read as a comment and say nothing

- An assistant reads the comments of a setlist, and never writes one.

Held by: `api/src/setlists/setlists-tools.controller.test.ts` › reads what the band wrote about each transition into the next song, which the tools never write
