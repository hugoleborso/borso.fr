# Invariants of borsouvertures, in `site/src/openings`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borsouvertures/`.

## Line

- Every line has its own id, even when two lines share a name, and one line
  always gets the same id.

Held by: `site/src/openings/openingIds.utils.test.ts` › separates two identically named lines by their moves
Held by: `site/src/openings/openingIds.utils.test.ts` › returns the same id for the same inputs
Held by: `site/src/openings/parseOpenings.utils.test.ts` › gives every line an id no sibling line shares

- A dataset with a malformed line is refused, naming the field it rejected.

Held by: `site/src/openings/parseOpenings.utils.test.ts` › names each line field it rejected

## Move

- A move dropped on the board without a promotion piece promotes to a queen.

Held by: `site/src/explorer/explorer.core.test.ts` › plays a legal move, promoting to a queen when the drop names no piece

## Opening

- A dataset with a malformed opening is refused, naming the field it rejected.

Held by: `site/src/openings/parseOpenings.utils.test.ts` › names the opening field it rejected

## Openings dataset

- A refused, failed or malformed download of the openings all count as no
  download, because the app acts the same on all three.

Held by: `site/src/openings/openings-source.adapter.test.ts` › answers with nothing when the origin refuses
Held by: `site/src/openings/openings-source.adapter.test.ts` › answers with nothing when the request never completes, and says so once
Held by: `site/src/openings/openings-source.adapter.test.ts` › answers with nothing when the body is not a document

- The copy of the openings bundled into the app is the copy the site serves, so
  the app falls back to the same book.

Held by: `site/src/openings/parseOpenings.utils.test.ts` › serves the same bytes it bundles

## Preview

- A line previews its last position, however long it is.

Held by: `site/src/openings/previews.utils.test.ts` › plays every move of the line, past the preview depth

- A preview stops at the first move the board refuses instead of skipping it.

Held by: `site/src/openings/previews.utils.test.ts` › stops at the first move the board refuses instead of skipping it

## Variation

- A dataset with a malformed variation is refused, naming the field it
  rejected.

Held by: `site/src/openings/parseOpenings.utils.test.ts` › names the variation field it rejected
