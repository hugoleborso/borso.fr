# Dantotsu review, 2026-12-28

Entries: 1. PASS: 0. DIG: 0. REWORK: 1.

## the-score-wider-than-its-column: REWORK

- **Method:** The chain descends by dated, measured events, but "Nothing tied that width to the letters" is a missing solution placed as a chain point; the root cause already says it, so delete it. The trigger replays only the 667 x 375 row: at 320 px `type-scale.css` already brings `text-4xl` to 30.7 px, so the score is about 86 px in 88 (computed) with or without the script, and the Countermeasure must credit the scale there. "This kaizen: four answers came before" is the story of the fix, not a layer that missed the defect, so take it out of the detection causes.
- **Depth:** It reaches a Machine cause and I found no deeper one: font token, size class and column class sit in three files, and `20f09637b` widened the letters without touching `TrainingFigure.tsx`. At `a3d85571a` the heading font was the Helvetica/Arial stack, which supports "fits that day only". `b0fdb01e1` does add `sideways:grid-cols-[2fr_3fr]`, and row I7 of the 26 December visual round does ask about scroll alone.
- **Better solution:** Measuring the text is the right family, but "cannot stay wider than its box, whatever its author writes" is false in the seven cases below, so the eradication is not level 1 as written. In `fitted-text.setup.ts`, look for a meant overflow only on the text and its measured boxes, climb the boxes up to the first one that clips or scrolls, and look for new large texts again when a class changes or the window resizes. A scratch copy with these three changes held five of the seven; the 50 % floor and height remain, so state them as limits and set the level to what is then true.
