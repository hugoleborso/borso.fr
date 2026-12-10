# Invariants of borsouvertures, in `site/src/openings`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Line

- Every line has its own id, even when two lines share a name.
Held by: `openingIds.utils.test.ts` › separates two identically named lines by their moves
- One line always gets the same id.
Held by: `openingIds.utils.test.ts` › returns the same id for the same inputs
- A dataset with a malformed line is refused, naming the field it rejected.
Held by: `parseOpenings.utils.test.ts` › names each line field it rejected

## Move

- A move dropped on the board without a promotion piece promotes to a queen.
Held by: `site/src/explorer/explorer.core.test.ts` › plays a legal move, promoting to a queen when the drop names no piece

## Opening

- A dataset with a malformed opening is refused, naming the field it rejected.
Held by: `parseOpenings.utils.test.ts` › names the opening field it rejected

## Openings dataset

- A refused download of the openings counts as no download.
Held by: `openings-source.adapter.test.ts` › answers with nothing when the origin refuses
- A failed download of the openings counts as no download.
Held by: `openings-source.adapter.test.ts` › answers with nothing when the request never completes, and says so once
- A malformed download of the openings counts as no download.
Held by: `openings-source.adapter.test.ts` › answers with nothing when the body is not a document
- A download whose openings are malformed counts as no download, so the app
  falls back to the bundled copy.
Held by: `loadOpenings.test.ts` › falls back to the bundled openings when the download is malformed, and says so once
- The copy of the openings bundled into the app is the copy the site serves, so
  the app falls back to the same book.
Held by: `parseOpenings.utils.test.ts` › serves the same bytes it bundles

## Preview

- A line previews its last position, however long it is.
Held by: `previews.utils.test.ts` › plays every move of the line, past the preview depth
- A preview stops at the first move the board refuses instead of skipping it.
Held by: `previews.utils.test.ts` › stops at the first move the board refuses instead of skipping it

## Variation

- A dataset with a malformed variation is refused, naming the field it
  rejected.
Held by: `parseOpenings.utils.test.ts` › names the variation field it rejected
