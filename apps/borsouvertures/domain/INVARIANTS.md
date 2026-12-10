# Invariants of borsouvertures, in `domain`

The rules the terms of [the vocabulary](../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Deck line event

- A line is known by its side and its moves, so a removal names exactly the
  line it removes.

Held by: `deck-line-event.core.test.ts` › names a line by its side and its moves

- A batch pushed twice at once is stored once.

Held by: `api/src/deck-line-events/deck-line-events.controller.test.ts` › stores a batch pushed twice at once from two sessions once, and answers both with the same receipts

- Two logs merge by event, and the copy the server stamped wins, so every
  device replays the same events in the same order.

Held by: `deck-line-event.core.test.ts` › merges two logs by id, keeping the stamped copy

## Outcome

- A card is recalled when the reader plays its book move. A move outside the
  deck, or asking to be shown the move, misses it.

Held by: `site/src/review/review-machine.utils.test.ts` › misses a card on a move outside the deck and shows the book move

- A missed card comes back later in the same session, and that second answer
  is not recorded.

Held by: `site/src/review/review-machine.utils.test.ts` › brings a missed card back at the end, and its second answer stores no event

## Position key

- Two move orders that reach one position share one key.

Held by: `position-key.core.test.ts` › gives one key to two move orders that reach the same position

- An en passant square counts only when a capture is possible, so the key
  changes only when the position really does.

Held by: `position-key.core.test.ts` › carries an en passant square that changes a position key

## Review event

- Card state and every count are rebuilt from the review events and never
  stored.

Held by: `api/src/database/migrations.audit.test.ts` › creates the five tables of the specs and no card state

- An event from a device whose clock runs ahead is replayed at the earlier
  time, and every device replays the events in one order.

Held by: `review-event.core.test.ts` › gives one replay order whichever device arrives first

- Progress survives a reload.

Held by: `site/src/routes/OpeningTrainerPage.reload.test.tsx` › finds the same progress after a reload

- When the browser cannot store events, the app says progress will not be
  kept, and reviews still work.

Held by: `site/src/routes/OpeningTrainerPage.unavailable-store.test.tsx` › says progress will not be kept, reports the failed operation, and still reviews
