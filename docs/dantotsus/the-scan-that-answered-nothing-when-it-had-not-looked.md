---
date: 2026-12-26
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#558'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/screen-fits.core.ts, scripts/hooks/checks/screen-fits.core.test.ts]
time-to-detect: days
tags: [meta, review, agents, hooks, visual-validation]
zone: scripts/hooks/checks/screen-fits.core.ts
recurs: [the-short-list-that-excused-a-scrolling-page, the-check-that-passed-on-an-empty-directory]
---

# The scan that answered "nothing" when it had not looked

## User impact

On PR #595 four agents fitted nine applications in a window of 375 by 540. The scan that says what scrolls told each of them that nothing did.

| | Seen | Expected |
| --- | --- | --- |
| Archipel, the seats of a new game, 635 px in 540 | `[]`, with the button "Ouvrir le salon" cut | the page and its overflow |
| Skull King, the ranking, 570 px in 540 | `[]` | the same |
| Borsouvertures, Coach, 572 px in 540 | `[]` | the same |
| Banana Rush, last cards and rules cut in a locked page | `[]` | the height the lock hides |

The heights are the ones each agent wrote in the friction log on 25 December, between 19:31 and 21:10. Each agent then measured by hand. No cut screen is known to have shipped through it.

## Causal chain

- The scan printed `[]` on a page 95 px too tall.
  - It returned before it measured anything.
    - The window was 540 px high, under the lowest phone that must hold a screen whole, which is 553.

      ```js
      if (innerWidth < 375 || innerHeight < 553) return '[]';
      ```

      - `[]` is also the answer for a page that fits, so the reader could not tell the two apart.
- On Banana Rush it would have stayed silent above the floor too.
  - `html` and `body` were locked with `overflow: hidden`, and `isLocked` skips a page that cannot scroll.
    - What a locked page hides under its last pixel is cut, and no line said so.

A page of one 700 px block, probed in this sweep, answered `[]` at 375 by 540 and reported 700 px in 553 at 375 by 553. Locked with `overflow: hidden`, the same page answered `[]` at both. The agent of Borsouvertures had blamed the list of three missions the scan subtracts. The floor alone is enough to explain its silence.

## Root cause of occurrence

*Thought an empty list of findings means "nothing to say", actually whoever reads it takes it for "I looked and it fits".*

The scan was written for a hook, where staying silent is right on a phone that may scroll. `screens.ts` and the agents then read the same answer as a verdict.

## Detection failure causes

- **Tests:** `says nothing on a phone held sideways` held the empty answer as the wanted one.
- **`screens.ts`:** it runs the scan only on the four screens that must fit, so it never met the floor.
- **Local:** the spec of PR #595 was drawn at 540, 13 px under the floor, and nothing told the agents the two did not agree.

## Countermeasure

Under the floor the scan answers `not judged, a window under 375x553 may scroll`. On a page locked by `overflow: hidden` that hides something, it answers `not judged, the page is locked with 147 px under the window`. The hook stays silent on both, because neither is a finding.

A first version listed the buttons a locked page puts under the window. The review of this sweep opened a menu on Pragma, which locks a sound page while it is open, and got seven false findings. A lock alone does not say whether it is a defect, so the scan names it and leaves the look to the reader.

## Eradication

**Type:** DevX check (level 2). For the height of a page, `[]` now means only that the scan looked and found nothing. A test holds each of the other answers.

**Reference:** the commit adding this file.

```diff
-  if (innerWidth < … || innerHeight < …) return '[]';
+  if (innerWidth < … || innerHeight < …) return 'not judged, a window under …x… may scroll';
```

**Proof it can fail:** the same scan on two planted pages, in Chromium.

```text
375x540 free page, text 700 not judged, a window under 375x553 may scroll
375x553 locked body, text 700 not judged, the page is locked with 147 px under the window
```

**Limit:** a cut inside a locked box that is not the page is not reported, and neither is a part cut on the right of a page locked in width, as every page of Pragma is. The visual validator lists what passes the right edge by a script of its own.

**Similar instances:** `grep -rn "return '\[\]'" scripts` finds no other. `screenshot-page-health`, the hook beside it, was silent on a blank tab for the same reason, and now names it.
