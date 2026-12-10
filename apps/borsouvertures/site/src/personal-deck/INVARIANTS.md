# Invariants of borsouvertures, in `site/src/personal-deck`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borsouvertures/`.

## Personal deck

- A line is refused when it holds no move of the reader, or when the deck
  already holds it whole or as the start of a longer line.

Held by: `site/src/personal-deck/personal-deck.core.test.ts` › refuses a line holding no move of the reader, and a line the board refuses
Held by: `site/src/personal-deck/personal-deck.core.test.ts` › refuses a line the deck already holds, whole or as the start of a longer one

- A line is refused when it gives the reader a second move at a position of
  the deck, even one reached by another move order.

Held by: `site/src/personal-deck/personal-deck.core.test.ts` › refuses a line where the reader has another move at a position of the deck
Held by: `site/src/personal-deck/personal-deck.core.test.ts` › finds a conflict reached by another move order

- A line that extends another replaces it.

Held by: `site/src/personal-deck/personal-deck.core.test.ts` › accepts a longer line and replaces the line it extends
Held by: `site/src/personal-deck/personal-deck.core.test.ts` › keeps the longer line once a line extends another

- Replaying the added lines applies the same refusals in time order, so two
  devices end with the same deck.

Held by: `site/src/personal-deck/personal-deck.core.test.ts` › replays added lines in time order, skipping a conflicting line wherever it was added

- A personal deck exists for a side only once it holds a line.

Held by: `site/src/personal-deck/personal-deck.core.test.ts` › builds no deck before a line is added
Held by: `site/src/personal-deck/personal-deck.core.test.ts` › builds one deck per side, white first, with one move card per reader position

- A line is named by its opening, numbered when two share one, or by its moves
  when it reached no named opening.

Held by: `site/src/personal-deck/personal-deck.core.test.ts` › names each line by its opening, numbering two lines of one name, and the moves when unnamed

- A reader can remove a line he added.

Held by: `site/src/routes/OpeningTrainerPage.explorer.test.tsx` › adds a line to My lines, refuses it a second time, shows it on Decks and removes it
