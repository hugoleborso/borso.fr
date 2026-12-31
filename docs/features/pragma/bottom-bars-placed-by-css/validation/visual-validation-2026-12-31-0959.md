# Visual validation — Pragma's bottom bars are placed by CSS

- Continues: [`visual-validation-2026-12-31-0926.md`](visual-validation-2026-12-31-0926.md)
- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: borso-fr at `http://localhost:5173/` and pragma at `http://localhost:5174/`, production builds of commit `048ddaed8`. The run this one answers had no FAIL row on talos, skull-king, archipel, mois-des-darons, last-loop-lepin and borsouvertures
- Run at: 2026-12-31T10:08:00Z
- Tooling: agent-browser 0.45.1 (Chromium). The states were driven by a Playwright script on the repository's Chromium, with agent-browser screenshots of both sites for the page checks, which reported nothing

How the states were made. Rows 28 and D1 ran on the same builds with the answers of each site's screen walk. `visualViewport.offsetTop` and `height` were replaced on the live page and its events sent, because Chromium neither slides a page nor draws a keyboard. A place "on the glass" is the element's rectangle less the slide. In the slid phone pictures a style moves the page up by the slide. The rectangles were read without that style. No row was seen on an iPhone.

## Test data

The data is in [`visual-validation-2026-12-29-2230.md`](visual-validation-2026-12-29-2230.md) and [`visual-validation-2026-12-31-0926.md`](visual-validation-2026-12-31-0926.md). Lines added:

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Mondrian settings | `false: RAIL_PARKED_ABOVE_VIEWPORT_CLASS_NAME,` in `apps/borso-fr/site/src/art/mondrian/mondrian-labels.core.ts` | Closed, opening, open, closing |
| Phone sizes for them | None | 375 x 553, 390 x 650, 412 x 720, 320 x 568, 667 x 375, and 375 x 667 and 430 x 932 as in the last run |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 28 | Behaviour 7 | "While a field is typed in on a phone, no `pinned` element takes the slide back, whatever edge holds it" | Pragma `/catalog` at 375 x 667, touch on the search field, 300 px keyboard, page slid by 200 px, then the focus taken away | While typing the header reads `translate: none`, at 0 to 117 px, then -200 to -83 on the glass once slid. The strip and the tab bar are hidden. After typing, under a slide of 79 px, header 0 to 117, strip 531 to 611, bar 610 to 667, as at rest. `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/28-catalog-still.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/28-catalog-slid.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/28-catalog-typing.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/28-catalog-typing-slid.png` | PASS |
| D1 | Seen | On Mondrian, the « Fermer » button covers no control of the settings once the page is slid | `/art/mondrian/` at 375 x 667, settings open, slides of 79 and 237 px | Settings 0 to 515.5 and button 16 to 60 on the glass, still and at both slides. The button crosses no tab, slider or button. It crosses 67 x 3 px of the empty right end of the title box, the same without a slide. `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/D1-mondrian-open-still.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/D1-mondrian-open-slid.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/D1-mondrian-open-slid-237.png` | PASS |
| 41 | Behaviour 7 | "an element held on the screen is `pinned` and takes the slide of the page back": Mondrian on a phone, settings closed | Seven phone sizes, slides of 0, 79 px and 37 % of the height | The settings end 3.7 to 5.7 px above the glass and are `visibility: hidden`, the same at each slide. Button 16 to 60. `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-closed-slid-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-closed-slid-79.png` | PASS |
| 42 | Behaviour 7 | The same, settings opening and closing | Same sizes and slides, each frame read for 700 ms. Then a slide of 79 px that arrives 150 ms into the opening | The settings move one way only, from above the glass to 0 px and back, along the same curve with and without a slide: at 375 x 667 and 83 ms, -157.5 px at 0 and at 79 px. The late slide makes no jump. The button stays at 16 px. Frozen at 100 ms, the settings are at -121.8 to 393.7 px with and without the slide. `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-opening-slid.gif`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-opening-slid-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-opening-slid-79.png` | PASS |
| 43 | Behaviour 7 | The same, settings open | Same sizes and slides, then the *Palette* tab with the focus on a colour field. Opened and closed by a real touch at 375 x 812 | Settings from 0 px, button 16 to 60, the same at each slide. A colour field in focus keeps the slide taken back. `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-open-slid-0.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-open-slid-79.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-open-slid-247.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-palette-slid-79.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-touch-open.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-phone-touch-closed.png` | PASS |
| 44 | Behaviour 7 | Mondrian on a computer: the settings stay in place | 1280 x 720 and 1440 x 900, at rest, with an announced slide of 79 px, and with the closed and open states switched by script | The settings are a `sticky` column over the whole height, 0 to 720 of 720 px, always shown. The button is not drawn, so closed, opening and open look the same: no frame moves. The announced slide moves nothing. The page is 720 of 720 px high. `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-computer.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-computer-rest.png`, `https://screenshots-pr-<n>.preview.borso.fr/bars-2026-12-31-0959/07-mondrian-computer-slid.png` | PASS |
| 45 | Command | The Mondrian screens fit | `pnpm screens borso-fr --only mondrian` | `borso-fr: no defect on 16 screens and sheets, 96 measures, 9 s` | PASS |

## Notes

- Question: at 961 px wide and more, a tablet also gets the `sticky` column of row 44, which does not take a slide back. If iOS slid the page there, the settings would go up with the whole page, and no button would cover them. The spec names a phone for the slide while typing and does not name a tablet. Should the column take the slide back there too? I did not measure a tablet.

## Verdict: PASS
