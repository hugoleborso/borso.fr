# Invariants of borsouvertures, in `site/src/decks`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Card

- A name card offers four different names, the right one exactly once.

Held by: `scripts/decks/name-cards.core.test.ts` › offers four distinct names in a seeded order, the right one once

- Picking the right name recalls a name card.

Held by: `site/src/review/review-machine.utils.test.ts` › asks at once, ignores a board move, and recalls the right name

- A trap card is missed by any move off its solution, and is then asked again
  from its start.

Held by: `site/src/review/review-machine.utils.test.ts` › misses a trap card on its second move, and asks it again from its start

- A move card is named by its deck and position, not by its line, so editing
  the later moves of a line keeps the history of the earlier cards.

Held by: `domain/review-event.core.test.ts` › builds a move card id from the deck and the position

- A card of a personal deck comes up from the day after its line was added,
  outside the new card limit.

Held by: `site/src/review/daily-plan.core.test.ts` › come up from the day after the line was added, outside the new card limit

- A card of a personal deck can be reviewed ahead on the day its line was added.

Held by: `site/src/review/daily-plan.core.test.ts` › can be reviewed ahead from the deck page on the day they were added

- A move dropped without a promotion piece still matches a promotion on the
  same two squares.

Held by: `card.core.test.ts` › accepts the expected move, its two squares, and nothing else

## Idea

- An idea belongs to the position after the reader's move.

Held by: `card.core.test.ts` › finds the idea of a card by the position after its move

- Two paths that reach one position share one text and cannot carry two.

Held by: `scripts/decks/deck-build.core.test.ts` › refuses two paths that reach one position with two texts

- Every reader move of every line has an idea in English, or the build fails.

Held by: `scripts/decks/deck-build.core.test.ts` › refuses a missing English idea once, however many lines share the move

- Every reader move of every line has an idea in French, or the build fails.

Held by: `scripts/decks/deck-build.core.test.ts` › refuses a missing French idea and names its path

- An idea of more than 280 characters fails the build.

Held by: `scripts/decks/ideas-markdown.core.test.ts` › accepts a body of 280 characters and refuses one of 281

- A French interface shows the French idea.

Held by: `idea.utils.test.ts` › shows French to a French interface, whatever the region

- Any interface that is not French shows the English idea.

Held by: `idea.utils.test.ts` › shows English to every other interface

- An idea file based on Wikipedia keeps its credit on every move it explains.

Held by: `scripts/decks/deck-build.core.test.ts` › carries the trap filter, the Wikipedia credit and an exception onto its move

- A personal deck shows the name of the opening in place of an idea.

Held by: `site/src/personal-deck/personal-deck.core.test.ts` › shows the opening name in place of an idea, the first line naming a shared move
