# Visual validation — Lessons from PR #593, rows 44 and 45 of the inventory

- Spec: [`../inventory.md`](../inventory.md), rows 44 and 45 only
- Continues: [`visual-validation-2026-12-26-1835.md`](visual-validation-2026-12-26-1835.md)
- App: pragma, production build of `275be825a`, at http://localhost:5174, read through http://localhost:5193, described in *Test data*
- Run at: 2026-12-26T18:55:40Z
- Tooling: agent-browser 0.45.1

## Test data

The data is that of [`visual-validation-2026-12-26-1835.md`](visual-validation-2026-12-26-1835.md). The seeded concert "Le Petit Bain" got its `posterS3Key` through `PATCH /concerts/<id>/announcement`. Its venue, date line and message are the seeded ones, with no prize. Lines added or changed:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Poster file, local | No bucket runs locally | Port 5193 serves the site and the API on one origin, as production does, and answers the poster route with a redirect to the same 1414 x 2000 PNG, read from disk. The preview was not used |
| Poster that does not load | None | The PNG request is aborted in the browser |

## Assertions

"Six sizes" are 375 x 553, 390 x 650, 412 x 720, 1280 x 720, 320 x 568 and 667 x 375. Boxes are in pixels.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 44b | Inventory 44 | The poster shows on the public ticket when the site and the API share one origin | Open `/` at the six sizes, in French and English | `naturalWidth` 1414 at every size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/ticket-fr/375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/ticket-en/1280x720.png` | PASS |
| 44d | Inventory 44 | The poster shows in the panel on one origin | Sign in, open `/sessions/<id>?view=public` at the six sizes, in French and English | `naturalWidth` 1414 at every size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/panel-fr/375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/panel-en/1280x720.png` | PASS |
| I1 | Invariant | Public ticket: no scroll | `screens.ts` on the six sizes, both languages | It scrolls at 375 x 553, 390 x 650 and 412 x 720. The operator accepted that for the concert ticket (`docs/features/pragma/screens-fit/spec/spec.md`, behaviour 38). At the end of the scroll the whole ticket is above the buttons, at every size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/ticket-fr/375x553-end.png` | PASS |
| I2 | Invariant | Public ticket: no unnecessary or long text | List the text drawn | Date, hour, venue, the band's message, two buttons | PASS |
| I3 | Inventory 45 | Panel: the poster is whole above the tab bar at 375 x 553 | `screens.ts`, then a wheel to the end, both languages | The poster ends at 466, its card at 483, and the bar starts at 496. At 320 x 568 they are 466, 483 and 511. Nothing scrolls at the four sizes that must fit. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/panel-fr/375x553-end.png` | PASS |
| I4 | Invariant | Panel: no unnecessary or long text | List the text drawn | Labels, buttons, « PDF, JPEG, PNG ou WebP », which names the accepted files | PASS |
| D2 | Inventory 45 | Panel at 320 px: the buttons beside the poster stay in their card | Measure the boxes at 320 x 568, both languages | The buttons end at 287, the card at 304. No button, text or picture of the card passes its edge at any of the six sizes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/panel-fr/320x568.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/panel-en/320x568.png` | PASS |
| D3 | Inventory 45 | Ticket with a poster on a sideways phone: the date and the hour stay on the ticket and can be read | Measure the text and scroll at 667 x 375, both languages | The ticket spans 225 to 442. "7:51 PM" ends at 422 and « 19 h 51 » at 422. After the scroll both are above the buttons. The same holds at the other five sizes, and in dark mode. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/ticket-en/667x375-end.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/ticket-fr/667x375-end.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1850/ticket-dark-667x375-end.png` | PASS |
| D4 | Seen | Public ticket: when the poster does not load, what stands in its place can be read | Abort the PNG request, open `/` at 375 x 553, light mode | A broken-image icon, and the text "Poster of the gig at Le Petit Bain" in `rgb(29, 25, 20)` on `rgb(13, 10, 7)`, a contrast of 1.1 to 1. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-593/docs/features/meta/lessons-from-pr-593/validation/visual-validation-2026-12-26-1850/D4-poster-not-loaded-375x553.png` | FAIL |

## Notes

- D4: the page check of the screenshot printed "These images did not render", which this run caused on purpose. The visitor sees a black block 325 px high with a broken-image icon and a text too dark to read. The date, the hour and the buttons still work. In dark mode the text is `rgb(241, 235, 223)` and can be read. This state was not tried in the report of 18:35. It is probably older than the branch, which is inferred: `main` was not opened to compare.
- On a sideways phone the tab bar still covers the end of the panel's poster (358 against a bar at 318). That is row 46 of the inventory, whose fix is in PR #595, so it has no row here.

## Verdict: FAIL
