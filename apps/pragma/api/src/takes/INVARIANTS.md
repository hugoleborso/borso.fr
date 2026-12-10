# Invariants of pragma, in `api/src/takes`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Take

- A take sent again after a lost answer, or from two tabs at once, is stored
  once.

Held by: `takes.controller.test.ts` › keeps one take when two tabs send the same create at the same moment

- A stored take is always answered as stored, so the recording device never
  gives it up.

Held by: `takes.controller.test.ts` › answers the take it stored even when another connection deletes it before the answer is read

- A take needs a song. It names only a song and a session that still exist,
  even when either is deleted while the take is written.

Held by: `takes.controller.test.ts` › refuses a take for a song deleted while the take was being written

- A take's audio is at most 200 MiB, and storage refuses any other size than
  the one signed.

Held by: `takes.controller.test.ts` › refuses a take one byte over 200 MiB

- A take is stored only under the file name it was signed for.

Held by: `takes.controller.test.ts` › refuses an object key other than the one the take was signed for

- Takes are listed by when they were recorded, newest first, so a take sent a
  week late sits where it happened.

Held by: `takes.controller.test.ts` › lists takes by recording time, newest first, whatever order they were uploaded in

- Any member can delete any take, with its comments and its audio.

Held by: `takes.controller.test.ts` › lets any member delete another member’s take, its comments and its audio

- Deleting the song deletes its takes, their comments and their audio.
  Deleting the session keeps its takes.

Held by: `takes.controller.test.ts` › deleting the song deletes its takes, their comments and their audio

- Deleting a member keeps their takes, shown with no name.

Held by: `takes.controller.test.ts` › deleting the author keeps their takes and comments, with no name to show

## Take comment

- A comment's moment lies within the take, from its start to its very end.

Held by: `takes.controller.test.ts` › accepts a moment at the very end and refuses one a second past it

- A comment may have no moment. Comments are listed oldest first.

Held by: `takes.controller.test.ts` › keeps a comment with a moment and one without, oldest first, and counts them

- Any member can delete a comment, and it is deleted once.

Held by: `takes.controller.test.ts` › lets another member delete a comment, once

- Deleting a member keeps their comments, shown with no name.

Held by: `takes.controller.test.ts` › deleting the author keeps their takes and comments, with no name to show

- No comment outlives its take, even one written while the take or its song is
  deleted.

Held by: `takes.controller.test.ts` › leaves no comment on a take whose song is deleted while the comment was being written

- A comment that collides with another write is tried again and stored once.

Held by: `takes.controller.test.ts` › writes one comment when its first commit loses a conflict

- A stored comment is always answered as stored.

Held by: `takes.controller.test.ts` › answers the comment it stored even when another connection deletes it before the answer is read
