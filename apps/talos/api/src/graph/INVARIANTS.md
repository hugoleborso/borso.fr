# Invariants of talos, in `api/src/graph`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Graph

- At a given date, only the relations begun by then are drawn, and those
  already ended are marked closed.

Held by: `domain/graph.core.test.ts` › keeps only the edges begun by the asked date
Held by: `domain/graph.core.test.ts` › keeps a relation ended before the asked date, marked closed

- Every node and edge is dated on the Paris day it was created, and a node
  made up for an unknown end carries no date.

Held by: `api/src/graph/graph.core.test.ts` › dates a node and an edge created at 23:30 UTC on the next Paris day
Held by: `api/src/graph/graph.core.test.ts` › dates no node made up for the unknown end of a relation
