# Invariants of borsouvertures, in `site/src/explorer`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borsouvertures/`.

## Book

- Once the moves played leave the book, the screen keeps the name of the last
  named position.

Held by: `site/src/explorer/explorer.core.test.ts` › keeps the last named opening once the moves leave the book

## Book move

- Each book move names what it leads to at the coarsest level that still tells
  the moves apart, openings first, then variations, then lines.

Held by: `site/src/explorer/explorer.core.test.ts` › shows from the start which openings each move leads to, most lines first
Held by: `site/src/explorer/explorer.core.test.ts` › shows variations once one opening is reached, then lines once one variation is
