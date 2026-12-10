# Invariants of pragma, in `api/src/mastery`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Mastery

- A score is a whole number from 0 to 10. The scale has no half steps.

Held by: `mastery.schema.test.ts` › refuses a fractional score, since the scale has no half steps

- A member's score on a song is their score for that song when they set one,
  and their usual score on the instrument otherwise.

Held by: `mastery.core.test.ts` › returns the override when present

- A score of 0 for one song is a real answer, the member does not play it,
  and it wins over their usual score.

Held by: `mastery.controller.test.ts` › respects override score=0 as a legitimate "ne joue pas" — does not duplicate

- Deleting a song deletes the scores set for that song.

Held by: `api/src/songs/songs.controller.test.ts` › cascades the mastery overrides on song delete

## Mastery score change

- Every write of a score for one song is recorded in that song's history. A
  change to a usual score records nothing, because it is about no one song.

Held by: `mastery.controller.test.ts` › appends one history row per override write and none for a default write

- Removing a score for one song records the usual score it falls back to, and
  records nothing when the member has no usual score.

Held by: `mastery.controller.test.ts` › appends one history row per override write and none for a default write

- The history is deleted with its song and with its member.

Held by: `api/src/studies/studies.controller.test.ts` › removes score history with the song
