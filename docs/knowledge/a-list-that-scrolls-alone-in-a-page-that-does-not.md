---
summary: 'A list that scrolls alone in a page of one screen: give it `relative`, or the `sr-only` texts of its rows make the page taller; a `fieldset` around it does not shrink; turning a flex form into `contents` hands its children the gap of the parent; and a text measured before its font loads stays cut.'
triggers:
  output:
    - 'the page scrolls down: \d+ px in \d+ px'
    - 'the page is locked with \d+ px under the window'
    - 'moves \d+ px, all through one list'
---

# A list that scrolls alone in a page that does not

Four traps of PR #595, each met while one list was made to scroll inside a
screen that must fit. The tests of class names stayed green on all of them.

- **The page is still too tall, and the list is not.** An `sr-only` text is
  `position: absolute`. With no positioned ancestor inside the list, it is laid
  out against the page and counts in the page's height, which stayed 200 px too
  tall on Pragma's setlist tab. Put `relative` on the element that scrolls.
- **The list spills under the button below it.** A `fieldset` in a flex column
  kept the full height of its content inside a shorter box, on the runner
  picker of Last Loop Lépin. Use a `div` with `role="radiogroup"` and an
  `aria-label`, and keep `min-h-0` on the list.
- **The buttons moved by a few pixels at the usual sizes.** A form that goes
  from `flex gap-2` to `contents` gives its children the gap of its parent. On
  Last Loop Lépin they sat 4 to 24 px lower at 375 by 667.
- **A text that fits keeps its "read more" button.** The room was measured
  before the font had loaded. Measure again on the `loadingdone` event of
  `document.fonts`, as `cut-content.hook.ts` does.

`pnpm exec tsx scripts/browser/screens.ts <folder>` names the page's height
against its window, which is how the first two show.
