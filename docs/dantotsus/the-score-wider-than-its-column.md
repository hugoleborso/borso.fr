---
date: 2026-12-27
introduced-at: implementation
detected-at: ci
severity: low
related-pr: none (commit a3d85571a, straight on a feature branch of Borsouvertures)
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/borsouvertures/site/src/components/atoms/TrainingFigure.tsx, apps/borsouvertures/site/src/styles/tokens.css, scripts/screens/layout-scan.ts]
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

*Thought columns in proportion are enough for a row to fit every screen, actually the text inside has a width of its own, and at a fixed size that width ignores the column.*

« 10/10 » is 2.80 times its font size wide. At 36 px that is 101 px, and no column under 101 px can hold it.

PR #622 kept the belief. It changed the columns again, only up to 360 px wide, and left the letters at 36 px. The phone on its side kept the defect.

## Detection failure causes

- **The walk of the screens:** it looked for a text that touches or is covered, and a text outside its box does neither until the neighbour is close.
- **The first analysis of the kaizen:** its method asked to measure a defect a user saw, and said nothing of one a check named. It asked why CI was red and the session's machine green, and answered with the way Chromium rounds letters. That rounding adds 2 px, and it only made visible an overflow of 13 px present on both. The machine that was green had been taken for the standard. The operator found it by asking whether sizes should not be proportions.

## Countermeasure

The letters take their size from the column, with 36 px as the ceiling. The special columns of PR #622 are gone.

## Eradication

**Type:** structural impossibility (level 1) for this figure, whose size is now a share of its box.

**Reference:** the commit adding this file.

```diff
-    <div className="flex flex-col-reverse justify-end min-w-0">
+    <div className="@container flex flex-col-reverse justify-end min-w-0">
-      <dd className="text-4xl font-heading …">{value}</dd>
+      <dd className="text-figure font-heading …">{value}</dd>

+  --text-figure: min(2.25rem, 33cqi);
```

33 % of the column times 2.9, the widest score of two numbers, is 96 % of the column on every screen. `@Blueprint atom-text-sized-by-its-box` is what the next one copies.

**Proof it can fail:** the guard behind it, a text wider than its box, is now a defect of `pnpm screens`. With the old layout put back it answers here, with exact letters, where the old measure said `no defect`.

```text
wider than its box: text "10/10", 101 px in a box of 88 px
    words, perfect summary at 320x568, usual data
```

**Similar instances:** `pnpm screens` with the new measure on the nine applications, every data and size, without the banner and offline. One other case, in Talos: each date of the week view was 58 px wide in a box of 56, on every screen. Its box is now `w-[7ch]`, seven of its own letters.

**The browser of the checks.** Chromium rounds letters or not by the way it is started, and seven launches held three settings. `launchChromium` now holds one, and a lint rule refuses another. It makes two machines answer alike. It fixes no screen.
