# Visual validation — Lessons from PR #593, row 49

- Spec: [`../inventory.md`](../inventory.md), row 49, and behaviour 5 of [`concert-ticket-poster-fills`](../../../pragma/concert-ticket-poster-fills/spec/spec.md)
- Continues: [`visual-validation-2026-12-26-1928.md`](visual-validation-2026-12-26-1928.md)
- App: pragma, production build of `4c548e48f`, at http://localhost:5174, read through local ports that serve the poster
- Run at: 2026-12-26T19:50:03Z
- Tooling: agent-browser 0.45.1

## Test data

The data is that of [`visual-validation-2026-12-26-1928.md`](visual-validation-2026-12-26-1928.md). Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Poster partly received | None | A4, tall and wide posters, the first half of the file sent, then nothing until the script sends the rest |
| Poster added after one that failed | None | First poster answered 404, then a tall one, partly received, not received at all, or whole |
| Poster added after one was removed | None | Tall poster loaded, poster key set to null, then a new poster whose picture is not answered |
| Fan already signed up, no poster | None | One registration, "Alix", made through the sign-up sheet |

## Assertions

Boxes are in pixels. "Eleven sizes" are 375 x 553, 390 x 650, 412 x 720, 1280 x 720, 320 x 568, 667 x 375, 844 x 390, 568 x 320, 768 x 1024, 1023 x 768 and 1024 x 768. "Five sizes" are 390 x 650, 844 x 390 and 1280 x 720 in French, 375 x 553 and 768 x 1024 in English.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D5 | Inventory 48, Seen | When the poster does not load, the icon is whole and the text has a margin | Answer 404 for the picture at the eleven sizes, in French and English | The picture has 16 px of padding at every size, and the icon and the text are whole on the shots read. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/ticket-failed-fr/375x553-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/ticket-failed-en/568x320-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/ticket-failed-fr/1280x720-top.png` | PASS |
| D6 | Inventory 49, Seen | A replacement poster that does not load leaves a whole icon, a margin and the A4 frame's width | Tall, then wide poster loaded, each replaced by one answered 404, at the five sizes | At 390 x 650 the ticket goes from 241.4 (tall) or 358 (wide) to 302.4 px, the A4 frame's width. The padding is 16 px at the five sizes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/extra/tall-then-404-2-a4-404-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/extra/tall-then-404-2-a4-404-844x390.png` | PASS |
| D7 | Inventory 49, Seen | Without a poster, the buttons stay inside their column's margins | Measure every button at twelve sizes from 320 to 1280 px wide, and at six when signed up, in French and English | At 768 px the content runs from 498 to 690, and the main button ends at 683.9 in French, 686.5 in English. The left and right margins are both 28 px. Every button is inside at every size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/extra/noposter-plain-fr-768x1024.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/extra/noposter-registered-en-768x1024.png` | PASS |
| B5a | Behaviour 5 | While the first poster loads, or if it fails, its part is an A4 frame | Picture not answered, then 404, at the eleven sizes | The frame has the loaded A4 poster's box at every size, within 0.1 px. D10 covers a poster partly received. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/ticket-loading-fr/390x650-top.png` | PASS |
| B5b | Behaviour 5 | Once a poster has loaded, the ticket keeps its width while another replaces it | Tall poster replaced by a wide one, half received, then completed, at the five sizes | At 390 x 650 the ticket stays at 74.3 to 315.7 and shows the tall poster, then spans 16 to 374 with the wide one. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/extra/tall-then-part-2-wide-part-390x650.png` | PASS |
| E1 | Brief, Inventory 49 | A first poster partly received touches the edges of its frame | Half of the A4, tall and wide files, at the eleven sizes | No padding, and the picture's box equals its part's box. The one exception is the wide poster side by side, from 1024 px, which the spec's *Out of scope* clips. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1941/ticket-part-a4-fr/390x650-top.png` | PASS |
| D8 | Inventory 49, Seen | "only the failed one has the frame with a margin, so a poster still downloading keeps touching its edges", after a poster that failed | First poster answered 404, then a tall one half received, at the five sizes | The new poster shows inside a 16 px black margin at the five sizes, until its last byte. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1941/extra/404-then-part-2-tall-part-390x650.png` | FAIL |
| D9 | Seen | A poster added after another was removed loads in an A4 frame | Tall poster loaded, removed, then a new one whose picture is not answered yet, at the five sizes | On upright screens the ticket shrinks to 40 px wide (390 x 650, 375 x 553, 768 x 1024). The date, the hour and the venue spill out of it, and the message is one letter per line. At 844 x 390 the poster's part is 89 px wide, against 134.4. 1280 x 720 is correct. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1941/extra/tall-removed-hang-3-a4-hang-390x650.png` | FAIL |
| D10 | Seen | A first poster partly received keeps its proportions | Half of the tall file, at the eleven sizes | On the upright phones, 768 x 1024 and 1023 x 768, the tall poster is stretched. At 390 x 650 it is 298.4 px wide for a height of 422, where its proportions give 237.4, so 26 % too wide. It narrows once loaded. The sideways and side by side sizes are correct. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1941/ticket-part-tall-fr/390x650-top.png` | FAIL |

## Notes

- D8: the page keeps the state "failed" when the poster's address changes, until the new picture has loaded. The tall poster is also stretched there, as in D10. It needs the page to stay open while a member replaces a poster that failed.
- D9: the page keeps the state "loaded" while the concert has no poster, so the new picture has no size of its own and no frame. A member can do both steps, because the concert's panel has a button that removes the poster. It needs a fan's page to stay open and to read the concert again after each step. I set the poster keys through the app's API, not through the panel. The collapse was measured with no byte of the new picture received.
- D10: this needs no replacement, only a tall poster (1080 x 1920) on a slow connection. I did not check whether `main` does the same.
- Question: behaviour 5 says the part is an A4 frame while the poster loads. A wide poster partly received keeps the A4 frame's width but takes its own height (298.4 x 167.8 at 390 x 650, against 422 high). It is neither cropped nor stretched, and it touches its edges. An A4 frame would leave a black band under it until it has loaded. Which one is wanted?

## Verdict: FAIL
