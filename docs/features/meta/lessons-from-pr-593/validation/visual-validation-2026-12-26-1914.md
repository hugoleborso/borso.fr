# Visual validation — Lessons from PR #593, rows 45 to 47, and the concert poster fills its part of the ticket

- Spec: [`../inventory.md`](../inventory.md), rows 45, 46 and 47, and behaviours 1 to 6 of [`concert-ticket-poster-fills`](../../../pragma/concert-ticket-poster-fills/spec/spec.md)
- Continues: [`visual-validation-2026-12-26-1850.md`](visual-validation-2026-12-26-1850.md)
- App: pragma, production build of `53bd048f9`, at http://localhost:5174, read through the local ports described in *Test data*
- Run at: 2026-12-26T19:23:30Z
- Tooling: agent-browser 0.45.1

## Test data

The data is that of [`visual-validation-2026-12-26-1850.md`](visual-validation-2026-12-26-1850.md): the seeded concert "Le Petit Bain", its poster key set through `PATCH /concerts/<id>/announcement`, its seeded message, no prize. Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Poster proportions | None | A4 (1414 x 2000), tall (1080 x 1920), wide (1920 x 1080). Each has a border of four colours, so a crop hides one |
| Poster loading | None | A local port that never answers the picture |
| Poster not loaded | None | A local port that answers 404 for the picture |
| Poster replaced while the page is open | None | Tall poster loaded, then a wide one that takes 5 s |
| Sizes | The six, plus the brief's and the spec's own | 844 x 390 and 568 x 320. For behaviours 2 and 3, 393 x 852, 768 x 1024, 1023 x 768, 1024 x 768 and 1279 x 800 |
| Safe areas | None | A4 poster only. Upright, 34 px at the bottom, with 0 and with 50 px at the top. Sideways, 50 px at each side and 34 px at the bottom |

## Assertions

"Eight sizes" are 375 x 553, 390 x 650, 412 x 720, 1280 x 720, 320 x 568, 667 x 375, 844 x 390 and 568 x 320. Boxes are in pixels. Unless a row says otherwise, it holds in French and English, for the three posters.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 45a | Inventory 45 | On a sideways phone the poster and the date sit side by side, and the hour stays on the ticket | Measure at 667 x 375, 844 x 390 and 568 x 320, loaded, loading and not loaded | The hour ends 20 px inside the ticket everywhere. No text passes the ticket's edge. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/ticket-tall-en/667x375-top.png` | PASS |
| 45b | Inventory 45 | The panel's poster is 96 px wide on a small phone | Measure at the eight sizes | 96 px at 375 x 553, 390 x 650, 320 x 568 and the three sideways sizes. 120 px at 412 x 720 and 1280 x 720 | PASS |
| 45c | Inventory 45 | The panel's poster and its card are whole above the tab bar, and the buttons stay in the card | Measure at the upright sizes and 1280 x 720 | Lowest case, tall poster at 375 x 553: the card ends at 485.7 and the bar starts at 496. Nothing passes the card's edge. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/panel-tall-fr/375x553-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/panel-tall-en/320x568-top.png` | PASS |
| 46 | Inventory 46 | On a sideways phone the end of the panel's poster is above the tab bar | Wheel to the end at the three sideways sizes | 667 x 375: poster ends at 265.8, bar at 318. 844 x 390: 280.8 and 333. 568 x 320: 230.8 and 263. The card is whole too. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/panel-tall-fr/568x320-end.png` | PASS |
| 47 | Inventory 47 | The text in place of a poster that did not load can be read | Answer 404 for the picture, light at the eight sizes, dark at 375 x 553 | `rgb(241, 233, 216)` on `rgb(13, 10, 7)`, a contrast of 16 to 1, in both modes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/ticket-failed-fr/390x650-top.png` | PASS |
| B1 | Behaviour 1 | On a wide screen the poster touches every edge of its part and is not cropped | Measure at 1024 x 768, 1279 x 800 and 1280 x 720, A4 and tall | The poster's box equals its part's box, and all four border colours show. The details column is 448 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/ticket-a4-fr/1280x720-top.png` | PASS |
| B1w | Out of scope | A landscape poster "overflows its part and is clipped at its edge" on a wide screen | Same sizes, wide poster | 50 of 782 px are hidden at 1280 x 720, and 250 at 1024 x 768. This is what the spec states. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/ticket-wide-fr/1280x720-top.png` | PASS |
| B2 | Behaviour 2 | Side by side from 1024 px, stacked below, and a 20 px margin between 1024 and 1279 px | Measure at 1023, 1024, 1279 and 1280 px | Stacked at 1023, two columns at 1024. The wide ticket starts at 20 at 1024 px and at 48 at 1280 px. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/extra/a4-1023x768-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/extra/a4-1024x768-top.png` | PASS |
| B3a | Behaviour 3 | Stacked and upright: the day shows whole above the button on the first screen | Shoot the first screen at the upright sizes, 393 x 852 and 768 x 1024 | The number is whole. Its line box passes the button's top by at most 3 px, and that part is empty. The weekday can be read, in the start of the button bar's fade. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/ticket-a4-fr/375x553-top.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/ticket-tall-fr/412x720-top.png` | PASS |
| B3b | Behaviour 3 | Sideways: the poster, the day and the hour show whole on the first screen, whatever the poster | Measure at the three sideways sizes | Lowest poster end against the button's top: 283 and 291, 288 and 306, 228 and 236. The hour ends higher. With the A4 poster it also holds with safe areas. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/ticket-wide-fr/844x390-top.png` | PASS |
| B4 | Behaviour 4 | Nothing is cropped on a stacked ticket | Measure at every size under 1024 px | The poster's box equals its part's box, at the file's own proportions | PASS |
| B5a | Behaviour 5 | While the poster loads, or if it fails, its part is an A4 frame | Loading and not loaded, at the eight sizes | The frame has the A4 poster's box at every size, to the tenth of a pixel. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/ticket-loading-fr/390x650-top.png` | PASS |
| B5b | Behaviour 5 | Once a poster has loaded, the ticket keeps its width while another replaces it | Tall poster at 390 x 650, then a wide one that takes 5 s | The ticket spans 74.3 to 315.7 before and during, then takes the wide poster's width. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1914/extra/swap-tall-replacing.png` | PASS |
| B6 | Behaviour 6 | At 375 px the page does not scroll sideways | Read `scrollWidth` and each element's right edge | 375, and no element passes the window. The same at every size run, ticket and panel | PASS |
| I1 | Invariant | Public ticket: every part can be reached | Wheel to the end at the eight sizes, 768 x 1024 and 1023 x 768 | At 844 x 390 the scroll stops with the ticket's end at 342 and the buttons at 306. The message is under them. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1914/ticket-a4-fr/844x390-end.png` | FAIL |
| I2 | Invariant | Public ticket: no unnecessary or long text | List the text drawn | Date, hour, venue, the band's message, two buttons, and the poster's name when it does not load | PASS |
| I3 | Invariant | Panel: no scroll on the four sizes that must fit, and every part reached on the others | `scrollHeight` and a wheel to the end at the eight sizes | Nothing scrolls at the four sizes or at 320 x 568. Row 46 covers the sideways ones | PASS |
| I4 | Invariant | Panel: no unnecessary or long text | List the text drawn | Labels, buttons, « PDF, JPEG, PNG ou WebP » | PASS |
| D5 | Seen | Public ticket, poster not loaded: what stands in its place is drawn whole | Zoom on the frame's top left corner at 375 x 553 | The ticket's rounded corner cuts the broken-image icon, and the text touches the ticket's border with no margin. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1914/ticket-failed-fr/375x553-top.png` | FAIL |

## Notes

- I1: from 768 to 1023 px wide, the buttons are still fixed over the page, and the page keeps less room under the ticket than they take. At 844 x 390 « Portes à 20 h, premier morceau à 20 h 30. » cannot be read with the A4 and tall posters, loaded, loading or not loaded, in both languages. With the wide poster, which is wider than the button bar, only the start of the message shows. At 768 x 1024 (A4, tall and not loaded) and 1023 x 768 (all) the ticket ends 36 px below the buttons' top, at 976 and 720 against 940 and 684. The other sizes end above the buttons. The rule that sets this room (`md:pb-12` in `ConcertsLandingPage.tsx`) is the same on `main`, so the fault is probably older than the branch, which is inferred: `main` was not opened in a browser.
- D5: the text can be read, so row 47 passes. This row is only about the cut icon and the missing margin. The panel's own missing picture has the same icon, on a light card, and its text can be read.
- With a safe area of 50 px at the top, the day falls under the button on an upright phone (516 against 463 at 375 x 553). It has no FAIL row, because an installed app, the case with such a top area, leaves `/` for the member pages. That is read in the code, not tried on a phone.
- Question: should a landscape poster still be cut on a wide screen? The spec accepts it because no such poster existed. At 1024 px a third of a 1920 x 1080 poster is hidden.

## Verdict: FAIL
