# Visual validation — Two modules Archipel shares with borso-fr and Last Loop Lépin

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T21:59:28Z
- Tooling: agent-browser 0.45.0
- Continues: [`visual-validation-2026-12-22-2151.md`](visual-validation-2026-12-22-2151.md)
- Scope: row D4 of that report and the spec's Behaviour 8, at commit `27939ce1b`.
- Pointer: agent-browser's browser reports `hover: none`, like a touch screen. Checks marked *mouse* ran in a browser launched with `hover: hover`.
- Measure: a page script compares the rectangle of the word with the rectangle of the arrow, once the fonts are loaded. "Beside" means the same line and the arrow to the right of the word.
- Language: the site loads French only, so no other label was measured.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D4 | Seen, recheck | On a wide screen, the arrow of the *Composer* button of the studio column stays beside its word | Open `/art/mondrian/?seed=DEADBEEF`, measure at the four widths that failed, 961, 1024, 1180 and 1280 px, with `hover: none` and with a *mouse* | Beside at all four, with both pointers. Both buttons are 51 px high, not 72. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2157/D4-compose-arrow-1280.png` | PASS |
| 31 | Behaviour 8 | "The arrow of the studio's *Composer* button stays beside its word at every width" | Measure the column's button at 320, 375, 520, 521, 700, 960, 961, 962, 1000, 1024, 1100, every 10 px from 1120 to 1270, 1280, 1281, 1340, 1440, 1600 and 1920 px. Measure the button under the painting, shown up to 960 px, at 320, 375, 520, 521 and 960 px | Beside at every width measured, for both buttons. The column's button is tightest at 1230 px, with 13.9 px left on each side. There, *mouse* hover moves the arrow 3 px and leaves 10.9 px. *Télécharger* stays on one line inside its button at the widths where it was read. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-2157/B8-compose-961.png`, `B8-compose-hover-1230.png`, with dark mode and reduced motion `B8-compose-1230-dark.png`, and `B8-compose-375.png` | PASS |
| 32 | Behaviour 8 | The *Composer* button still composes on a phone | `scripts/phone.sh` at 375 × 812, tap *Atelier*, tap *Composer* in the panel | Real touch on target. The URL seed went from `DEADBEEF` to `B6008FA4` | PASS |

## Notes

> *One bullet per FAIL or UNVERIFIABLE row, expanding what was observed and what was missing. PASS rows do not need a note. A defect is never a note: it is a `D` row. A bullet that is no row's expansion is a product question, and starts with `Question:`.*

- Question: on a phone, should the *Fermer* button stay over the studio panel while it scrolls? It covers what passes under it at the top right, such as the end of the line beside *Palette* in `B8-compose-375.png`. Scrolling uncovers it. Production was not compared.

## Verdict: PASS
