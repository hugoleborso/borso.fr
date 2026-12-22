# Visual validation — Two modules Archipel shares with borso-fr and Last Loop Lépin

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T21:49:11Z
- Tooling: agent-browser 0.45.0
- Continues: [`visual-validation-2026-12-22-2135.md`](visual-validation-2026-12-22-2135.md)
- Scope: row D1 of that report and the spec's Behaviour 6, at commit `90b08861d`. D2 and D3 are defects seen while checking them. Production, `https://borso.fr`, was only read.
- Pointer: agent-browser's browser reports `hover: none`, like a touch screen. Rows marked *mouse* ran in a browser launched with `hover: hover` and a fine pointer.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen, recheck | The palette selector of the Mondrian studio stays inside its column | Open `/art/mondrian/?seed=DEADBEEF` at 1280 × 900 and measure the selector and the sliders | Both end at x = 301.1. Production's selector still ends at 324.3. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2146/D1-palette-1280.png` | PASS |
| 22 | Behaviour 6 | "The five palettes of the Mondrian studio stay inside their column from 961 px up" | Measure at 961, 1024, 1280, 1440 and 1920 px, then with a *mouse* at 961, 1024, 1180, 1280, 1340, 1360 and 1440 px | The selector's right edge equals the sliders' at every width, such as 295.0 at 961 px and 361 at 1920 px. No element passes the viewport. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2146/D1-palette-961.png`, `D1-mouse-1280.png` | PASS |
| 23 | Behaviour 6 | "in one row" | Count the distinct tops of the five buttons and the lines of each label, same widths | One row at every width. Each label is on one line inside its button, with about 4 px or more on each side at 961 px | PASS |
| 24 | Behaviour 6 | "with one line at each edge" | Read the computed borders at 961 px and up | The frame draws 1 px on the left and right. The last button has a right border of 0 px and the first a left border of 0 px. Each of the four inner divisions has one 1 px line | PASS |
| 25 | Behaviour 6, each state | The selector holds with each palette selected | Click the five palettes in turn at 961 and 1280 px, and at 1280 px in dark mode with reduced motion | Same edges and one row for all five, no clipped label, and the URL follows (`palette=muted`, `custom`). `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2146/D1-libre-1280-dark.png` | PASS |
| 26 | Behaviour 6, below 961 px | The change leaves narrower widths inside their column | Measure at 375, 480, 481, 700 and 960 px | Selector and sliders end at the same x, such as 353 at 375 px. Labels keep 12 px up to 481 px and 14 px at 700 and 960 px | PASS |
| D2 | Seen | On a phone, the lines between the options of both selectors are complete, with one line at each edge | `scripts/phone.sh` at 375 × 812, tap *Atelier*, tap *Libre*, read the computed borders | No line between *Classique* and *Sourde*, nor between *Nocturne* and *Jardin*. Two lines at the right edge of *Sourde* and *Jardin*. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/festive-knuth-c5cowa/docs/features/meta/archipel-shared-modules/validation/visual-validation-2026-12-22-2146/D2-segments-375.png` | FAIL |
| D3 | Seen | On a wide touch screen, each colour of the *Libre* palette shows its name | Open `?seed=DEADBEEF&palette=custom` at 1280 × 900 with `hover: none` | The black swatch covers the name *Couleur 1*. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/festive-knuth-c5cowa/docs/features/meta/archipel-shared-modules/validation/visual-validation-2026-12-22-2146/D3-libre-labels-1280.png` | FAIL |

## Notes

> *One bullet per FAIL or UNVERIFIABLE row, expanding what was observed and what was missing. PASS rows do not need a note. A defect is never a note: it is a `D` row. A bullet that is no row's expansion is a product question, and starts with `Question:`.*

- D2: production has the same computed borders at 375 px, so this branch did not cause it. *Classique* and *Nocturne* have a right border of 0 px, while *Sourde* and *Jardin* have 1 px beside the frame's own 1 px. *Jardin* also has no bottom line, while *Nocturne* has one. The animation selector shows the same shift: no line between *Fixe* and *Dérive*, none under *Dérive*, and two at the right of *Dérive*. In the page, the `legend` is the first child of each `fieldset`, so `button:nth-child(2)` matches the first button. That this explains the shift is inferred from the borders. The palette selector was measured with this shift at 375 and 480 px, and is correct from 481 px. The animation selector has it at 375 px and is correct at 480 px.
- D3: production gives the same positions, so this branch did not cause it. At 1280 px the five swatches wrap onto two rows, *Couleur 1* spans y = 807 to 817, and the fifth swatch starts at y = 810. The wrap was measured at 961, 1024, 1180, 1280 and 1340 px, and is gone at 1360 px. With a mouse the swatches fit on one row at every width measured, and the names are hidden at rest. At 375 px they also fit on one row.

## Verdict: FAIL
