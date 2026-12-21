# Visual validation — The owner sees each learning Talos drew from a friction, and accepts or refuses it on one screen

- Continues: [`visual-validation-2026-12-20-1824.md`](visual-validation-2026-12-20-1824.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5180/
- Run at: 2026-12-20T18:31:21Z
- Tooling: agent-browser 0.45.0

Recheck of rows 01 and 24 of the previous report against S2.1 and S2.5 as they read at branch head `51c3448d5`. Viewport 375 × 667, light mode. The app ships one locale, `fr` (`i18n.setup.ts`). No data was added and no decision was made.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | S2.1 | The « Décider » toggle shows three labels, « Propositions », « Apprentissages » and « Brouillons », each with its count on a second line, so the three fit at 375 px at one height | Open `/learnings` at 375 × 667. Read each toggle button's `textContent`, the line boxes of its text, its rect, and every element past the right edge | `textContent` is `Propositions\n4`, `Apprentissages\n3`, `Brouillons\n3` with `white-space: pre-line`. In each button the label's line box is at `top 74` and the count's at `top 93`. The three buttons are `top 72`, `height 44`, `width 109`. No element passes `innerWidth 375`. The counts match the screen (3 pending learning rows listed). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-20-1829/01-toggle-375.png` | PASS |
| 24 | S2.5 | Accepting fires the Talos routine with `proposition: <slug>`. Refusing fires nothing | None possible from the browser | The routine call is server-side and leaves no trace in the page | UNVERIFIABLE |
| D1 | Seen | The selected « Apprentissages » label sits inside its pill with the button's padding around it | Measure the label's text range against its button; zoom the screenshot | The button has `padding 6px` each side, so a content box of 95 px. The label's text runs from `left 134` to `right 241` inside a button from `133` to `242`, 107 px wide. It overflows its content box by 12 px and touches the raised pill's edges on both sides. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/talos-apprentissages/docs/features/talos/learnings/validation/visual-validation-2026-12-20-1829/D1-apprentissages-touches-pill-edge.png` | FAIL |

## Notes

- 01: The stacked form now matches S2.1 as amended. Every part of the row holds by measurement. The tight fit of the middle label is filed as D1, so it is not counted twice.
- 24: The routine call is not visible from the browser, so `/technical-validation` has to prove it.
- D1: `overflow: visible` keeps the label readable, so nothing is cut. But « Apprentissages » at `15px` semibold is 107 px wide in a 95 px content box. In the selected state the `bg-surface-raised` pill ends flush with the « A » and the final « s », with no padding left. The other two labels sit inside their padding. A smaller label size, a smaller horizontal padding on this toggle, or less gap around the group would give the label room. The zoomed crop shows the edge.
- No `[page-health]` line was printed after the screenshot, and `agent-browser errors` was empty.

## Verdict: FAIL
