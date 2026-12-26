---
date: 2026-12-26
introduced-at: implementation
detected-at: qa
severity: low
related-pr: '#584'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/browser/screens.ts]
time-to-detect: hours
tags: [visual-validation, agent-browser, tooling, agents]
zone: scripts/browser/screens.ts
recurs: [the-tap-that-left-the-phone-at-desktop-width, the-tap-that-borrowed-a-viewport-it-could-not-keep]
---

# The shots that kept another phone's notch

## User impact

The operator saw nothing. Three visual runs of PR #596 logged five times a page drawn for another phone than the one asked for.

| Asked | Seen | Logged |
| --- | --- | --- |
| *Goal reached* at 667 x 375 | the notch and home indicator of an upright phone, and the flame label on the button | 15:00 |
| *Summary* at 667 x 375 | upright insets | 14:29 |
| 375 x 553 after `screens.ts` | an image 375 px wide of a page laid out for 667 x 375 | 15:24 |

Each validator found it by looking again. A shot nobody doubts would have been a false FAIL, or a false PASS.

## Causal chain

- `screens.ts` shot the goal screen sideways with an upright phone's insets, and printed nothing about them.
  - Why? A script had set the insets before, over the browser's debugging port, to test the notch.
    - Why were they still there? They stay after the script ends. With 47 and 34 px set by a script that had exited, the page still read `47px 0px 34px` (measured in this sweep).
      - Why did `screens.ts` not see them? It sets the size, waits and shoots.

        ```ts
        browse('set', 'viewport', String(width), String(height));
        await pause(SETTLE_MILLISECONDS);
        browse('screenshot', …); // ❌ whatever the page was laid out at
        ```

## Root cause of occurrence

*Thought what a script overrides in the browser ends with the script, actually the safe-area insets stay until the browser session closes.* (Material)

`docs/knowledge/real-touch-gestures-over-cdp.md` said it: « Overrides end with the CDP session that set them ». That was measured on the touch emulation and the size, never on the insets.

## Detection failure causes

- **`screens.ts`:** it reads what scrolls, and an inset scrolls nothing.
- **`screen-fits`:** the same scan, for the same reason.

## Countermeasure

Close the `agent-browser` session and open the page again. The insets are gone (measured).

## Eradication

**Type:** DevX check (level 2). `screens.ts` reads the size and the insets the page is laid out at, and stops when they are not the ones it asked for.

**Reference:** the commit adding this file.

```diff
+  const layout = browse('eval', PAGE_LAYOUT);
+  if (layout !== `"${size} with insets of 0px"`)
+    throw new Error(…);
```

**Proof it can fail:** on a page with 47 and 34 px left by a finished script.

```
Error: asked for 375x553 with no inset, and the page is laid out at "375x553 with insets of 47px 0px 34px". Another script changed this browser, and its insets stay after it ends: close the session and open the page again
```

The previous copy printed six lines of « scrolls nowhere » and « may scroll » on a browser in that state.

**What stays possible:** a validator's own script still shoots what it likes. The size of 15:24 was not reproduced here.

**Similar instances:** `grep -rn "agent-browser.*screenshot\|'screenshot'" scripts`. `scripts/phone.sh` checks its width after each gesture.
