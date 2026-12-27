# Invariants of pragma, in `api/src/compositions`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Composition

- A composition enters the catalogue as one song, even when two members add it
  at the same moment.
Held by: `compositions.controller.test.ts` › creates one song when two members add the same composition at the same moment
- The song may take the id the phone gave it, so it opens before the server
  answers. When two phones give two ids, the first to arrive holds.
Held by: `compositions.controller.test.ts` › catalogues under the song id a member names, and keeps the first one when another names a second
- Deleting a composition deletes its sketch and keeps its catalogue song and
  the inspirations.
Held by: `compositions.controller.test.ts` › deletes a composition with its lanes and clips, and keeps its song and the inspirations
- Deleting the song keeps the composition and its sketch, so it can be added
  to the catalogue again.
Held by: `api/src/songs/songs.controller.test.ts` › keeps the composition and its sketch when its catalogue song is deleted, and clears the link
- When two members type over one field of one composition they both saw, the later one is
  refused and its author is told. The stored value stays as it is.
Held by: `test/two-changes-to-one-row.test.ts` › refuses the later of two changes of one field, whichever arrives first, and leaves the stored value
