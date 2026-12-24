# Invariants of mois-des-darons, in `site/src/lib/board-data`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/mois-des-darons/`.

## Measure

- A board counts what the ranking counts. The points of a member on a board equal
  their points in the ranking, and a refused success counts nowhere.
Held by: `test/boards-match-ranking.test.ts` › gives each member the points of the ranking, refused successes left out
- The share of the goal divides by the goals of every member the filters keep,
  those who scored nothing included. The points of a member without a goal stay
  out of it.
Held by: `board-measures.core.test.ts` › divides by the goal of a member who scored nothing
- Over members who picked no goal there is no share, never 0 %.
Held by: `board-measures.core.test.ts` › has no share of a goal nobody picked
- A share of the goal is rounded down, so 100 % is only shown once the goal is
  reached.
Held by: `board-measures.core.test.ts` › never says a goal is reached before it is
- A light compares the value it shows, never the exact one.
Held by: `board-reading.core.test.ts` › compares the value it shows, not the exact one
- A title the author left empty says the measure, the groupings and the filters,
  so a number over one member never reads as the number of the group.
Held by: `board-wording.core.test.ts` › names the first value of a filter that keeps several, and counts the others

## Fact

- The day and the hour of a success are those of Paris, whatever the time zone of
  the phone.
Held by: `board-facts.core.test.ts` › reads the day and the hour in Paris, whatever the time zone of the phone
