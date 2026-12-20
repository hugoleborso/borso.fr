# Invariants of archipel, in `domain/views`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/archipel/`.

## View

- No view holds a deck, so no reader learns what is left to draw.
Held by: `seat-view.types.test.ts` › carries no deck, so no reader learns the order or the makeup of what is left to draw
- A view shows every other seat as counts and never its cards.
Held by: `seat-view.types.test.ts` › shows the other seats only as counts, never their cards
- A view never holds the pool the hidden sea tiles are drawn from.
Held by: `seat-view.types.test.ts` › keeps the pool of hidden sea tiles out of the view
- A view never holds a progress deck or another seat's progress cards.
Held by: `seat-view.types.test.ts` › keeps the progress decks and every seat’s progress cards out of the view
- The socket pushes a view, never the whole game state.
Held by: `live-message.types.test.ts` › carry a seat view and never the whole game state, which holds every hand
