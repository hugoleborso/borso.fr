# Invariants of pragma, in `api/src/mastery`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Mastery

- Deleting a song deletes the scores set for that song.
Held by: `api/src/songs/songs.controller.test.ts` › cascades the mastery overrides on song delete

## Mastery score change

- Every write of a score for one song is recorded in that song's history. A
  change to a usual score records nothing, because it is about no one song.
Held by: `mastery.controller.test.ts` › appends one history row per override write and none for a default write
- Removing a score for one song records the usual score it falls back to.
Held by: `mastery.controller.test.ts` › appends one history row per override write and none for a default write
- The history is deleted with its song.
Held by: `api/src/studies/studies.controller.test.ts` › removes score history with the song
- The history is deleted with its member.
Held by: `api/src/studies/studies.controller.test.ts` › removes score history with the member
