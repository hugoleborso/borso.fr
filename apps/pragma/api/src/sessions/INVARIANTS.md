# Invariants of pragma, in `api/src/sessions`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Session

- Deleting a session keeps its setlists. They only stop naming it.
Held by: `sessions.controller.test.ts` › detaches the setlists on session delete, and keeps them
- Deleting a concert keeps the practices that prepare it. They only stop naming
  it.
Held by: `sessions.controller.test.ts` › keeps a practice and drops the concert it prepares when that concert is deleted
- A practice never prepares a concert that does not exist, even one deleted
  while the practice is written.
Held by: `sessions.controller.test.ts` › never leaves a practice preparing a concert deleted while the link was written
- When two members type over one field of one session they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one session both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
