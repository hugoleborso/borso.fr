# Invariants of borsouvertures, in `site/src/decks`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Card

- A name card offers four different names, the right one exactly once, and
  picking the right name recalls it.

Held by: `scripts/decks/name-cards.core.test.ts` › offers four distinct names in a seeded order, the right one once

- A trap card is missed by any move off its solution, and is then asked again
  from its start.

Held by: `site/src/review/review-machine.utils.test.ts` › misses a trap card on its second move, and asks it again from its start

- A move card is named by its deck and position, not by its line, so editing
  the later moves of a line keeps the history of the earlier cards.

Held by: `domain/review-event.core.test.ts` › builds a move card id from the deck and the position

- A card of a personal deck comes up from the day after its line was added,
  outside the new card limit, and can be reviewed ahead before that.

Held by: `site/src/review/daily-plan.core.test.ts` › come up from the day after the line was added, outside the new card limit

- A move dropped without a promotion piece still matches a promotion on the
  same two squares.

Held by: `card.core.test.ts` › accepts the expected move, its two squares, and nothing else

## Idea

- An idea belongs to the position after the reader's move, so two paths that
  reach one position share one text and cannot carry two.

Held by: `card.core.test.ts` › finds the idea of a card by the position after its move

- Every reader move of every line has an idea in English and in French, of 280
  characters at most, or the build fails.

Held by: `scripts/decks/deck-build.core.test.ts` › refuses a missing English idea once, however many lines share the move

- A French interface shows the French idea, and any other shows the English.

Held by: `idea.utils.test.ts` › shows French to a French interface, whatever the region

- An idea file based on Wikipedia keeps its credit on every move it explains.

Held by: `scripts/decks/deck-build.core.test.ts` › carries the trap filter, the Wikipedia credit and an exception onto its move

- A personal deck shows the name of the opening in place of an idea.

Held by: `site/src/personal-deck/personal-deck.core.test.ts` › shows the opening name in place of an idea, the first line naming a shared move
