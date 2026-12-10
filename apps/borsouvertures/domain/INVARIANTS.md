# Invariants of borsouvertures, in `domain`

The rules the terms of [the vocabulary](../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Deck line event

- A batch pushed twice at once is stored once.
Held by: `api/src/deck-line-events/deck-line-events.controller.test.ts` › stores a batch pushed twice at once from two sessions once, and answers both with the same receipts

## Review event

- A batch of review events pushed twice is stored once, even when the two
  pushes arrive at once.
Held by: `api/src/review-events/review-events.controller.test.ts` › stores a batch pushed twice at once from two sessions once, and answers both with the same receipts
