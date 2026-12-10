# Invariants of borsouvertures, in `content/decks`

The rules the terms of [the vocabulary](../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borsouvertures/`.

## Deck

- From any position where the reader moves, a deck teaches exactly one move,
  so a card never has two right answers.

Held by: `scripts/decks/deck-build.core.test.ts` › rule 4 refuses two reader moves from one position

- When two decks share a position, the deck with the lower order owns it.

Held by: `scripts/decks/deck-build.core.test.ts` › rule 5 gives a shared position to the deck with the lower order
Held by: `scripts/decks/deck-build.core.test.ts` › rule 5 names the deck with the lowest order as the owner, and its first line

- A deck that fails to load is reported by name.

Held by: `site/src/decks/decks-load.utils.test.ts` › answers a failure that names the deck when the body does not parse

- Stepping through a line never goes before its start or past its last move.

Held by: `site/src/decks/line-stepper.utils.test.ts` › stays inside the line at both ends
