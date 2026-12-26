---
date: 2026-12-26
introduced-at: implementation
detected-at: production
severity: medium
related-pr: '#558'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/screenshot-page-health.core.ts, scripts/hooks/checks/screenshot-page-health.core.test.ts, apps/pragma/site/src/components/organisms/ConcertStage.tsx]
time-to-detect: days
tags: [pragma, ux, react, visual-validation, hooks]
zone: apps/pragma/site/src/components/organisms/ConcertStage.tsx
recurs: none (the earlier taps that failed landed on a mouse press or another tab, not under an invisible box)
---

# The way back under an empty row

## User impact

On a phone held sideways, a member who opened the gear of a concert on the stage could not leave by the arrow. It is the only way back the screen draws there.

| | Seen | Expected |
| --- | --- | --- |
| A tap on the arrow at 667 by 375 | nothing, the address stays `/sessions/<id>/gear` | the concert |

The visual check of this sweep measured it with a real touch and a mouse, on the branch and on `main`. The fault was in production since the merge of PR #558 on 24 December.

## Causal chain

- The tap did nothing.
  - It landed on the row of "Cables", "Names" and "Musicians", not on the arrow.
    - The row starts at the left edge and is transparent there. It has the `z-30` of the arrow and comes after it in the page, so it lies on top.
      - PR #558 made the row as wide as the stage, so that its buttons wrap and never meet the row below.

        ```diff
        -className="absolute top-2 right-2 z-30 flex gap-1.5"
        +className="relative z-30 flex flex-wrap justify-end gap-1.5 px-2 pt-2"
        ```

## Root cause of occurrence

*Thought the empty part of a row lets a tap through, actually a box takes every tap in its bounds, painted or not.*

Measured in Chromium: `document.elementFromPoint` answers the row on every point sampled in the disc of the arrow, at three sizes, although nothing is drawn there. With `pointer-events: none` on the row, the same tap reached the arrow.

## Detection failure causes

- **Component tests:** jsdom lays nothing out, so a click sent to the arrow always reaches it.
- **Visual validation:** ten runs on PR #595 compared the arrow's looks and its box, and both are right. No report shows a tap on it.
- **The page check:** it runs after each screenshot, and read images and errors only.

## Countermeasure

The row lets taps through, and its buttons take theirs. A tap at the arrow on the built site now leads to `/sessions/<id>`.

## Eradication

**Type:** DevX check (level 2). After each typed screenshot, the page check asks what lies on the middle of every link and button in sight. It reports one covered by a box with nothing painted. A painted panel, a bar pinned to the window, the backdrop of a menu and another control are left out, because each covers on purpose. A button its own list has scrolled out of sight is left out too, after a review met it on Pragma's order page.

**Reference:** the commit adding this file.

```diff
-className="relative z-30 flex flex-wrap justify-end gap-1.5 px-2 pt-2"
+className="pointer-events-none relative z-30 flex flex-wrap justify-end gap-1.5 px-2 pt-2 *:pointer-events-auto"
```

**Proof it can fail:** on the built gear page at 667 by 375, with the old class put back:

```text
gear fixed []
gear as on main ["nobody can tap \"Concert · Sat, Jan 2, 2027 · Le Petit Ba\", which a div with no background covers"]
```

**Similar instances:** the same check over 134 states of Pragma and Archipel reports no other. They are 32 pages, one of them a line-up of 25 songs, at three sizes, then scrolled halfway, and with a menu open where one exists.

**Limit:** it sees the screens somebody shoots. A cover with a background is not reported. A drawing with none is, and it hides the button as well. An `absolute` button placed outside the box that would clip it is not asked about. A `fixed` button that a transformed box clips is named wrongly, and a search of the applications found none.
