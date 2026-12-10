# Invariants of pragma, in `api/src/mastery`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Mastery

- A score of 0 and a score of 10 are both accepted.

Held by: `mastery.schema.test.ts` › accepts a score at each end of the scale

- A score below 0 or above 10 is refused.

Held by: `mastery.schema.test.ts` › refuses a score outside the scale

- The scale has no half steps.

Held by: `mastery.schema.test.ts` › refuses a fractional score, since the scale has no half steps

- A member's score on a song is their score for that song when they set one.

Held by: `mastery.core.test.ts` › returns the override when present

- A member with no score for a song has their usual score on the instrument.

Held by: `mastery.core.test.ts` › falls back to the default when no override exists

- A score of 0 for one song is a real answer, the member does not play it,
  and it wins over their usual score.

Held by: `mastery.core.test.ts` › treats override=0 as a real value (not falsy)

- Deleting a song deletes the scores set for that song.

Held by: `api/src/songs/songs.controller.test.ts` › cascades the mastery overrides on song delete

## Mastery score change

- Every write of a score for one song is recorded in that song's history. A
  change to a usual score records nothing, because it is about no one song.

Held by: `mastery.controller.test.ts` › appends one history row per override write and none for a default write

- Removing a score for one song records the usual score it falls back to.

Held by: `mastery.controller.test.ts` › appends one history row per override write and none for a default write

- Removing a score for one song records nothing when the member has no usual
  score.

Held by: `mastery.controller.test.ts` › writes no history row when deleting an override with no default behind it

- The history is deleted with its song.

Held by: `api/src/studies/studies.controller.test.ts` › removes score history with the song

- The history is deleted with its member.

Held by: `api/src/studies/studies.controller.test.ts` › removes score history with the member
