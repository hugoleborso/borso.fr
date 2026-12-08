---
summary: 'A long press cannot be validated from this sandbox: `scripts/phone.sh` has no long-press verb, and a CDP touch hold fires no `contextmenu` and lifts with a click on whatever opened under the finger (measured 2026-12-07).'
triggers:
  paths:
    - 'apps/*/site/src/lib/press-gesture*'
  commands:
    - 'Input\.dispatchTouchEvent'
---

# A long press cannot be validated in emulated touch

Measured on 2026-12-07, during the visual validation of the Talos home and
todo redesign (rows 50 and 61 of
`docs/features/talos/pwa-redesign-home-todo/validation/visual-validation-2026-12-07-2012.md`).

- `scripts/phone.sh` offers `touch`, `swipe` and `drag`, and no long press.
- A hold sent with CDP `Input.dispatchTouchEvent` (press, 900 ms, release)
  fires `pointerdown` and `pointerup`, never `contextmenu`.
- On release Chromium sends a click to the element now under the finger. When
  the long press opened an action sheet there, the click lands on its scrim
  and closes it at once.

Measured again on 2026-12-08 by two agents on PR #465. The click on lift
lands on whatever opened under the finger, so it is not always the scrim. On
the graph chip it activated the sheet's first action, the « Discuter » link,
and the page navigated to claude.ai. A device decides whether a real lift
does the same.

Since 2026-12-08, talos's `usePressGesture` swallows the first click after a
long press fires, until the next `pointerdown`. So in talos a hold here now
leaves the sheet open, and that is checkable: hold with CDP, lift, and the
sheet must still be there.

Elsewhere, the gesture's trigger is checkable here (the sheet opens during the hold,
with the right subject), and whether the sheet stays open after lift on a real
phone is not. Record it as an UNVERIFIABLE row that links this entry, and do
not read the closing as a defect of the app without a device.
