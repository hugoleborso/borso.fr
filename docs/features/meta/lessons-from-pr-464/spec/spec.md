# Spec: the lift after a long press keeps the action sheet open

Talos, the kaizen of PR #464. A press gesture now swallows the click that
trails it wherever that click lands, instead of only on the pressed element.
See `docs/dantotsus/the-lift-after-a-long-press-closed-the-sheet-it-opened.md`.

## Assertions

Checked at 375 x 812 with touch, on the local dev server.

- L1. A long press on the « Relations » tile of « Mémoire » opens the action
  sheet titled « Relations », and the sheet is still open after the finger
  lifts.
- L2. A long press on a todo row of the Todo screen opens its action sheet,
  and the sheet is still open after the finger lifts.
- L3. With the sheet open, a tap on the dimmed area above it closes it.
- L4. With the sheet open after a long press, a tap on « Discuter » acts on
  the first tap.
- L5. A tap on a todo row's text, with no long press before it, opens the
  todo's detail as before.
- L6. A swipe right on a todo row checks it, and the tap that follows on
  another row opens that row's detail.
- L7. A drag on a todo row released short of a swipe opens nothing.
