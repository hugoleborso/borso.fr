# Visual validation — Inventory of PR #523, recheck of D1

- Continues: [`visual-validation-2026-12-17-1420.md`](visual-validation-2026-12-17-1420.md)
- Spec: [`../inventory.md`](../inventory.md)
- Dev URL: http://localhost:5174/
- Run at: 2026-12-17T14:33:42Z
- Tooling: agent-browser 0.45.0

Setup. The dev server serves the main checkout, on `claude/lessons-from-pr-523`. Its `apps/pragma/site/src/lib/stage-label-placement.core.ts` is identical to the branch head `69f420417` (`diff` empty). I reseeded with `POST /api/__test/seed` (200) and added no row. Desktop is signed in as hugo through the form at 1440×900. The phone is `scripts/phone.sh start` at 375×812, signed in as lea, and every selection is a real tap (`isRealTouch: true`, `problems: []`).

Placement is measured with `getBoundingClientRect()` on each visible `[data-stage-label]` and each layer button of the region "Stage in 3D". `elementFromPoint` returns `CANVAS` on every label point at both widths, because the label carries `pointer-events-none`, so the cover test is the rectangle overlap and the screenshot.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen (1420 report) | At 375 px, the label of a selected stage object is readable, not covered by the layer buttons | Real tap on "Show Caisse claire", en, light | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1429/D1c-phone-tap-caisse-claire.png`. Label "Caisse claire" top 155, bottom 175, left 145.5, right 229.2. "Cables" top 107, bottom 151, left 138, right 203.4. Overlap with any button: none, 4 px gap. The whole label reads above the drum | PASS |
| D1.1 | D1, second placed item | Same at 375 px for "Sono" | Back to "The whole list", real tap on "Show Sono" | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1429/D1d-phone-tap-sono.png`. Label "Sono" top 155, bottom 175, left 167, right 207.9. Buttons bottom 151. Overlap: none | PASS |
| D1.2 | D1, at 1440 px | At 1440 px the label of a selected object stays clear of the layer buttons | "Show Caisse claire", then "Show Sono" | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1429/D1a-desktop-caisse-claire.png` (label top 249.1, bottom 269.1; buttons bottom 195), `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1429/D1b-desktop-sono.png` (label "Sono" top 199, bottom 219, left 611.5, right 652.4; buttons bottom 195, left from 759). Overlap: none | PASS |
| D1.3 | Edge, 375 px, fr, dark | French toggles ("Câbles", "Noms", "Musiciens") and dark mode keep the label clear | `pragma.locale` = `fr`, `set media dark`, reload, real tap on "Voir Caisse claire", overflow script | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1429/D1i-phone-fr-dark-caisse-claire.png`. Label top 155, bottom 175. "Câbles" bottom 151. Overlap: none. Toggles stay on one row. Overflow script: `["BUTTON Piano","BUTTON Basse","BUTTON Console"]`, all in the camera pill row (`overflow-x: auto`, `scrollWidth` 538, `clientWidth` 375), so they scroll | PASS |
| D1.4 | Edge, 1440 px, fr, dark | Same at 1440 px | Same locale and media, "Voir Caisse claire" | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1429/D1k-desktop-fr-dark-caisse-claire.png`. Label top 249.1, bottom 269.1. Buttons bottom 195. Overlap: none. Overflow script: `[]` | PASS |
| D1.5 | Edge, motion | The label never passes under the layer buttons while the camera flies to the object | Real tap on "Voir Caisse claire" at 375 px, six label measures during the flight | Label top 220.5, 202, 174.4, 155, 155, 155. Overlap with a button at each sample: none | PASS |
| D1.6 | Edge, reduced motion | With `prefers-reduced-motion`, the label lands clear at once | `set media dark reduced-motion`, reload, real tap on "Voir Sono", measure after 800 ms | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1429/D1j-phone-reduced-motion-sono.png`. Label top 155, bottom 175. Buttons bottom 151. Overlap: none | PASS |
| D1.7 | Edge, other camera | With an object selected, the Top view keeps its label clear of the buttons | "Show Sono", then real tap on "Top", at 375 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-17-1429/D1g-phone-names-on-top.png`. Label "Sono" top 332, bottom 352, left 15, right 55.9, by the speaker at the lower left. Overlap: none | PASS |

## Notes

- `agent-browser errors` was empty on the phone session after the runs.

## Verdict: PASS
