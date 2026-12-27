# Invariants of pragma, in `api/src/sketches`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Sketch

- Deleting a composition deletes its lanes and clips, and keeps its song and
  the inspirations.
Held by: `api/src/compositions/compositions.controller.test.ts` › deletes a composition with its lanes and clips, and keeps its song and the inspirations
- A lane added while its composition is deleted is refused.
Held by: `sketches.controller.test.ts` › refuses a lane for a composition deleted while the lane was being added

## Sketch lane

- A lane belongs to one composition. Writing to it through another
  composition is refused and changes nothing.
Held by: `sketches.controller.test.ts` › refuses to delete a lane of another composition and leaves its clips
- Deleting a lane deletes its clips and keeps their inspirations.
Held by: `sketches.controller.test.ts` › deletes a lane with its clips and keeps their inspirations
- No clip outlives its lane, even one placed on it while it is deleted.
Held by: `sketches.controller.test.ts` › leaves no orphan clip when its lane is deleted while it is placed
- A clip moved off its lane while that lane is deleted is never left on it.
Held by: `sketches.controller.test.ts` › leaves no orphan clip when it is moved off its lane while that lane is deleted
- When two members type over one field of one lane they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value

## Sketch clip

- No clip outlives its inspiration, even one placed while it is deleted.
Held by: `sketches.controller.test.ts` › leaves no orphan clip when its inspiration is deleted while it is placed
- A placement sent again is stored once.
Held by: `sketches.controller.test.ts` › answers the same clip when a placement is retried with the same id
- A placement never takes over a clip of another composition.
Held by: `sketches.controller.test.ts` › refuses a placement whose clip id is already a clip of another composition, and leaves that clip
- A clip moved in time by one member and onto another lane by another holds
  both moves.
Held by: `sketches.controller.test.ts` › holds a move in time and a move onto another lane made by two members
- Two moves of one clip at the same moment leave it at one of the two places.
Held by: `sketches.controller.test.ts` › leaves the clip at one of two moves sent at the same moment
- When two members type over one field of one clip they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
- Two members who change two different fields of one clip both keep their change,
  whichever arrives first.
Held by: `test/two-changes-to-one-row.test.ts` › keeps both changes of two different fields of $route, whichever arrives first
