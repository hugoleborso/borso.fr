# Visual validation — Lessons from PR #593, row 51

- Spec: [`../inventory.md`](../inventory.md), row 51, and behaviour 5 of [`concert-ticket-poster-fills`](../../../pragma/concert-ticket-poster-fills/spec/spec.md)
- Continues: [`visual-validation-2026-12-26-2005.md`](visual-validation-2026-12-26-2005.md)
- App: pragma, production build of `e3965e00b`, at http://localhost:5174, read through local ports that serve the poster
- Run at: 2026-12-26T20:17:34Z
- Tooling: agent-browser 0.45.1

## Test data

The data is that of [`visual-validation-2026-12-26-2005.md`](visual-validation-2026-12-26-2005.md): A4, tall (1080 x 1920) and wide (1920 x 1080) posters, whole or half received. Line added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Fan already signed up, with a poster | None | One registration per poster and language, "Alix", made through the sign-up sheet |

## Assertions

Boxes are in pixels. "Five sizes" are 390 x 650, 768 x 1024, 844 x 390, 1023 x 768 and 1280 x 720. Each was read at the top and at the end of the scroll, signed up and not. The A4 and wide posters were read in French and English, the tall one in French.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D11 | Inventory 51 | The bar of the fixed buttons no longer cuts a hard rectangle through a wider ticket | Three posters at the five sizes | The bar runs from 0 to the screen's right edge at the four stacked sizes, so the ticket fades out over its whole width. The widest ticket, 907 at 1023 x 768, shows no cut. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/wide-fr-plain-1023x768-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/a4-fr-plain-768x1024-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/wide-en-signed-844x390-top.png` | PASS |
| B5c | Behaviour 5 | "From 768 px the action bar of a stacked ticket spans the screen, and its buttons keep a 440 px column." | Read the bar and each button, signed up and not | The buttons run from 164 to 604 at 768 px, 202 to 642 at 844 px and 291.5 to 731.5 at 1023 px, 440 each time, with two buttons and with three. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/a4-fr-signed-768x1024-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/wide-fr-signed-1023x768-top.png` | PASS |
| B5d | Inventory 51 | The bar is right at the two sizes the class does not reach | 390 x 650 and 1280 x 720, signed up and not | At 390 the buttons run from 20 to 370. At 1280 they are inside the details column, not fixed. No element passes the right edge of the screen, and no page error. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/a4-fr-signed-390x650-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/a4-fr-signed-1280x720-top.png` | PASS |
| B5e | Inventory 51 | The bar hides nothing for good | Scroll to the end at the five sizes | Every stacked ticket that scrolls ends 28 above the buttons. The venue and the message are whole. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/wide-fr-signed-1023x768-end.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/a4-fr-signed-844x390-end.png` | PASS |
| E1 | Behaviour 5 | "A poster partly received is neither cropped nor stretched. Where its proportions are not the frame's, black shows beside it or above and below it until it has loaded." | Half of the A4, tall and wide files, at the five sizes and at 375 x 553, 667 x 375 and 568 x 320, in French | Drawn at the file's own ratio at every size (0.707, 0.563, 1.778). Upright, the tall one has black of 23.5 to 55.2 on each side. The wide one has 5.9 above and below at 667 x 375, 6.3 at 568 x 320, and none where its part has its proportions. Not cropped, except the wide one at 1280 x 720, which the spec's *Out of scope* clips. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/part-tall-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2020/part-wide-667x375.png` | PASS |

## Notes

## Verdict: PASS
