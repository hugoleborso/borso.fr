# Visual validation — Two modules Archipel shares with borso-fr and Last Loop Lépin

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T21:55:05Z
- Tooling: agent-browser 0.45.0
- Continues: [`visual-validation-2026-12-22-2146.md`](visual-validation-2026-12-22-2146.md)
- Scope: rows D2 and D3 of that report and the spec's Behaviour 6 and 7, at commit `da907fd02`. D4 is a defect seen while checking them. Production, `https://borso.fr`, was only read.
- Pointer: agent-browser's browser reports `hover: none`, like a touch screen. Checks marked *mouse* ran in a browser launched with `hover: hover` and a fine pointer.
- Line check: a page script adds the computed borders on both sides of every division and edge, and lists each sum that is not 1 px. Run on production at 375 px, it lists the eight faults of D2.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D2 | Seen, recheck | On a phone, the lines between the options of both selectors are complete, with one line at each edge | `scripts/phone.sh` at 375 × 812, tap *Atelier*, tap each of the nine options, run the line check after each tap | No fault after any tap, and each tapped option became the selected one. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2151/D2-segments-375.png`, and with dark mode and reduced motion `D2-segments-375-dark.png` | PASS |
| D3 | Seen, recheck | On a wide touch screen, each colour of the *Libre* palette shows its name | Open `?seed=DEADBEEF&palette=custom` at 1280 × 900 with `hover: none`, compare the rectangle of each name with every swatch and name | *Couleur 1* ends at y = 817.1 and the fifth swatch starts at 828.1. No overlap. Production still overlaps. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2151/D3-libre-names-1280.png` | PASS |
| 27 | Behaviour 6 | "The five palettes of the Mondrian studio stay inside their column from 961 px up" | Select each palette in turn at 961, 1280, 1440 and 1920 px, compare the right edges of the selector and the sliders | Equal every time: 295.0, 301.1, 338.8 and 361.0. No element passes the viewport at any width measured. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2151/27-palette-961.png` | PASS |
| 28 | Behaviour 6 | "in one row with one line at each edge" | Line check and count of rows at 961, 1180, 1280, 1340, 1360, 1440 and 1920 px, and with a *mouse* at 961, 1280 and 1440 px | One row, no fault, and each label on one line inside its button | PASS |
| 29 | Behaviour 7 | "On a phone, each option of the palette and animation selectors is separated from the next by one line, with one line at each edge" | Line check at 320, 360, 375, 380, 381, 390, 430 and 480 px, then 481, 520, 521, 700 and 960 px, and with a *mouse* at 375 px | No fault at any width, on both sides of the layout changes at 381 and 481 px | PASS |
| 30 | Behaviour 7 | "On a touch screen the name under each colour stays readable when the colours take two rows" | Find the widths where the *Libre* colours wrap, compare the rectangle of each name with every swatch, name and the line below | They wrap at 320, 961, 1180, 1280 and 1340 px. No overlap, with 11 px between a name and the swatch under it, and an opacity of 0.7. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2151/D3-libre-names-320.png` | PASS |
| D4 | Seen | On a wide screen, the arrow of the *Composer* button of the studio column stays beside its word | Measure the button at 13 widths from 320 to 1920 px with `hover: none` | The arrow drops alone under *Composer* at 961, 1024, 1180 and 1280 px, and both buttons grow from 51 to 72 px high. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/festive-knuth-c5cowa/docs/features/meta/archipel-shared-modules/validation/visual-validation-2026-12-22-2151/D4-compose-arrow-1280.png` | FAIL |

## Notes

> *One bullet per FAIL or UNVERIFIABLE row, expanding what was observed and what was missing. PASS rows do not need a note. A defect is never a note: it is a `D` row. A bullet that is no row's expansion is a product question, and starts with `Question:`.*

- D4: production gives the same measure at 1280 px, a button 130 px wide and 72 px high with the arrow below, so this branch did not cause it. The spec does not name it. The arrow is beside the word at 320, 375, 520 and 960 px, and again at 1340, 1360, 1440, 1600 and 1920 px. It was not measured with a mouse.
- Question: on a touch screen, should the *Libre* swatches show the exact colour? A grey veil under the pencil covers them all the time, so *Papier* looks grey in the column while it is white in the painting. With a mouse the veil is written to appear only on hover. Production was not compared on this point.

## Verdict: FAIL
