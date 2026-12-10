# Invariants of borsouvertures, in `site/src/explorer`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Book

- Once the moves played leave the book, the screen keeps the name of the last
  named position.

Held by: `explorer.core.test.ts` › keeps the last named opening once the moves leave the book

## Book move

- Each book move names what it leads to at the coarsest level that still tells
  the moves apart, openings first.

Held by: `explorer.core.test.ts` › shows from the start which openings each move leads to, most lines first

- Once one opening is reached, the book moves name variations, then lines once
  one variation is reached.

Held by: `explorer.core.test.ts` › shows variations once one opening is reached, then lines once one variation is
