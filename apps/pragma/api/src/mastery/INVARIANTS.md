# Invariants of pragma, in `api/src/mastery`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Mastery

- A score is a whole number from 0 to 10. The scale has no half steps.

Held by: `api/src/mastery/mastery.schema.test.ts` › accepts a score at each end of the scale
Held by: `api/src/mastery/mastery.schema.test.ts` › refuses a score outside the scale
Held by: `api/src/mastery/mastery.schema.test.ts` › refuses a fractional score, since the scale has no half steps

- A member's score on a song is their score for that song when they set one,
  and their usual score on the instrument otherwise.

Held by: `api/src/mastery/mastery.core.test.ts` › returns the override when present
Held by: `api/src/mastery/mastery.core.test.ts` › falls back to the default when no override exists

- A score of 0 for one song is a real answer, the member does not play it,
  and it wins over their usual score.

Held by: `api/src/mastery/mastery.controller.test.ts` › respects override score=0 as a legitimate "ne joue pas" — does not duplicate
Held by: `api/src/mastery/mastery.core.test.ts` › treats override=0 as a real value (not falsy)

- Deleting a song deletes the scores set for that song.

Held by: `api/src/songs/songs.controller.test.ts` › cascades the mastery overrides on song delete

## Mastery score change

- Every write of a score for one song is recorded in that song's history. A
  change to a usual score records nothing, because it is about no one song.

Held by: `api/src/mastery/mastery.controller.test.ts` › appends one history row per override write and none for a default write

- Removing a score for one song records the usual score it falls back to, and
  records nothing when the member has no usual score.

Held by: `api/src/mastery/mastery.controller.test.ts` › appends one history row per override write and none for a default write
Held by: `api/src/mastery/mastery.controller.test.ts` › writes no history row when deleting an override with no default behind it

- The history is deleted with its song and with its member.

Held by: `api/src/studies/studies.controller.test.ts` › removes score history with the song
Held by: `api/src/studies/studies.controller.test.ts` › removes score history with the member
