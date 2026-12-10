# Invariants of borso-fr, in `site/src/art/mondrian`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/borso-fr/`.

## Animation mode

- For a reader who asked for less motion, no mode moves the rectangles.

Held by: `animation.core.test.ts` › leaves the rectangles alone in %s when the reader asked for less motion

- A rectangle's entry bloom waits longer the later its position.

Held by: `animation.core.test.ts` › staggers later rectangles more than earlier ones

- Two rectangles at the same position bloom at different moments, told apart
  by their identity.

Held by: `animation.core.test.ts` › separates two rectangles at the same position by their identifier

- The same rectangle always blooms at the same moment.

Held by: `animation.core.test.ts` › gives the same rectangle the same delay every time

## Cascade

- The cascade never runs for a reader who asked for less motion.

Held by: `animation.core.test.ts` › does not cascade when the reader asked for less motion

## Composition

- A seed and a rectangle count always paint the same picture.

Held by: `painting.utils.test.ts` › paints the same canvas the seed has always painted

- The seed and the palette live in the address, so a shared link reopens the
  same composition.

Held by: `url-state.utils.test.ts` › round-trips through readUrlState for valid inputs

- The space bar composes anew.

Held by: `keyboard.utils.test.ts` › returns true for a Space keydown on the document body

- The space bar does not compose while the reader types in a field.

Held by: `keyboard.utils.test.ts` › returns false when typing inside an <input>

## Palette

- A preset repeats a colour to weight it in the draw, and its swatch row still
  shows each colour once.

Held by: `palettes.utils.test.ts` › drops the repeated fill a preset uses to weight a colour

- Only the first fill matching the paper counts as the neutral, so a repeat of
  that colour still paints as a colour.

Held by: `painting.utils.test.ts` › holds back the first fill matching the paper and keeps the repeat as a colour

## Rectangle

- The rectangles tile the whole frame, with no gap and no overlap.

Held by: `painting.utils.test.ts` › produces non-overlapping rectangles tiling the unit square

- No cut leaves a side below a minimum.

Held by: `painting.utils.test.ts` › leaves no rectangle smaller than the minimum dimension, however high the complexity

- The drawing ends even when the requested count of rectangles cannot be
  reached.

Held by: `painting.utils.test.ts` › stops when the canvas has no rectangle left to cut, however high the complexity

- Colouring never moves or resizes a rectangle.

Held by: `painting.utils.test.ts` › keeps every rect of the layout, geometry untouched

## Seed

- A seed in the address is at most eight digits long.

Held by: `url-state.utils.test.ts` › rejects a ninth digit, which no 32-bit seed can use

- A seed in the address holds hexadecimal digits only.

Held by: `url-state.utils.test.ts` › rejects digits outside the hexadecimal alphabet

- A visit with no seed in the address draws a fresh one.

Held by: `url-state.utils.test.ts` › returns a fresh seed and the default palette when the search is empty

## Title

- A title is drawn from the seed, so one seed always gives the same title.

Held by: `titles.utils.test.ts` › is deterministic for a fixed seed + palette + rects

- A title never names the paper colour, even when the paper covers the most
  area.

Held by: `titles.utils.test.ts` › skips the neutral background even when it is the largest fill

- A title never names the line colour, even when the line covers the most
  area.

Held by: `titles.utils.test.ts` › skips the line colour even when it is dominant, whatever case its hex is written in

- An adjective always agrees with the gender of its noun, so a French title
  never comes out ungrammatical.

Held by: `titles.utils.test.ts` › agrees every adjective with the gender of every noun
