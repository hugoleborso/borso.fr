# Invariants of borsouvertures, in `site/src/components/organisms`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borsouvertures/`.

## Explore

- Back takes one move off, and start over clears every move played.

Held by: `site/src/routes/OpeningTrainerPage.explorer.test.tsx` › takes a move back and goes back to the start

- The heading names the last named position along the moves played.

Held by: `site/src/routes/OpeningTrainerPage.explorer.test.tsx` › names the opening at each step, and lists the moves the book knows

- Adding a line to the reader's deck refuses a line it already holds.

Held by: `site/src/routes/OpeningTrainerPage.explorer.test.tsx` › adds a line to My lines, refuses it a second time, shows it on Decks and removes it

- Adding a line to the reader's deck refuses one with no move of the reader's
  side.

Held by: `site/src/routes/OpeningTrainerPage.explorer.test.tsx` › refuses a line that holds no move of the side he plays

- Nothing done in Explore counts as a review.

Held by: `site/src/routes/OpeningTrainerPage.test.tsx` › leaves the due and new counts unchanged after time spent in Explore

## Session

- Today's session asks the whole daily plan, and a deck's session asks that
  deck's share of it.

Held by: `site/src/review/daily-plan.core.test.ts` › asks the whole plan from Today and the share of a deck from its page
