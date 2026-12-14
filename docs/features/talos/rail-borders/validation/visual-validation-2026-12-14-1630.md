# Visual validation — The meander line and its cards stay inside their borders

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5180/
- Run at: 2026-12-14T16:39:38Z
- Tooling: agent-browser 0.45.0

Every row was checked at 375 × 812, device scale 3, in the light and the dark theme. The checks used screenshots, DOM rectangles (`getBoundingClientRect`) and pixel sampling of the PNGs. Pixel rules:

- A corner is whole when the pixel 1.5 CSS px inside each corner of the card's bounding box equals the page background.
- The line runs over a separator when the pixel at the lane on the separator row equals the line colour. The pixels 8 px left and 14 px right of it, and 3 px from each card edge, must equal the separator colour.
- Nothing of the line shows below the last station when every pixel on both lanes, from 12 px below the station centre to the row bottom, matches the row background at x = 30 within 12 RGB units. The only exception is the ring itself (≤ 14.7 px for the larger « now » ring).

Cards checked:

- `/` « Aujourd'hui »: « Tes 3 todos du jour ».
- `/` « Semaine »: the week card, 7 rows.
- `/todos` « Par moment »: « Aujourd'hui », « Cette semaine », « Plus tard » and « Sans date ».
- `/todos` « Par sujet »: « Revue Atlas », « Atelier Acme », « Serre » (« Rien d'ouvert ») and « Sans sujet ».

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Result | Every card keeps its rounded border whole | Screenshot every card on `/`, both `/` tabs, « Par moment » and « Par sujet », light and dark. Sample the four corner pixels of each card | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-14-1630/01-moment-light.png`, `02-moment-light-lower.png`, `04-sujet-light-top.png`, `05-sujet-light-sans-sujet.png`, `06-dark-first.png`, `07-moment-dark-lower.png`, `08-sujet-dark-top.png`, `09-sujet-dark-sans-sujet.png`, `10-jour-light.png`, `12-jour-semaine-light-end.png`, `13-jour-dark.png`, `14-jour-semaine-dark-end.png`. 4/4 corners equal the page background on every fully visible card (page `236,214,187` light, `17,22,20` dark). Card `border-radius: 16px; overflow: hidden` | PASS |
| 02 | Result | The line stops at the last station | Pixel profile below each card's last station, both lanes, light and dark | Run on 01, 02, 04, 05, 06, 07, 08, 09, 10, 12, 13, 14: 0 differing pixels past the ring on every card. Last-row line rect ends 2 px above the station centre (e.g. « Appeler la banque » line `[46,223,48,244]`, station centre y 246) | PASS |
| 03 | Result | The line runs unbroken over the separators between rows | Sample the pixel at the lane on every separator row | Every junction on every card: the on-separator pixel equals the line colour (light `169,130,95` / now `180,86,31`, dark `110,96,79` / now `227,129,74`). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-14-1630/21-zoom-today-card-junction-and-last-station.png`, `23-zoom-dark-junction.png` | PASS |
| 04 | Result | A card without rows (« Rien d'ouvert ») keeps its border whole | « Par sujet », « Serre » card, light and dark | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-14-1630/04-sujet-light-top.png`, `08-sujet-dark-top.png` | PASS |
| 05 | Behaviours | B1 The card's border is whole all around, its four corners rounded | Same as 01, plus the rounded bottom-left corner zoomed on the « Semaine » week card | Same as 01. Week card top-left corner intact beside the « lun. 14 » ring (`11-jour-semaine-light.png`) | PASS |
| 06 | Behaviours | B1 No row's background, line or station paints outside it | Run a script listing every descendant of each rail card whose rect passes the card's rect, on `/`, « Semaine », « Par moment » and « Par sujet », light and dark | Every run: `"escapes":[]` (1, 1, 4 and 3 cards) | PASS |
| 07 | Behaviours | B2 On the last row of a card, the line ends at that row's station. Below the last station, nothing of the line shows | Pixel profile as in 02, on todo rows, week-day rows and awaited (dashed) rows | 0 differing pixels on all 12 screenshots. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-14-1630/22-zoom-awaited-last-station.png` shows the line stopping at the dashed ring | PASS |
| 08 | Behaviours | B2 A card with one row shows its station and no line | « Par moment » « Plus tard » and « Par sujet » « Atelier Acme » (one row each), light and dark | `[data-meander-line]` is absent from the row (`line: null`). No lane pixel differs below the station. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-14-1630/02-moment-light-lower.png`, `04-sujet-light-top.png`, `07-moment-dark-lower.png` | PASS |
| 09 | Behaviours | B3 On every other row, the line runs from the top of the row to its bottom | Compare middle rows' line rect with the `li` rect | e.g. « Préparer la démo Atlas » li `[415→512]`, line `[414→512]`. All 5 middle rows of the week card span top-1 to bottom (`m11`). First rows run from the station (top+20) to the row bottom | PASS |
| 10 | Behaviours | B3 Between two rows, its right-angle turn lies on the separator itself, covering it | Compare the turn rect with the separator's 1 px row, and sample the separator pixels under the turn | The turn rect is 2 px tall starting at the separator's y (e.g. separator y 223–224, turn `[40,223,48,225]`). The 3 pixels sampled along the turn on the separator row equal the line colour at every junction, light and dark | PASS |
| 11 | Behaviours | B4 The separator is drawn under the line, and the line is continuous through the junction | Pixel at the lane on the separator row | Line colour at every junction (see 03) | PASS |
| 12 | Behaviours | B4 The separator shows on both sides of the line, from the card's left edge to its right edge | Separator pixels at card-left+3, lane-8, lane+14 and card-right-3. `li` rect against the card's inner edges | All four equal the separator colour (light `210,179,147`, dark `61,58,51`) at every junction. `li` spans `17→358` inside a `16→359` card with a 1 px border | PASS |
| 13 | Behaviours | B5 The last row of a card has no separator under it | Computed `border-bottom-width` of each last `li` | `0px` on every card's last row. Every other row has `1px` | PASS |
| 14 | Behaviours | B6 Swiping a todo row right or left still reveals its action colour inside the row | Real touch swipes through `scripts/phone.sh swipe`, recorded. Right +110 px and left −130 px, light, and right +110 px, dark | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-14-1630/15-swipe-right.gif`, `16-swipe-last-row.gif`, `17-swipe-dark.gif`. Green check or undo on the left and red bin on the right, inside the row band, between its separators | PASS |
| 15 | Behaviours | B6 … and nothing of it shows outside the card | Zoom the mid-swipe frame (frame 50 light, frame 52 dark) on the bottom-left rounded corner of a last row (« Relire la recette Acme ») | The green fill follows the card's rounded corner in both themes. `16-swipe-last-row.gif`, `17-swipe-dark.gif` | PASS |
| 16 | Behaviours | B7 In « Par sujet », the line runs through a topic's todos and then its awaited commitments (dashed stations) as one line | « Revue Atlas » (2 todos, 1 awaited) and « Sans sujet » (5 todos, 1 awaited), light and dark | Junction pixels hold the line colour at the todo→awaited junctions. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-14-1630/04-sujet-light-top.png`, `05-sujet-light-sans-sujet.png`, `08-sujet-dark-top.png`, `09-sujet-dark-sans-sujet.png` | PASS |
| 17 | Behaviours | B7 B2 applies to the last of them, whether a commitment | Pixel profile below the dashed last station of « Revue Atlas » and « Sans sujet » | 0 differing pixels. `22-zoom-awaited-last-station.png` | PASS |
| 18 | Behaviours | B7 B2 applies to the last of them, whether a todo | The seed has no multi-row topic ending in a todo, so I added two todos with `sujet = second-brain/organisations/acme` (ids `vv-railborders-1` with a long text, and `vv-railborders-2`) to the local DB through `psql`, checked « Atelier Acme » in light and dark, then deleted them | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-14-1630/19-sujet-acme-three-todos-light.png`, `20-sujet-acme-three-todos-dark.png`. Both junctions hold the line colour. 0 pixels below the last station. Corners whole. No escapes | PASS |
| 19 | Behaviours | Each behaviour holds at 375 × 812 (no element past the viewport) | List the elements whose right edge passes `innerWidth`, on `/`, « Semaine », « Par moment » and « Par sujet », light and dark. The app ships one locale (`fr`) | `"over":[]` on all 8 runs | PASS |
| 20 | Reachability | Todos listed on these cards can be created | Fill « Nouvelle tâche » on `/todos` and press Enter | « Tâche témoin pour glisser » appeared under « Sans date ». It was swiped away and removed afterwards | PASS |
| 21 | Reachability | Awaited commitments listed in « Par sujet » can be created | No creator on the screen. `apps/talos/PRODUCT.md`: « Scheduled agent runs keep a private Git repository of notes, tasks, commitments and proposals up to date. » | PRODUCT.md line 20 | PASS |
| 22 | Pixel content | No broken image on any captured screen | `scripts/browser/broken-images.sh` after every screenshot, on the main and phone sessions | Exit 0 on every run | PASS |

## Notes

- Not a FAIL, an observation outside the spec's assertions. During a swipe, the swiped row's segment of the meander line and its turn move sideways with the row, so the line looks broken for the length of the gesture. It snaps back on release. Frames 66–67 of `15-swipe-right.gif` show the line at x ≈ 140 while the rows above and below keep it at x ≈ 41. B6 only asks about the action colour, so this is a product question for Hugo: should the line stay put while the row slides?
- Not a FAIL. At the « now » to « ahead » junction (« Appeler la banque » → next row, « lun. 14 » → « mar. 15 »), the line is orange down to the separator and brown on the separator and below. It does not break. Its colours are out of scope.
- Local data. I added and then deleted three todo rows (« Tâche témoin pour glisser », `vv-railborders-1`, `vv-railborders-2`). « Relire la recette Acme » was checked by the light swipe and unchecked again by the dark swipe, so the seed is back to its starting state.

## Verdict: PASS
