---
summary: 'A long press is validated here with a CDP touch hold: it fires no `contextmenu`, and the lift sends a click to whatever opened under the finger, which the app must swallow (measured 2026-12-07, fixed in talos 2026-12-08).'
triggers:
  paths:
    - 'apps/*/site/src/lib/press-gesture*'
  commands:
    - 'Input\.dispatchTouchEvent'
---

# A long press is validated with a CDP touch hold

Measured on 2026-12-07 and 2026-12-08 on the Talos action sheet.

- `scripts/phone.sh` offers `touch`, `swipe` and `drag`, and no long press.
  Send `Input.dispatchTouchEvent` yourself: `touchStart`, wait past the
  app's delay (talos `LONG_PRESS_DELAY_MS`), read the page, `touchEnd`, read
  it again. `real-touch-gestures-over-cdp.md` says how to reach the port.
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
