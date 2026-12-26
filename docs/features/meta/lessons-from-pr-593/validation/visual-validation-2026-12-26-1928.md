# Visual validation — Lessons from PR #593, row 48

- Spec: [`../inventory.md`](../inventory.md), row 48, and behaviour 5 of [`concert-ticket-poster-fills`](../../../pragma/concert-ticket-poster-fills/spec/spec.md)
- Continues: [`visual-validation-2026-12-26-1914.md`](visual-validation-2026-12-26-1914.md)
- App: pragma, production build of `d601361b9`, at http://localhost:5174, read through local ports that serve the poster
- Run at: 2026-12-26T19:34:15Z
- Tooling: agent-browser 0.45.1

## Test data

The data is that of [`visual-validation-2026-12-26-1914.md`](visual-validation-2026-12-26-1914.md). Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Poster replaced by one that does not load | None | Tall poster loaded, then a second one answered 404 |
| No poster | None | The seeded concert with its poster key set to null |

## Assertions

Boxes are in pixels. "Ten sizes" are 375 x 553, 390 x 650, 412 x 720, 1280 x 720, 320 x 568, 667 x 375, 844 x 390, 568 x 320, 768 x 1024 and 1023 x 768.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| I1 | Inventory 48, Invariant | With a poster, the whole ticket can be read above the fixed buttons | Wheel to the end at the ten sizes, in French and English, for the A4, tall and wide posters, loading and not loaded | Wherever the buttons are fixed, the ticket ends at least 27.8 px above them. At 844 x 390 it ends at 278 and they start at 306. At 768 x 1024 (A4), 912 and 940. At 1023 x 768, 656 and 684. With a 34 px bottom safe area (A4), 22 px remain. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1928/ticket-a4-fr/844x390-end.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1928/ticket-a4-fr/768x1024-end.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1928/ticket-tall-fr/1023x768-end.png` | PASS |
| I1n | Brief | Without a poster, the ticket still ends above its fixed buttons, or holds them | Wheel to the end at the ten sizes, in French and English | At 768 x 1024 and 1023 x 768 the buttons are inside the ticket, under the message, and the page does not scroll. On the upright phones, 667 x 375 and 568 x 320, the buttons are fixed and the ticket ends at least 28 px above them. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1928/ticket-noposter-fr/768x1024-end.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1928/ticket-noposter-fr/1023x768-end.png` | PASS |
| D5 | Inventory 48, Seen | When the poster does not load, the icon is whole and the text has a margin | Answer 404 for the picture at the ten sizes, in French and English | The picture has 16 px of padding, and the icon and the text are whole. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1928/ticket-failed-fr/375x553-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1928/ticket-failed-fr/568x320-top.png` | PASS |
| B5a | Behaviour 5 | While the first poster loads, or if it fails, its part is an A4 frame | Loading and not loaded, at the ten sizes | The frame has the A4 poster's box at every size, within 0.1 px, padding included. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1928/ticket-loading-fr/390x650-top.png` | PASS |
| B5b | Behaviour 5 | Once a poster has loaded, the ticket keeps its width while another replaces it | Tall poster at 390 x 650, then a wide one that takes 5 s | The ticket spans 74.3 to 315.7 before and during, then 16 to 374 with the wide poster. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1928/extra/swap-tall-replacing.png` | PASS |
| D6 | Seen | A replacement poster that does not load leaves a whole icon, a margin and the A4 frame's width | Tall poster loaded at 390 x 650, then a second one answered 404 | The rounded corner cuts the icon and the text touches both edges. The ticket is 256 px wide, against 302.4 for the A4 frame and 241.4 for the first poster. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1928/extra/swap-tall-then-failed.png` | FAIL |
| D7 | Seen | Without a poster, the main button stays inside its column's margins | Measure the button at 768 x 1024 | The column's content ends at 670 and the button at 703.9 in French, 706.5 in English. It is 14 px from the ticket's border, against 48 px on the left. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1928/extra/noposter-buttons-fr-768x1024.png` | FAIL |

## Notes

- D6: this is the D5 defect in a state its fix does not reach. The padding is there only until a first poster has loaded (`STACKED_WIDTH_CLASS` in `ConcertTicket.tsx`). It needs the page to stay open while a member replaces the poster, and the new picture to fail.
- D7: nothing is cut or covered, and the button can be pressed. The latest change does not cause it: the buttons' classes are not in its diff. At 844 and 1023 px wide the button fits. At 800 px it passes the margin by 2 px in French and 4 px in English.

## Verdict: FAIL
