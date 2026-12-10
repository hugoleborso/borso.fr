# Invariants of pragma, in `api/src/compositions`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/pragma/`.

## Composition

- Creating a composition needs only a title, and the list shows the newest
  first.

Held by: `api/src/compositions/compositions.controller.test.ts` › creates a composition with only a title, lists newest first and renames one

- The same create sent from two tabs at the same moment keeps one composition.

Held by: `api/src/compositions/compositions.controller.test.ts` › keeps one composition when two tabs send the same create at the same moment

- Adding a composition to the catalogue creates one song, an original idea.
  A second tap, or two members at once, get the same song.

Held by: `api/src/compositions/compositions.controller.test.ts` › adds a composition to the catalogue as an original idea, and answers the same song when tapped again
Held by: `api/src/compositions/compositions.controller.test.ts` › creates one song when two members add the same composition at the same moment

- Deleting a composition deletes its sketch and keeps its catalogue song and
  the inspirations.

Held by: `api/src/compositions/compositions.controller.test.ts` › deletes a composition with its lanes and clips, and keeps its song and the inspirations

- Deleting the song keeps the composition and its sketch, so it can be added
  to the catalogue again.

Held by: `api/src/songs/songs.controller.test.ts` › keeps the composition and its sketch when its catalogue song is deleted, and clears the link

- A song saved before the band recorded who wrote it counts as a cover.

Held by: `domain/song-origin.core.test.ts` › reads a row written before the column existed as a cover
