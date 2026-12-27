# Visual validation — Lessons from PR #593, row 50

- Spec: [`../inventory.md`](../inventory.md), row 50, and behaviour 5 of [`concert-ticket-poster-fills`](../../../pragma/concert-ticket-poster-fills/spec/spec.md)
- Continues: [`visual-validation-2026-12-26-1941.md`](visual-validation-2026-12-26-1941.md)
- App: pragma, production build of `d6f0ba90b`, at http://localhost:5174, read through local ports that serve the poster
- Run at: 2026-12-26T20:09:54Z
- Tooling: agent-browser 0.45.1

## Test data

The data is that of [`visual-validation-2026-12-26-1941.md`](visual-validation-2026-12-26-1941.md): A4, tall (1080 x 1920) and wide (1920 x 1080) posters. Lines added, all sequences of the same states:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Poster added after one that failed | None | Also a wide one half received, and a second one answered 404 |
| Poster added after one was removed | None | Also a tall one half received, and one answered 404, and the case where the removed poster had failed |
| Poster loaded, then failed, then a third | None | Tall loaded, A4 answered 404, tall half received |

## Assertions

Boxes are in pixels. "Eleven sizes" are 375 x 553, 390 x 650, 412 x 720, 1280 x 720, 320 x 568, 667 x 375, 844 x 390, 568 x 320, 768 x 1024, 1023 x 768 and 1024 x 768, in French. "Six sizes" are 390 x 650, 844 x 390, 667 x 375 and 1280 x 720 in French, 375 x 553 and 768 x 1024 in English.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D8 | Inventory 50 | A poster that replaces a failed one does not load inside a margin | First poster answered 404, then a tall or a wide one half received, at the six sizes | The padding goes from 16 px to 0 as soon as the new poster is asked for. The picture is not stretched. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/extra/404-then-part-2-tall-part-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/extra/404-then-part-2-tall-part-844x390.png` | PASS |
| D9 | Inventory 50 | A poster added after another was removed loads in an A4 frame | Tall poster loaded, removed, then a new one not answered, half received or answered 404, at the six sizes | At 390 x 650 the ticket is 302.4 wide, against 40 before the fix. At 844 x 390 the poster's part is 134.4 wide. No text leaves the ticket at any size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/extra/tall-removed-hang-3-a4-hang-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/extra/tall-removed-hang-3-a4-hang-768x1024.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/extra/tall-removed-hang-3-a4-hang-844x390.png` | PASS |
| D10 | Inventory 50 | A tall poster partly received keeps its proportions | Half of the tall file at the eleven sizes, in French and English | Drawn at 0.563, the file's ratio, at every size. At 390 x 650 it is 237.4 x 422 in a frame 298.4 wide. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/ticket-part-tall-fr/390x650-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/extra/tall-removed-part-3-tall-part-390x650.png` | PASS |
| D6 | Inventory 49 | A replacement poster that does not load leaves a whole icon, a margin and the A4 frame's width | Tall, then wide poster loaded, each replaced by one answered 404, at the six sizes | At 390 x 650 the ticket goes from 241.4 (tall) or 358 (wide) to 302.4. The padding is 16 px at the six sizes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/extra/tall-then-404-2-a4-404-390x650.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/extra/tall-then-404-2-a4-404-844x390.png` | PASS |
| B5a | Behaviour 5 | "While the poster loads, or if it fails to load, its part is an A4 frame." | Picture not answered, then 404, at the eleven sizes | The part has the loaded A4 poster's box at every size, within 0.1 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/ticket-loading-fr/390x650-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/ticket-failed-fr/390x650-top.png` | PASS |
| B5b | Behaviour 5 | "Once a poster has loaded, the ticket keeps the poster's width while a member's next one loads. It returns to the A4 frame when that one fails, or when no poster was left on screen." | Tall poster replaced by one not answered, by a wide one half received then completed, and by one answered 404, at the six sizes | At 390 x 650 the ticket stays 241.4 wide and shows the tall poster, then is 358 wide with the wide one, or 302.4 after a 404. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2005/extra/tall-then-part-2-wide-part-390x650.png` | PASS |
| E1 | Behaviour 5 | "A poster partly received is neither cropped nor stretched, so a tall one has a black band on each side of it. A wide one takes its own height." | Half of the A4, tall and wide files, at the eleven sizes | Upright, it holds: the tall one has a band of 23.5 to 55.2 on each side, and the wide one takes its own height. On two sideways phones the wide one does not. Its box is 207 high for a picture of 195.2 at 667 x 375, and 152 for 139.5 at 568 x 320, so a black band of about 6 px shows above and below it. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-2005/ticket-part-wide-fr/667x375-top.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-2005/ticket-part-wide-fr/568x320-top.png` | FAIL |
| D11 | Seen | The bar of the fixed buttons has no visible seam on the ticket | Read the first screen from 768 to 1023 px wide | The bar is 480 wide and has the page's colour. A wider ticket passes on both sides, so the bar cuts it in a hard rectangle, through the pin, the venue and the message. Seen with the A4 poster at 768 x 1024 (ticket 544 wide), and the wide one at 1023 x 768 (907) and 844 x 390 (582). `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-2005/ticket-a4-fr/768x1024-top.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-2005/ticket-wide-fr/1023x768-top.png`, `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-2005/ticket-wide-fr/844x390-top.png` | FAIL |

## Notes

- E1: the ticket loses that band, 11.8 px of height at 667 x 375, once the poster has loaded. At 844 x 390 there is no band. The loading picture has a fixed height on a sideways phone (`phone-landscape:ticket-stacked:h-(--sideways-poster-height)!` in `ConcertTicket.tsx`), and these two screens limit its width to 347 and 248. The report of 19:41 passed this row, although the picture's box had the same size there. It compared that box with its part and not with the file's proportions.
- D11: it needs no loading state, so row 50 does not cause it. The bar's `md:ticket-stacked:max-w-120` was already named as a question in the technical report of 2026-12-09 12:01. The text can still be read by scrolling, because the page keeps room under the ticket.
- Question: on a sideways phone, and side by side from 1024 px, a tall poster partly received has no black band, because its part takes the poster's own width. Behaviour 5 names a band without limiting it to upright screens. I read the band as the result of the A4 frame on an upright screen and did not fail it. Should the sentence say so?

## Verdict: FAIL
