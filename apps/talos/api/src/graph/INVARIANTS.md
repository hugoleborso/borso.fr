# Invariants of talos, in `api/src/graph`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/talos/`.

## Graph

- With a date, only the relations begun by that date are returned, those already ended marked `isClosed` (`domain/graph.core.ts`).
- Each node of an entity or a commitment, and each edge, carries `createdOn`, the Europe/Paris day of its row's `created_at`. A node made up for a relation's unknown end carries none.
Held by: `api/src/graph/graph.core.test.ts` › dates a node and an edge created at 23:30 UTC on the next Paris day
- `RelationTie` (`family`, `friendship`, `work`, `other`) groups the relation verbs by how close they hold two pages; it sets link length and pull (`site/src/components/organisms/graph-layout.core.ts`).
