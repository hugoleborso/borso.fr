# Invariants of pragma, in `api/src/sketches`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Sketch

- An inspiration a member creates from a lane joins the library and lands on
  that lane.

Held by: `api/src/sketches/sketches.controller.test.ts` › places an inspiration created from the sketch on the lane it was started from

- The timeline runs 30 seconds past the end of the last clip.

Held by: `domain/sketch.core.test.ts` › snaps 3.6 s to 4 and -2 s to 0, and extends the timeline 30 s past the last clip

- Deleting a composition deletes its lanes and clips, and keeps its song and
  the inspirations.

Held by: `api/src/compositions/compositions.controller.test.ts` › deletes a composition with its lanes and clips, and keeps its song and the inspirations

- A lane added while its composition is deleted is refused.

Held by: `api/src/sketches/sketches.controller.test.ts` › refuses a lane for a composition deleted while the lane was being added

## Sketch lane

- A lane belongs to one composition. Writing to it through another
  composition is refused and changes nothing.

Held by: `api/src/sketches/sketches.controller.test.ts` › refuses a clip naming a lane or an inspiration another member deleted, or a lane of another composition
Held by: `api/src/sketches/sketches.controller.test.ts` › refuses to delete a lane of another composition and leaves its clips

- A new lane goes under the last one.

Held by: `api/src/sketches/sketches.controller.test.ts` › adds lanes in their position, renames one and places a clip on it
Held by: `site/src/routes/compos/sketch-timeline.core.test.ts` › puts a new lane under the last one

- Deleting a lane deletes its clips and keeps their inspirations. No clip
  outlives its lane, even one placed or moved there at the same moment.

Held by: `api/src/sketches/sketches.controller.test.ts` › deletes a lane with its clips and keeps their inspirations
Held by: `api/src/sketches/sketches.controller.test.ts` › leaves no orphan clip when its lane is deleted while it is placed
Held by: `api/src/sketches/sketches.controller.test.ts` › leaves no orphan clip when it is moved off its lane while that lane is deleted

## Sketch clip

- A clip starts on a whole second, never before the start of the timeline.

Held by: `api/src/sketches/sketches.controller.test.ts` › moves a clip in time and onto another lane, and refuses a negative or fractional offset
Held by: `api/src/sketches/sketches.schema.test.ts` › refuses a negative or fractional offset

- A clip is as long as its inspiration's passage, so editing the passage
  resizes every clip placed from it.

Held by: `site/src/routes/compos/sketch-timeline.core.test.ts` › gives a clip the width of its passage and drops a clip whose inspiration is not in the list

- A clip naming a lane or an inspiration that is gone is refused, and so is
  moving a clip removed meanwhile.

Held by: `api/src/sketches/sketches.controller.test.ts` › refuses a clip naming a lane or an inspiration another member deleted, or a lane of another composition
Held by: `api/src/sketches/sketches.controller.test.ts` › refuses to move a clip removed meanwhile, or onto a lane deleted meanwhile

- No clip outlives its inspiration, even one placed while it is deleted.

Held by: `api/src/sketches/sketches.controller.test.ts` › leaves no orphan clip when its inspiration is deleted while it is placed

- A placement sent again answers the same clip, and never takes over a clip
  of another composition.

Held by: `api/src/sketches/sketches.controller.test.ts` › answers the same clip when a placement is retried with the same id
Held by: `api/src/sketches/sketches.controller.test.ts` › refuses a placement whose clip id is already a clip of another composition, and leaves that clip

- Two moves of one clip at the same moment leave it at one of the two places.

Held by: `api/src/sketches/sketches.controller.test.ts` › leaves the clip at one of two moves sent at the same moment
