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
| Banana Rush, last cards and rules cut in a locked page | `[]` | the control nobody can reach |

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

Under the floor the scan answers `not judged, a window under 375x553 may scroll`. In a page locked by `overflow: hidden`, it lists each visible control that ends under the window and that no scroller brings back. The hook still says nothing under the floor, because that sentence is not a finding.

## Eradication

**Type:** DevX check (level 2). The scan has three answers for three facts, and a test holds each of them.

**Reference:** the commit adding this file.

```diff
-  if (innerWidth < … || innerHeight < …) return '[]';
+  if (innerWidth < … || innerHeight < …) return 'not judged, a window under …x… may scroll';
```

**Proof it can fail:** the same scan on two planted pages, in Chromium.

```text
375x540 free page, text 700 not judged, a window under 375x553 may scroll
375x553 locked body, button at 700 ["button \"Open\" is out of reach: it ends at 701 px in a locked page of 553 px"]
```

On the built sites it reports nothing on 20 screens of Pragma, 8 of Archipel and the home pages of Borsouvertures and borso-fr, each at 375 by 553 and 1280 by 720. The last two lock their page.

**Limit:** a cut text with no control is not reported, and neither is a cut inside a locked box that is not the page.

**Similar instances:** `grep -rn "return '\[\]'" scripts` finds no other. `screenshot-page-health`, the hook beside it, was silent on a blank tab for the same reason, and now names it.
