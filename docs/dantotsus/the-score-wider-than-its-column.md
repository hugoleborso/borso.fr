---
date: 2026-12-28
introduced-at: implementation
detected-at: ci
severity: low
related-pr: none (commits 20f09637b and b0fdb01e1, straight on a feature branch of Borsouvertures)
fix-commits: [self]
eradication-level: 1
eradication-paths: [packages/shared/fitted-text/fitted-text.setup.ts, packages/shared/fitted-text/fitted-text.core.ts, packages/shared/styles/type-scale.css, scripts/gates/stylesheet-contents.gate.ts]
time-to-detect: days
tags: [borsouvertures, layout, css, visual-validation, ci]
zone: apps/borsouvertures/site/src/components/atoms/TrainingFigure.tsx
recurs: none (no entry covers a text and a column set apart)
---

# Borsouvertures: the score « 10/10 » is 101 px wide instead of the 88 px of its column

## User impact

At the end of a perfect session, the score left its column and ran into the next figure. Widths measured in Chromium with `getBoundingClientRect`, in the font of the site.

| Screen | Seen | Expected |
| --- | --- | --- |
| 320 x 568, before PR #622 | the score is 101 px wide, its column 88 px, and it ends against « +70 » | the score inside its column |
| 667 x 375, a phone on its side, still so after PR #622 | 101 px in 90 px | the same |

Nobody reported it. CI named it on the first run of PR #622: `covered: text "10/10", 1 of 3 points, by span "+70"`.

## Causal chain

Two paths lead to it, one per screen. Each line is caused by the one under it.

**A phone on its side, 667 x 375**

- The score leaves its column. ACTUAL 101 px, EXPECTED at most 90
  - The column went from 163 to 90 px and the size of the score did not follow. ACTUAL 36 px, EXPECTED at most 32. ❌ `b0fdb01e1`, 26 December, sets this screen in two parts, `sideways:grid-cols-[2fr_3fr]`, and never touches `TrainingFigure.tsx`
    - The size is written by hand, and nothing ties it to the column (Machine)

    ```tsx
    <dd className="text-4xl font-heading …">{value}</dd> // 36 px, whatever the column
    ```

**A small phone, 320 x 568, before PR #622**

- The score leaves its column. ACTUAL 101 px, EXPECTED at most 88
  - The font became wider and the size of the score did not follow. ACTUAL 36 px, EXPECTED at most 31. ❌ `20f09637b` gives the heading Caprasimo 77 minutes after `a3d85571a` writes the line, and « 10/10 » goes from 84.7 to 100.9 px. It never touches `TrainingFigure.tsx`
    - The same size written by hand, and nothing ties it to the font (Machine)

PR #622 (`cc712c2d7`) then moved the columns up to 360 px wide only, so the first path stayed online.

- Trigger: the call of `keepLargeTextInItsBox` taken out of `apps/borsouvertures/site/src/main.tsx`, then `pnpm screens borsouvertures --only '^words, perfect summary$'`, which shows the row at 667 x 375. The row at 320 needs the merge before PR #622 too

## Root cause of occurrence

*Thought a size and a column that fit together stay together, actually each is set alone, so a new font, a new grid or a longer text breaks the pair without touching it.* (Machine)

Replayed: the same line, `text-4xl`, holds « 10/10 » in 84.7 px in Arial and 100.9 px in Caprasimo. The site has four looks, each with a font of its own, so no size written in a class can be right for all.

## Detection failure causes

- **The walk of the screens:** it looked for a text that touches or is covered, and a text outside its box does neither until the neighbour is close.
- **The visual round of 26 December:** it looked at this summary at 667 x 375 and passed it. Its row asked about scroll alone.
- **The check « wider than its box »:** it reads the block of a text and one row above, so a text whose parents all grew with it passes. It now reads each box up to the first that cuts.

## Options

Each ran in Chromium on « 10/10 », « 100/100 », « +1 270 » and « 1 234 567 » in the font of the site, on 320, 375, 667 and 1280 px, then with the font late, a box that narrows alone and a text that grows.

| Option | Seen at | Result |
| --- | --- | --- |
| Leave it | ours | leaves its column on three screens of four, by 10 to 81 px |
| A share of the screen | [Shopify Horizon, for its titles of 48 px or more](https://github.com/Shopify/horizon/blob/main/snippets/theme-styles-variables.liquid), [WordPress](https://make.wordpress.org/core/2022/10/03/fluid-font-sizes-in-wordpress-6-1/) | leaves it on the same three. Good for titles, blind to a column |
| A share of the box, 34 % | ours | holds « 10/10 », fails the three longer texts |
| A size from the number of letters | ours | holds everywhere with this font. Another font changes the width of a letter, which is the cause itself |
| Wrap the text | [Shopify Horizon, for every paragraph and title](https://github.com/Shopify/horizon/blob/main/assets/base.css) | cuts a score in two lines |
| `text-fit` of CSS | [Chrome 150](https://developer.chrome.com/blog/new-in-chrome-150) | holds everywhere, and [neither Safari nor Firefox has it](https://web-platform-dx.github.io/web-features-explorer/features/text-fit/) |
| `fitty`, a library | [npm](https://www.npmjs.com/package/fitty) | fails when the box narrows alone, since it listens to the window. A late font needs a call of ours |
| Measure the text and its box | [Shopify Horizon, for its giant text](https://github.com/Shopify/horizon/blob/main/assets/jumbo-text.js), [WordPress 6.9](https://make.wordpress.org/core/wordpress-6-9-field-guide/) | holds everywhere, whatever the font. **Chosen** |

## Countermeasure

`TrainingFigure.tsx` is back to its first line, `text-4xl`, with nothing added. `keepLargeTextInItsBox` holds it, and the special columns of PR #622 are gone. At 320 px the scale of `type-scale.css` already brings the score to 30.7 px, which fits, and the script does the rest sideways. The walk of the summary is clean on the six sizes.

Replayed on 28 December on `main` and on the branch, at 667 x 375:

| | `main` | Branch |
| --- | --- | --- |
| Width of the score | 100.9 px | 89.6 px |
| Width of its column | 89.6 px | 89.6 px |
| Room before « +70 » | 0.7 px | 12 px |

## Eradication

**Type:** structural impossibility (level 1) for the width of a text of 17 px or more, in any application, whatever its author writes. Shopify measures one component and WordPress one option of a block. Measuring every large text is ours, so its edge cases have no precedent.

It stops at these limits, and `pnpm screens` names what passes them:

- half of the size, so a text twice too long still leaves its box
- the height: a text on two lines can leave a box one line high
- a text placed apart (`absolute`, `fixed`) is held by its own box alone, which can grow with it
- a tilted text, which reads wider than its box once turned
- a text that scrolls sideways, ends in dots, sits in a field or a drawing, or has a size its page computes

**Reference:** the commit adding this file.

```ts
// packages/shared/fitted-text/fitted-text.setup.ts, called by the nine main.tsx
const share = computeShare(readInk(element), layRooms(boxes.map(readHolder))); // 1 when it fits
element.style.fontSize = shrink(fontSize, already, share).fontSize;
```

It measures again when the text, the font, the look, a class, the screen or the box changes, before the paint for a new text. The boxes are every parent up to the first that cuts or scrolls. The pages of borso.fr in plain HTML have no `main.tsx`, so they keep the share of the screen alone.

The scale of `type-scale.css` stays for titles, as at Shopify and WordPress, and the commit refuses a large size out of it.

**Proof it can fail:** an application without the call.

```text
[stylesheet-contents] FAIL apps/demo/site/src/main.tsx never calls keepLargeTextInItsBox(), so its large texts can leave their box
```

Each of its triggers was taken out in turn, and a test of `fitted-text.browser.test.ts` failed each time: the text, the box, the row, the font, the look. A second review then planted seven texts that left their box. Three rules were missing, a list that scrolls down, two rows, and a text that a class or a turned phone makes large, and each has its test. A code review planted four more, a neighbour that arrives or grows, a word inside that grows, and a text that arrives inside a shrunk one. Each has its test too.

**Similar instances:** every screen of the nine walks at 320 x 568, 375 x 553 and 667 x 375, 657 285 texts read. Three stick out and are shrunk: « 10/10 » from 36 px to 32 on a phone on its side, « Bon entraînement » from 30.7 to 30.5 at 320 px, and « +9 » on a chord of Pragma to 17.6. The names and the boards of Mois des darons keep the sizes that application computes.

Smaller texts are outside of it: a date of Talos, « +530 » in Skull King, a birth date in Last Loop. `pnpm screens` names a text wider than its box, and those were fixed one by one.
