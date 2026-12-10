# Invariants of borsouvertures, in `domain`

The rules the terms of [the vocabulary](../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borsouvertures/`.

## Deck line event

- A line is known by its side and its moves, so a removal names exactly the
  line it removes.

Held by: `domain/deck-line-event.core.test.ts` › names a line by its side and its moves

- A batch pushed twice at once is stored once.

Held by: `api/src/deck-line-events/deck-line-events.controller.test.ts` › stores a batch pushed twice at once from two sessions once, and answers both with the same receipts

- Two logs merge by event, and the copy the server stamped wins, so every
  device replays the same events in the same order.

Held by: `domain/deck-line-event.core.test.ts` › merges two logs by id, keeping the stamped copy
Held by: `domain/deck-line-event.core.test.ts` › replays by the earliest instant, then by id

## Outcome

- A card is recalled when the reader plays its book move. A move outside the
  deck, or asking to be shown the move, misses it.

Held by: `site/src/review/review-machine.utils.test.ts` › recalls a card on the book move, stores one event and shows the position after it
Held by: `site/src/review/review-machine.utils.test.ts` › misses a card on a move outside the deck and shows the book move
Held by: `site/src/review/review-machine.utils.test.ts` › misses a card on Show the move, even while the opponent move is still replaying

- A missed card comes back later in the same session, and that second answer
  is not recorded.

Held by: `site/src/review/review-machine.utils.test.ts` › brings a missed card back at the end, and its second answer stores no event

## Position key

- Two move orders that reach one position share one key.

Held by: `domain/position-key.core.test.ts` › gives one key to two move orders that reach the same position

- An en passant square counts only when a capture is possible, so the key
  changes only when the position really does.

Held by: `domain/position-key.core.test.ts` › carries an en passant square that changes a position key
Held by: `domain/position-key.core.test.ts` › has no en passant square after 1. e4, where no capture is possible

## Review event

- Card state and every count are rebuilt from the review events and never
  stored.

Held by: `api/src/database/migrations.audit.test.ts` › creates the five tables of the specs and no card state
Held by: `site/src/review/daily-plan.core.test.ts` › replays the log into due cards, tomorrow and the deck counts

- An event from a device whose clock runs ahead is replayed at the earlier
  time, and every device replays the events in one order.

Held by: `domain/review-event.core.test.ts` › clamps a reviewedAt in the future to now
Held by: `domain/review-event.core.test.ts` › gives one replay order whichever device arrives first

- Progress survives a reload.

Held by: `site/src/routes/OpeningTrainerPage.reload.test.tsx` › finds the same progress after a reload

- When the browser cannot store events, the app says progress will not be
  kept, and reviews still work.

Held by: `site/src/routes/OpeningTrainerPage.unavailable-store.test.tsx` › says progress will not be kept, reports the failed operation, and still reviews
