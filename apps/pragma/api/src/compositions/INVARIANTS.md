# Invariants of pragma, in `api/src/compositions`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Composition

- A composition enters the catalogue as one song, even when two members add it
  at the same moment.
Held by: `compositions.controller.test.ts` › creates one song when two members add the same composition at the same moment
- Deleting a composition deletes its sketch and keeps its catalogue song and
  the inspirations.
Held by: `compositions.controller.test.ts` › deletes a composition with its lanes and clips, and keeps its song and the inspirations
- Deleting the song keeps the composition and its sketch, so it can be added
  to the catalogue again.
Held by: `api/src/songs/songs.controller.test.ts` › keeps the composition and its sketch when its catalogue song is deleted, and clears the link
