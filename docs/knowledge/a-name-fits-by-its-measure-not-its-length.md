---
summary: 'A limit on the number of letters never makes a name fit: its width depends on the letters, the capitals and the room left. Measure and shrink, and measure with a `Range`, because `scrollWidth` rounds and an ellipsis appears at 0.05 px.'
triggers:
  paths:
    - 'apps/*/site/src/lib/name-fit.*'
    - 'apps/*/site/src/components/atoms/FittedName.tsx'
---

# A name fits by its measure, not by its length

On PR #568 a pseudo was cut in three visual rounds. The first fix lowered the
limit from 24 to 16 letters. Sixteen narrow letters fitted and sixteen capitals
did not, and an admin's extra button took more of the row.

What held is `FittedName` in `apps/mois-des-darons`: it measures the text and its
room, then shrinks the font.

- `scrollWidth` and `clientWidth` are whole numbers. Chrome drew an ellipsis on a
  text 0.05 px wider than its box while both read the same (measured).
- Observe the name and its room. A score that gains a digit takes room from the
  name while the screen is open.
- Check with the widest allowed letters, such as `MOUSTACHE MAMMUT`, at every
  width where the number of columns changes, and as the role with the most
  buttons.
