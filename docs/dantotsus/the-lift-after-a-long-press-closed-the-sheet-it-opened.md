---
date: 2026-12-08
introduced-at: implementation
detected-at: qa
severity: medium
related-pr: '#464'
fix-commits: [self]
eradication-level: 1
eradication-paths: [apps/talos/site/src/lib/trailing-click.adapter.ts, apps/talos/site/src/lib/press-gesture.hook.ts, apps/talos/site/src/App.memory.test.tsx]
time-to-detect: hours
tags: [talos, react, touch, visual-validation]
zone: apps/talos/site/src/lib/press-gesture.hook.ts
recurs: none (the first entry on a gesture's trailing click)
---

# The lift after a long press closed the sheet it opened

## User impact

A long press on a Mémoire tile or a todo row opened the action sheet, and
lifting the finger closed it. Two visual validations of PR #464 measured it
with a CDP touch hold on Chromium at 375 x 812 (rows 45, 54, 50 and 61):

| | Seen | Expected |
| --- | --- | --- |
| Hold 900 ms on « Relations », lift | Sheet open at 536 ms, `click BUTTON Fermer` at 2088 ms, sheet closed at 2089 ms | Sheet still open after the lift |
| Same on the todo « Envoyer le devis à Acme » | Sheet opened during the hold, closed on the lift | Sheet still open |

The validator recorded both rows UNVERIFIABLE, and PR #464 merged with the
gap listed as a device-only check.

## Causal chain

- The lift closed the sheet.
  - On release, Chromium sent a click to the element now under the finger,
    the sheet's scrim « Fermer » (event trace in
    `visual-validation-2026-12-07-2012.md`, notes on row 50).
    - The press gesture swallowed a trailing click only on the pressed
      element, through `onClickCapture` on the row. The click landed on the
      scrim, which the sheet had put over the row during the hold, so the
      row never saw it:

      ```ts
      onClickCapture: (event) => {
        if (!hasFiredRef.current) return;
      ```

      - The hook was written on the belief that the click after a gesture
        targets the element that was pressed. A click targets whatever is
        under the finger at the lift, and a long press exists to open
        something there. **Method.**
  - The validator read the closing as an artefact of emulation. Its note
    says a phone "sends no click after a long press (guess)", and
    `docs/knowledge/a-long-press-cannot-be-validated-in-emulated-touch.md`
    told the next validator not to read it as a defect.

## Root cause of occurrence

*Thought the click that trails a gesture lands on the pressed element,
actually it lands on whatever is under the finger at the lift, which after a
long press is the sheet the gesture opened.* **Method.** Measured on
2026-12-08 with the old hook: `pointerdown SPAN 714`, `pointerup SPAN 1622`,
`click Fermer 1624`, sheet closed.

## Detection failure causes

- **Unit tests:** the long-press tests fired `pointerDown` and advanced the
  timer, and never fired the lift's click.
- **Visual validation:** the defect was seen twice and filed as a gap,
  because whether a phone sends that click is unknown here, and the app's
  correctness was made to depend on that unknown.

## Countermeasure

None was shipped before the merge. The gap went to *Validation* in the PR
body.

## Eradication

**Type:** structural impossibility (level 1)

`apps/talos/site/src/lib/trailing-click.adapter.ts` swallows the next click
at `window` capture, wherever it lands, and stops waiting at the next
`pointerdown` or `keydown`. The press-gesture hook calls it each time a long
press or a swipe fires, and its element-only `onClickCapture` and
`hasFiredRef` are deleted. Every row and tile that takes a press gesture gets
it, so no target under the finger can receive that click, whether or not the
platform sends one.

Tried on 2026-12-08: the same CDP hold leaves the sheet open on « Relations »
and on « Envoyer le devis à Acme », and a later real tap on « Fermer »
(`scripts/phone.sh touch`) closes it. `App.memory.test.tsx` now fires the
lift's click on the scrim and expects the sheet open; it fails on the old
hook.

Similar instances searched with `grep -rn onClickCapture apps/*/site/src`:
the gesture hook was the only one. The knowledge entry that told validators
the closing was not a defect is rewritten.
