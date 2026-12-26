# Invariants of pragma, in `api/src/inspirations`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Inspiration

- An inspiration a sketch uses cannot be deleted.
Held by: `inspirations.controller.test.ts` › refuses to delete an inspiration a sketch uses and names that sketch
- Two members who change different fields of one inspiration both keep their
  change. The start and the end of the passage are one field.
Held by: `inspirations.controller.test.ts` › holds the edits two members made to different fields of one inspiration
- Deleting its author keeps the inspiration.
Held by: `api/src/members/members.controller.test.ts` › keeps the inspirations of a deleted member with no author
- When two members type over one field of one inspiration they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one inspiration both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
