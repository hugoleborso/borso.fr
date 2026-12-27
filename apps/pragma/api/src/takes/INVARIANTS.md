# Invariants of pragma, in `api/src/takes`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Take

- A take sent again after a lost answer is stored once.
Held by: `takes.controller.test.ts` › answers the same take when a create is retried with the same id
- A take sent from two tabs at once is stored once.
Held by: `takes.controller.test.ts` › keeps one take when two tabs send the same create at the same moment
- A take names only a song that still exists, even one deleted while the take
  is written.
Held by: `takes.controller.test.ts` › refuses a take for a song deleted while the take was being written
- A take names only a session that still exists, even one deleted while the
  take is written.
Held by: `takes.controller.test.ts` › refuses a take for a session deleted while the take was being written
- A take is stored only under the file name it was signed for.
Held by: `takes.controller.test.ts` › refuses an object key other than the one the take was signed for
- Deleting a take deletes its comments and its audio.
Held by: `takes.controller.test.ts` › lets any member delete another member’s take, its comments and its audio
- Deleting the song deletes its takes, their comments and their audio.
Held by: `takes.controller.test.ts` › deleting the song deletes its takes, their comments and their audio
- Deleting the session keeps its takes, which stop naming it.
Held by: `takes.controller.test.ts` › deleting the session keeps its takes and clears their session
- Deleting a member keeps their takes, shown with no name.
Held by: `takes.controller.test.ts` › deleting the author keeps their takes and comments, with no name to show

## Take comment

- A comment sent twice under one identifier is written once.
Held by: `api/src/idempotent-writes/given-ids.controller.test.ts` › writes one comment under it, and refuses one that belongs to another take
- A comment's moment is never past the end of its take.
Held by: `takes.controller.test.ts` › accepts a moment at the very end and refuses one a second past it
- Deleting a member keeps their comments, shown with no name.
Held by: `takes.controller.test.ts` › deleting the author keeps their takes and comments, with no name to show
- No comment outlives its take, even one written while the take is deleted.
Held by: `takes.controller.test.ts` › leaves no comment on a take deleted while the comment was being written
- No comment outlives its take, even one written while its song is deleted.
Held by: `takes.controller.test.ts` › leaves no comment on a take whose song is deleted while the comment was being written
- When two members type over one field of one take comment they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one take comment both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
