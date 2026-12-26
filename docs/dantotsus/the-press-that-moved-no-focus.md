---
date: 2026-12-26
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#552'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/borsouvertures/site/src/routes/trainer-page.test-utils.tsx]
time-to-detect: days
tags: [testing, frontend, accessibility, borsouvertures]
zone: apps/borsouvertures/site/src/routes/trainer-page.test-utils.tsx
recurs: none (no entry covers a test helper that skips part of a press)
---

# The press that moved no focus

## User impact

None reached production. PR #596 broke the Page Down key on a computer after a click on a tab, and the test written for the fix passed without the fix.

| | Seen | Expected |
| --- | --- | --- |
| The fix deleted, the 5 tests of the file run | 5 pass | 1 fails |
| The same page in a browser, a tab clicked, Page Down pressed | the list stays at 0 | 630 px down |

The reviewer measured the first row (`technical-validation-2026-12-26-1330.md`, D01), the visual validator the second (`visual-validation-2026-12-26-1300.md`, D1).

## Causal chain

- The second code review said FAIL on a test that could not fail.
  - Why? The test pressed *Games*, then read which element holds the focus. The focus had not moved, so it was still where the page had put it at the start.
    - Why had it not moved? The page's shared helper pressed with the element's own method.

      ```ts
      await act(() => {
        button.click(); // ❌ fires click, and nothing a mouse press does before it
        return Promise.resolve();
      });
      ```

      - The same file already used `userEvent.click` two tests below. The helper's name, `pressButton`, says a press.

## Root cause of occurrence

*Thought `button.click()` in a test is a press, actually it fires the `click` event alone, and the focus moves on the mouse down before it.* (Material)

[MDN](https://developer.mozilla.org/en-US/docs/Web/API/HTMLElement/click): « When called on an element, the element's click event is fired ». In the installed `@testing-library/user-event`, `dist/esm/system/pointer/mouse.js` calls `focusElement(target)` on the mouse down.

## Detection failure causes

- **Local validation:** the test was not run with the fix removed.
- **Mutation:** the shell is a component, and Stryker grades the `.core`, `.utils`, `.adapter` and `.hook` files.
- **First code review:** the test did not exist yet.

## Countermeasure

`724db00f5`, in PR #596, pressed that one tab with `userEvent.click`.

## Eradication

**Type:** structural impossibility (level 1) for the tests of this page. The helper is the way they press, and it now presses.

**Reference:** the commit adding this file.

```diff
-  const button = screen.getByRole('button', { name });
-  await act(() => {
-    button.click();
-    return Promise.resolve();
-  });
+  await act(() => userEvent.click(screen.getByRole('button', { name })));
```

`act` stays, because without it 15 of the 50 tests waited for a screen React had suspended.

**Proof it can fail:** a test that presses a button and expects the focus on it, run on both helpers.

```
new helper: 1 passed
old helper: expected <body> to be <button type="button">
```

**Similar instances:** `grep -rn '\.click()' apps --include='*test*'`. The tabs of this page were pressed the same way in `openDeckList` and in the lines test, and both now use `userEvent`. Archipel's `press` helper fires `click` alone as well, and no Archipel test reads the focus (`grep -rlE 'activeElement|toHaveFocus' apps/archipel`).
