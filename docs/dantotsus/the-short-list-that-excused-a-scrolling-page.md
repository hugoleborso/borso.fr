---
date: 2026-12-25
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#558'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/screen-fits.core.ts, scripts/hooks/checks/screen-fits.core.test.ts]
time-to-detect: hours
tags: [frontend, hooks, gates, mobile]
zone: scripts/hooks/checks/screen-fits.core.ts
weak-point: gate-measures-nothing
recurs: none (the first entry on what this scan excuses)
---

# The short list that excused a scrolling page

## User impact

The scan of `screen-fits` runs after each screenshot. On PR #582 it said nothing about two pages of Pragma that scrolled, and it reported a scroll the specs allow.

| | Seen | Expected |
| --- | --- | --- |
| The chords of a song at 375 x 667, 676 px of page | nothing | a report |
| The sketch page at 375 x 667, 6 px too tall | nothing | a report |
| A phone held sideways, or 320 px wide | "a validation row FAILs" | nothing, because the rule names 375 x 667 and 1280 x 720 |

The first three lines come from the friction log (24 December 18:29, 25 December 05:59 and 05:06).

## Causal chain

- A page 9 px too tall passed.
  - Why? The scan subtracts the height of the tallest list from the page, and passes when the rest fits.
    - Why does that pass here? Any list taller than the overflow is enough. Two rows of 58 px excuse a page 9 px too tall, whatever else is stacked on it.
- A phone held sideways was reported.
  - Why? The scan never read the size of the window.

## Root cause of occurrence

*Thought a page that fits without its list scrolls because of the list, actually a small overflow is smaller than almost any list, so the test passes whatever caused it.*

`docs/standards/05-frontend-architecture.md` allows a scroll "through one list of the same elements", such as songs or runners, and not a short list among other sections.

## Detection failure causes

- **Tests:** each used a list of thousands of pixels, or of one row.
- **Sweeps:** PR #558's saw 18 such lines and left them to a strategy the operator had asked for.

## Countermeasure

None apart from the eradication.

## Eradication

**Type:** DevX check (level 2). A list excuses the scroll only when it fills half the window or more. On a window smaller than the screens that must fit, the scan says nothing.

**Reference:** the commit adding this file.

```diff
-    if (content - rows <= view) return [];
+    if (content - rows <= view && rows * 2 >= view) return [];
```

**Proof it can fail:** a page of 676 px holding a title and a list of two rows, shot at 375 x 667 in this session, printed "the page scrolls down: 676 px in 667 px, 116 px of it one list".

**Limit:** half is a choice, not a measure. A page cut by `overflow: hidden` is still not reported.

**Similar instances:** none. `screen-fits` is the only scan that excuses a list.
