# Invariants of pragma, in `api/src/inspirations`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Inspiration

- An inspiration a sketch uses cannot be deleted.
Held by: `inspirations.controller.test.ts` › refuses to delete an inspiration a sketch uses and names that sketch
- Deleting its author keeps the inspiration.
Held by: `api/src/members/members.controller.test.ts` › keeps the inspirations of a deleted member with no author
