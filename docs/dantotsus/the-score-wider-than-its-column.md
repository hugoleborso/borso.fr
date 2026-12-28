---
date: 2026-12-27
introduced-at: implementation
detected-at: ci
severity: low
related-pr: none (commit a3d85571a, straight on a feature branch of Borsouvertures)
fix-commits: [self]
eradication-level: 2
eradication-paths: [packages/shared/styles/type-scale.css, scripts/check-stylesheet-contents.sh, scripts/check-tailwind-classes-generate.ts, apps/borsouvertures/site/src/components/atoms/TrainingFigure.tsx, scripts/screens/layout-scan.ts]
time-to-detect: days
tags: [borsouvertures, layout, css, visual-validation, ci]
zone: apps/borsouvertures/site/src/components/atoms/TrainingFigure.tsx
recurs: none (no entry covers a text of a fixed size in a column in proportion)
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

- The score touches « +70 »
  - It is 13 px wider than its column, more than the 12 px between two columns
    - The three columns share the screen, a third each, so they shrink with it
    - The letters do not shrink. ACTUAL 36 px on every screen, EXPECTED a size its column can hold

      ```tsx
      <dd className="text-4xl font-heading …">{value}</dd> // ❌ 36 px whatever the column
      ```

- Trigger: the old layout put back, then `pnpm screens borsouvertures --only '^words, perfect summary$'`

## Root cause of occurrence

*Thought columns in proportion are enough for a row to fit every screen, actually the text inside has a width of its own, and at a fixed size that width ignores the screen.*

« 10/10 » is 2.80 times its font size wide. At 36 px that is 101 px, and no column under 101 px can hold it.

What made the line easy to write is the scale itself. Every size of Tailwind is fixed, so `text-4xl` is the shortest thing to type and it holds only on the screen somebody looked at. Before this change the nine applications wrote 130 sizes of 20 px or more by hand, on top of the scale. Archipel, Mois des darons, Last Loop and Talos had each written their own code to fit a text in its room.

PR #622 kept the belief. It changed the columns again, only up to 360 px wide, and left the letters at 36 px. The phone on its side kept the defect.

## Detection failure causes

- **The walk of the screens:** it looked for a text that touches or is covered, and a text outside its box does neither until the neighbour is close.
- **Two first answers of this kaizen:** a setting of the browser, then a size fitted by hand to this one figure. Both repaired the place the defect showed. The operator refused each, and named the rule: proportions, held by a lint, in every application.

## Countermeasure

The figure takes its size from its column, with 36 px as the ceiling. The special columns of PR #622 are gone.

## Eradication

**Type:** DevX check (level 2). A check of each commit refuses a large text of a fixed size, on the nine applications, and the one scale they import makes the right line the short one.

**Reference:** the commit adding this file.

```css
/* packages/shared/styles/type-scale.css, imported by the nine tokens.css */
--text-4xl: min(2.25rem, 9.6vw);
@utility type-* { font-size: min(…rem, …vw); }
```

36 px on a screen of 375 is 9.6 % of its width. Below 375 px the letters shrink with the screen, and so do the columns, so a line that fits at 375 with a little room fits at 320. The margins and the gaps do not shrink, which costs about 3 % of a third of the screen (88 px in place of 90.5). They stay, because they also hold the 44 px a finger needs. At 320 px the old score, with nothing else changed, is 86 px in its column of 88. The 130 sizes written by hand became `type-<px>`, and each large token of an application is a share of the screen too, but for the concert ticket of Pragma, which the operator keeps as it is.

A column that does not follow the screen, as on a phone on its side, takes its size from its box: `@Blueprint atom-text-sized-by-its-box`.

**Proof it can fail:** the old line, planted again.

```text
TrainingFigure.tsx:21:text-[36px]  is a large text that keeps its size on every screen. Write type-<whole px>, or min(<size>, <px / 3.75>vw).
```

Behind them, a text wider than its box is now a defect of `pnpm screens`. With the old layout put back it answers here, with exact letters, where the old measure said `no defect`.

```text
wider than its box: text "10/10", 101 px in a box of 88 px
    words, perfect summary at 320x568, usual data
```

**Similar instances:** `pnpm screens` with the new measure on the nine applications, every data and size, without the banner and offline. One other case, in Talos: each date of the week view was 58 px wide in a box of 56, on every screen. Its box is now `w-[7ch]`, seven of its own letters.

Six large texts had a second, smaller size for a narrow phone, so the scale shrank them twice. A first check looked for the pair of sizes, and missed two that were written another way. No application keeps a size of letters for a narrow phone any more, small texts included, and the commit refuses one. That check asks Tailwind for the rule of each class, so it does not depend on how the class is written. The check of the fixed sizes also reads the `<style>` of a page, where two family pages of borso.fr hid three sizes.

The measure compared a text with its own box, which grows with it when it is centred. It now compares it with the row as well. That named three more, all at 320 px and all fixed. In Skull King, « +530 » is 41 px wide in a cell of 37 px. In Last Loop, a birth date and the button that picks a file leave their row.

**The browser of the checks.** Chromium rounds letters or not by the way it is started, and seven launches held three settings. `launchChromium` now holds one, and a lint rule refuses another. It makes two machines answer alike. It fixes no screen.
