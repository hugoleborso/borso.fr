# Invariants of pragma, in `api/src/takes`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Take

- A take sent again after a lost answer, or from two tabs at once, is stored
  once.

Held by: `api/src/takes/takes.controller.test.ts` › answers the same take when a create is retried with the same id
Held by: `api/src/takes/takes.controller.test.ts` › keeps one take when two tabs send the same create at the same moment
Held by: `api/src/takes/takes.controller.test.ts` › writes the take once when its first commit loses a conflict on the claimed song

- A stored take is always answered as stored, so the recording device never
  gives it up.

Held by: `api/src/takes/takes.controller.test.ts` › answers the take it stored even when another connection deletes it before the answer is read

- A take needs a song. It names only a song and a session that still exist,
  even when either is deleted while the take is written.

Held by: `api/src/takes/takes.controller.test.ts` › refuses a take without a song
Held by: `api/src/takes/takes.controller.test.ts` › refuses a take for a song deleted while the take was being written
Held by: `api/src/takes/takes.controller.test.ts` › refuses a take for a session deleted while the take was being written

- A take's audio is at most 200 MiB, and storage refuses any other size than
  the one signed.

Held by: `api/src/takes/takes.controller.test.ts` › refuses a take one byte over 200 MiB
Held by: `api/src/takes/takes.controller.test.ts` › signs a PUT for the take key, bound to the declared length

- A take is stored only under the file name it was signed for.

Held by: `api/src/takes/takes.controller.test.ts` › refuses an object key other than the one the take was signed for

- Takes are listed by when they were recorded, newest first, so a take sent a
  week late sits where it happened.

Held by: `api/src/takes/takes.controller.test.ts` › lists takes by recording time, newest first, whatever order they were uploaded in

- Any member can delete any take, with its comments and its audio.

Held by: `api/src/takes/takes.controller.test.ts` › lets any member delete another member’s take, its comments and its audio

- Deleting the song deletes its takes, their comments and their audio.
  Deleting the session keeps its takes.

Held by: `api/src/takes/takes.controller.test.ts` › deleting the song deletes its takes, their comments and their audio
Held by: `api/src/takes/takes.controller.test.ts` › deleting the session keeps its takes and clears their session

- Deleting a member keeps their takes, shown with no name.

Held by: `api/src/takes/takes.controller.test.ts` › deleting the author keeps their takes and comments, with no name to show

## Take comment

- A comment's moment lies within the take, from its start to its very end.

Held by: `api/src/takes/takes.controller.test.ts` › accepts a moment at the very end and refuses one a second past it
Held by: `api/src/takes/takes.controller.test.ts` › edits a comment’s body and moment, and refuses a moment past the end
Held by: `api/src/takes/takes.schema.test.ts` › accepts a moment at the start and refuses one before it

- A comment may have no moment. Comments are listed oldest first.

Held by: `api/src/takes/takes.controller.test.ts` › keeps a comment with a moment and one without, oldest first, and counts them

- Any member can delete a comment, and it is deleted once.

Held by: `api/src/takes/takes.controller.test.ts` › lets another member delete a comment, once

- Deleting a member keeps their comments, shown with no name.

Held by: `api/src/takes/takes.controller.test.ts` › deleting the author keeps their takes and comments, with no name to show

- No comment outlives its take, even one written while the take or its song is
  deleted.

Held by: `api/src/takes/takes.controller.test.ts` › leaves no comment on a take deleted while the comment was being written
Held by: `api/src/takes/takes.controller.test.ts` › leaves no comment on a take whose song is deleted while the comment was being written
Held by: `api/src/takes/takes.controller.test.ts` › deletes the take once when its first commit loses a conflict

- A comment that collides with another write is tried again and stored once.

Held by: `api/src/takes/takes.controller.test.ts` › writes one comment when its first commit loses a conflict

- A stored comment is always answered as stored.

Held by: `api/src/takes/takes.controller.test.ts` › answers the comment it stored even when another connection deletes it before the answer is read
