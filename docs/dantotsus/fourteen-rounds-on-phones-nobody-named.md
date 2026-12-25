---
date: 2026-12-25
introduced-at: conception
detected-at: review
severity: high
related-pr: '#558'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/screen-fits.core.ts, scripts/browser/screens.ts, .claude/agents/visual-validator.md]
time-to-detect: days
tags: [meta, review, agents, cost, self-improvement-loop]
zone: .claude/agents/visual-validator.md
weak-point: prose-stands-in-for-a-check
recurs: [one-hundred-and-twenty-three-reports-for-one-rule, the-screen-sizes-that-never-held-the-next-one]
---

# Fourteen rounds on phones nobody named

## User impact

The session of PR #582 cost $844.69 (`get_session`, session still running), against a target of $150. It is the second one in a row, after $901.91 for PR #558.

| | Seen | Expected |
| --- | --- | --- |
| Validation reports of Pragma's three specs | 90 (28, 15 and 47) | one full run and a few rechecks for each |
| Visual rounds after the test data was fixed, from 24 December 05:06 | 14 | the end of the search |
| Failing rows in those rounds | 91, of which 48 name a screen smaller than 375 x 667 | none on a size nobody asked for |

The reports were counted with `git diff --diff-filter=A` on the merge. The 48 rows were matched by a pattern on the size they quote, so the number is close and not exact.

## Causal chain

- The checks ran 14 more rounds after PR #558's fix.
  - Why? Each round found new failures.
    - Why, with the data fixed? The data no longer moved, and the screens did. The rows name 320 x 568, 375 x 553, 568 x 320, then 732 to 738 px high.
      - Why did that fail the report? A defect seen is a FAIL, on any size the validator picks.
        - Why did each fix open the next? The fix wrote a rule for that height, and the spec gained it as a promise. Behaviour 33 of `screens-fit` now names nine heights. The next round checked each of them.

## Root cause of occurrence

*Thought fixing the test data bounds the search, actually the window is one more input the tester picks, and nothing names the smallest phone an application must hold.*

`docs/standards/05-frontend-architecture.md` says a screen fits "at 375 by 667 pixels and at 1280 by 720", and nothing on smaller ones. The validator's definition asks, on a scene, for "each height from 550 to 960 px in steps of 20".

## Detection failure causes

- **The previous entry:** its limit says "nothing has measured yet how many this leaves". This is that measure.
- **Hooks:** none reads the size a row was judged at.

## Countermeasure

The first proposal was one smallest phone, 375 x 667. The operator asked « Est-ce qu'il faut pas juste tester plusieurs écrans ? ». That size is the whole screen of an iPhone SE, and Safari's bars leave about 553 px of it. Nine of the 31 `ScreenPlacementBreach` events of Pragma, read in Sentry, show 651 px of height for an iPhone in Safari, 703 to 767 for Android and 802 to 848 for an installed app. Their widths are not recorded.

He chose six screens on 2026-12-25. Four must hold a screen whole: 375 x 553, 390 x 650, 412 x 720 and 1280 x 720. On 320 x 568 and 667 x 375 the page may scroll, as long as every part can be reached.

## Eradication

**Type:** DevX check (level 2). The six sizes sit once, in `SCREENS`. `screen-fits` reads them to judge a screenshot, and `scripts/browser/screens.ts` shoots a page on all six, so whoever writes the screen runs the validator's check first. The validator's definition allows no other size.

**Reference:** the commit adding this file.

```diff
-  if (innerWidth < 375 || innerHeight < 667) return '[]';
+  if (innerWidth < ${String(LEAST_WIDTH)} || innerHeight < ${String(LEAST_HEIGHT)}) return '[]';
```

**Proof it can fail:** `screens.ts` run on Pragma's production build in this session printed "the page scrolls down: 618 px in 553 px, 134 px of it one list" for the home page at 375 x 553, and `fits` on the three other screens. The catalogue and the tasks fit on all four.

**Limit:** no hook stops a validator from trying a seventh size. A defect on another size can reach production, which the operator accepted. 375 x 553 is stricter than the rule before, and screens that scroll there are brought in line when a change touches them.

**Similar instances:** PRs #552 and #557 took 18 rounds between them on the same question, as the validator's definition records.
