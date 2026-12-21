# Visual validation — The owner sees each learning Talos drew from a friction, and accepts or refuses it on one screen

- Continues: [`visual-validation-2026-12-20-1829.md`](visual-validation-2026-12-20-1829.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5180/
- Run at: 2026-12-20T18:35:00Z
- Tooling: agent-browser 0.45.0

Recheck of rows 01, 24 and D1 of the previous report at branch head `50e94214b`, where each toggle button now starts from its label's width. Viewport 375 × 667, light mode. The app ships one locale, `fr`. No data was added and no decision was made.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | S2.1 | The « Décider » toggle shows three labels, « Propositions », « Apprentissages » and « Brouillons », each with its count on a second line, so the three fit at 375 px at one height | Open `/learnings` at 375 × 667. Read each toggle button's `textContent`, its text line boxes, its rect, and every element past the right edge | `textContent` is `Propositions\n4`, `Apprentissages\n3`, `Brouillons\n3` with `white-space: pre-line`. In each button the label's line box is at `top 74` and the count's at `top 93`. All three buttons are `top 72`, `height 44`. Widths are now 107.8, 128.4 and 90.8 px, inside the group from `left 16` to `right 359`. No element passes `innerWidth 375`. The snapshot lists 3 pending learning rows, matching the count 3. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-20-1833/01-toggle-375.png` | PASS |
| 24 | S2.5 | Accepting fires the Talos routine with `proposition: <slug>`. Refusing fires nothing | None possible from the browser | The routine call is server-side and leaves no trace in the page | UNVERIFIABLE |
| D1 | Seen | The selected « Apprentissages » label sits inside its pill with the button's padding around it | Measure the label's text range against its button's content box; zoom a 3× crop of the toggle | The button runs from `131.8` to `260.2` with `padding 6px` and a 1 px border, so its content box runs from `138.8` to `253.2`. The label runs from `142.6` to `249.4`, about 3.8 px inside the content box on each side and 10.8 px from the raised pill's edge. « Propositions » (`30.8` to `117` in `27` to `120.8`) and « Brouillons » (`275` to `344.2` in `271.2` to `348`) also sit inside their content boxes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-20-1833/D1-apprentissages-padding.png` | PASS |

## Notes

- 24: The routine call is not visible from the browser, so `/technical-validation` has to prove it.
- No `[page-health]` line was printed after the screenshot, and `agent-browser errors` was empty.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
