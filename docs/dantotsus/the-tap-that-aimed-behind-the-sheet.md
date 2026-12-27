---
date: 2026-12-27
introduced-at: implementation
detected-at: qa
severity: low
related-pr: '#383'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/browser/first-visible.ts]
time-to-detect: days
tags: [visual-validation, agent-browser, touch, tooling, agents]
zone: scripts/browser/first-visible.ts
recurs: [the-touch-verdict-judged-the-label-not-the-chip]
---

# The tap that aimed behind the sheet

## User impact

`scripts/phone.sh touch` taps what an agent names, and exits 1 when the tap missed. On PR #604 it missed a choice that was plainly on screen.

| | Seen | Expected |
| --- | --- | --- |
| `touch 'text=Sans limite'`, the limit choice of a task open | « the whole target stayed covered, its centre by `<button … data-sheet-scrim>` », exit 1 | the choice is tapped, exit 0 |

Reproduced by this sweep on the seeded application.

## Causal chain

- The tap waited 5 seconds, then gave up on a covered target.
  - The target was a row of the list behind the sheet. A task without a limit says « Sans limite » there too.
    - The probe takes the first match of the document, and the list comes before the sheet.

      ```js
      const named = [...document.querySelectorAll('body *')].filter( // ❌ the page behind a modal is searched first
      ```

## Root cause of occurrence

*Thought a visible element can be tapped, actually `checkVisibility()` knows nothing of a modal, and everything outside the modal is inert.* (Machine)

[MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLDialogElement/showModal) on `showModal()`: « Elements inside the same document as the dialog, except the dialog and its descendants, become *inert* ».

## Detection failure causes

- **The tool's tests:** the search runs in the page, and no test drives a page.
- **The agent:** the message named the scrim, and a CSS selector passed, so the run went on.

## Countermeasure

A `text=` target is searched inside the last open modal when there is one.

## Eradication

**Type:** structural impossibility (level 1). With a modal open, a text target cannot be behind it.

**Reference:** the commit adding this file.

```diff
-      const named = [...document.querySelectorAll('body *')].filter(
+      const open = [...document.querySelectorAll(':modal')].at(-1) ?? document.body;
+      const named = [...open.querySelectorAll('*')].filter(
```

**Proof it can fail:** the same command on the same screen, before and after.

```
before: [touch-tap] the whole target stayed covered, its centre by <button … data-sheet-scrim="" …>
after:  "isRealTouch": true, "problems": []
```

**Similar instances:** `drag` and `swipe` read the same script. A CSS target still finds what is behind, because `touch body` is how a tap outside a sheet is made.
