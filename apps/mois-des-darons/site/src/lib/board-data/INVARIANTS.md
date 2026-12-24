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

## Series

- A colour never moves to another value while a slider moves. With 8 values or
  fewer, it is the rank of the value in the whole dimension, whatever the filters.
Held by: `board-series.core.test.ts` › gives a value the colour of its rank among all, whatever the filters keep
- Past 8 values, the 7 largest over the whole slider keep a colour and the rest
  is one group, « Autres ».
Held by: `board-series.core.test.ts` › names the 7 largest past 8 values, and groups the others
- The scale is that of the highest position of the slider, so it stays still.
Held by: `board-series.core.test.ts` › keeps the scale of the highest position of the slider
- A cumulated value counts its successes anew and never adds values up, so a member
  active on two days counts once.
Held by: `board-series.core.test.ts` › counts a member active before once, because it never adds values up
- A member without a goal leaves the chart of a share of the goal.
Held by: `board-series.core.test.ts` › leaves out a member without a goal
- A component with a slider reads its last position until somebody moves it.
Held by: `board-reading.core.test.ts` › reads one position of its slider, the last one unless told

## Crossing

- Time keeps its own order on an axis, and named values go largest first over the
  whole slider, so a row never changes place while it moves.
Held by: `board-crossing.core.test.ts` › keeps time in its order, and puts the largest names first
- A pair its own slider has not reached is empty, never 0.
Held by: `board-crossing.core.test.ts` › leaves empty what its own slider has not reached, on either axis
- The scale is that of the highest position of the slider.
Held by: `board-crossing.core.test.ts` › keeps the scale of the highest position of the slider

## Bubble

- A value with no success at a position has no bubble there.
Held by: `board-bubbles.core.test.ts` › has no bubble for a value the slider has not reached
- A member without a goal has no bubble once any of the three measures is a share
  of the goal.
Held by: `board-bubbles.core.test.ts` › leaves out who has no goal when %s is a share of it

## Values

- The table under an enlarged component writes what its drawing shows. A value its
  slider has not reached is blank, never 0.
Held by: `board-values.core.test.ts` › gives bars of one colour a row each, blank past the slider
- Its rows go largest first at the position of the slider, « Autres » last. Time keeps
  its own order.
Held by: `board-values.core.test.ts` › puts first who is the largest at the position, and keeps time in its order
- Under a number or a light, each row is a position, in the order of its slider,
  never largest first.
Held by: `board-values.core.test.ts` › keeps a number in the order of its slider, whatever its values
- A share or a stacked bar worth nothing at a position has no row there, unless it is
  the one touched.
Held by: `board-values.core.test.ts` › leaves out of stacked bars who has no part at a position, unless touched
- « Autres » opens on each value it groups, so no value of a ring is lost.
Held by: `board-values.core.test.ts` › opens the others of the shares on each task they hold, the largest first

## Slider

- A slider with fewer than two positions does not show.
Held by: `board-slider.core.test.ts` › has nothing to slide without a slider, or over fewer than two stops
- A cell too low for the band of its slider writes the position beside its title. The
  size of the cell alone decides it, never the position.
Held by: `site/src/routes/BoardsPage.test.tsx` › writes the position beside the title in a tile too low for the band of its slider
- A slider that runs over something else goes back to its last position, and no longer
  plays.
Held by: `site/src/components/organisms/BoardComposer.test.tsx` › takes a slider back to its end, still, once it runs over something else
- A slider plays from its start once it is at its end, and stops once back there.
Held by: `site/src/components/molecules/slider-play.hook.test.tsx` › starts over from the last position, and stops once back there
- A slider stops playing when a finger takes it.
Held by: `site/src/components/molecules/slider-play.hook.test.tsx` › stops when a finger takes the slider or moves it
- A slider stops playing when its component leaves the page.
Held by: `site/src/components/molecules/slider-play.hook.test.tsx` › stops when the component leaves the page
