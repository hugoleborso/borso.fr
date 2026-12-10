# Invariants of borso-fr, in `site/src/art/mondrian`

The rules the terms of [the vocabulary](../../../../VOCABULARY.md) hold in this folder,
and the tests that hold them. A `Held by` path is relative to `apps/borso-fr/`.

## Animation mode

- For a reader who asked for less motion, no mode moves the rectangles.

Held by: `site/src/art/mondrian/animation.core.test.ts` › leaves the rectangles alone in %s when the reader asked for less motion

- Each rectangle's entry bloom waits by its position, offset by its identity,
  so the same rectangle always blooms at the same moment.

Held by: `site/src/art/mondrian/animation.core.test.ts` › staggers later rectangles more than earlier ones
Held by: `site/src/art/mondrian/animation.core.test.ts` › gives the same rectangle the same delay every time
Held by: `site/src/art/mondrian/animation.core.test.ts` › separates two rectangles at the same position by their identifier

## Cascade

- The cascade never runs for a reader who asked for less motion.

Held by: `site/src/art/mondrian/animation.core.test.ts` › does not cascade when the reader asked for less motion

## Composition

- A seed and a rectangle count always paint the same picture.

Held by: `site/src/art/mondrian/painting.utils.test.ts` › is deterministic for a given seed + complexity pair
Held by: `site/src/art/mondrian/painting.utils.test.ts` › paints the same canvas the seed has always painted

- The seed and the palette live in the address, so a shared link reopens the
  same composition.

Held by: `site/src/art/mondrian/url-state.utils.test.ts` › round-trips through readUrlState for valid inputs

- The space bar composes anew, except while the reader types in a field.

Held by: `site/src/art/mondrian/keyboard.utils.test.ts` › returns true for a Space keydown on the document body
Held by: `site/src/art/mondrian/keyboard.utils.test.ts` › returns false when typing inside an <input>
Held by: `site/src/art/mondrian/keyboard.utils.test.ts` › returns false when typing inside a <textarea>

## Palette

- A preset repeats a colour to weight it in the draw, and its swatch row still
  shows each colour once.

Held by: `site/src/art/mondrian/palettes.utils.test.ts` › drops the repeated fill a preset uses to weight a colour

- Only the first fill matching the paper counts as the neutral, so a repeat of
  that colour still paints as a colour.

Held by: `site/src/art/mondrian/painting.utils.test.ts` › holds back the first fill matching the paper and keeps the repeat as a colour

## Rectangle

- The rectangles tile the whole frame, with no gap and no overlap.

Held by: `site/src/art/mondrian/painting.utils.test.ts` › produces non-overlapping rectangles tiling the unit square

- No cut leaves a side below a minimum, so the drawing ends even when the
  requested count cannot be reached.

Held by: `site/src/art/mondrian/painting.utils.test.ts` › stops when the canvas has no rectangle left to cut, however high the complexity
Held by: `site/src/art/mondrian/painting.utils.test.ts` › leaves no rectangle smaller than the minimum dimension, however high the complexity

- Colouring never moves or resizes a rectangle.

Held by: `site/src/art/mondrian/painting.utils.test.ts` › keeps every rect of the layout, geometry untouched

## Seed

- A seed in the address is at most eight hexadecimal digits. A visit with no
  seed draws a fresh one.

Held by: `site/src/art/mondrian/url-state.utils.test.ts` › rejects a ninth digit, which no 32-bit seed can use
Held by: `site/src/art/mondrian/url-state.utils.test.ts` › rejects digits outside the hexadecimal alphabet
Held by: `site/src/art/mondrian/url-state.utils.test.ts` › returns a fresh seed and the default palette when the search is empty

## Title

- A title is drawn from the seed and names the colour covering the most area,
  never the paper or the line.

Held by: `site/src/art/mondrian/titles.utils.test.ts` › is deterministic for a fixed seed + palette + rects
Held by: `site/src/art/mondrian/titles.utils.test.ts` › skips the neutral background even when it is the largest fill
Held by: `site/src/art/mondrian/titles.utils.test.ts` › skips the line colour even when it is dominant, whatever case its hex is written in

- An adjective always agrees with the gender of its noun, so a French title
  never comes out ungrammatical.

Held by: `site/src/art/mondrian/titles.utils.test.ts` › agrees every adjective with the gender of every noun
