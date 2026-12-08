# A long press does not click on its own lift

## Goal

The owner holds a card or a chip in talos to open its action sheet. The sheet
opens while the finger is still down. Lifting that finger must leave the sheet
open, whatever now sits under it. In emulated touch the lift clicked the
sheet's scrim, which closed it, and once its « Discuter » link, which left the
app for claude.ai (`docs/knowledge/a-long-press-cannot-be-validated-in-emulated-touch.md`).
Whether a real phone sends that click is untested, so the app stops depending
on it.

## Data shape

None. `usePressGesture` keeps its options and handlers.

## Behaviour

| Row | Assertion | Evidence |
| --- | --- | --- |
| L1 | After a long press fires, the next click anywhere in the page is swallowed: no handler runs and no link navigates. | Hook test; a held CDP touch on a proposal card at 375 px leaves the sheet open |
| L2 | The next press after that lift is untouched: a tap on « Ouvrir », « Discuter » or the scrim works at once. | Hook test; a tap on the scrim after the hold closes the sheet |
| L3 | A long press whose lift sends no click (a real phone that sends none) costs nothing: the next tap is not swallowed. | Hook test: the guard drops on the next `pointerdown` |
| L4 | A key pressed after the hold also drops the guard, so a keyboard activation is never swallowed. | Hook test |
| L5 | A tap and a swipe behave as before. | The existing hook tests |

## Out of scope

- A long-press verb for `scripts/phone.sh`.
- The sheet's content and layout.
