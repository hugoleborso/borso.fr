# Invariants of talos, in `api/src/graph`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/talos/`.

## Graph

- At a given date, only the relations begun by then are drawn.

Held by: `domain/graph.core.test.ts` › keeps only the edges begun by the asked date

- At a given date, the relations already ended are marked closed.

Held by: `domain/graph.core.test.ts` › keeps a relation ended before the asked date, marked closed

- A stored node or edge is dated on the Paris day it was created.

Held by: `graph.core.test.ts` › dates a node and an edge created at 23:30 UTC on the next Paris day

- A node made up for the unknown end of a relation carries no date.

Held by: `graph.core.test.ts` › dates no node made up for the unknown end of a relation
