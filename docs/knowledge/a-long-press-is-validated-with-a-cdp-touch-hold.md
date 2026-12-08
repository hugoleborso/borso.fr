---
summary: 'A long press is `scripts/phone.sh touch <target> <hold ms>`, which prints the open dialogs during the hold and after the lift. It fires no `contextmenu`, and the lift sends a click to whatever opened under the finger, which the app must swallow.'
triggers:
  paths:
    - 'apps/*/site/src/lib/press-gesture*'
  commands:
    - 'Input\.dispatchTouchEvent'
    - 'scripts/phone\.sh\s+touch'
---

# A long press is validated with a held touch

Measured on 2026-12-07 and 2026-12-08 on the Talos action sheet.

- `scripts/phone.sh touch '<target>' <hold ms>` holds past the app's delay
  (talos `LONG_PRESS_DELAY_MS`) and prints `pageDuringHold` and `page`, each
  with the text of every open dialog. Three sessions wrote this hold by hand
  before the verb existed (PR #465, PR #470 and the 2026-12-07 one).
- The hold fires `pointerdown` and `pointerup`, never `contextmenu`.
- On release Chromium sends a click to the element under the finger at the
  lift. After a long press that is often the sheet the press opened, its
  scrim included.

PR #465 measured the same on 2026-12-08 on the graph chip. There the click
landed on the sheet's first action, « Discuter », and the page navigated to
claude.ai.

That click is the app's to swallow, wherever it lands. In talos,
`trailing-click.adapter.ts` does it for every press gesture. A sheet that
closes on the lift is a defect, not an artefact of emulation:
`docs/dantotsus/the-lift-after-a-long-press-closed-the-sheet-it-opened.md`.
Record the sheet's state during the hold and after the lift, both.
