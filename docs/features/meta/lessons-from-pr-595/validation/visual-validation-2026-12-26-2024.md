# Visual validation — Lessons from PR #595, row 46

- Spec: [`../inventory.md`](../inventory.md), row 46
- App: pragma, at http://localhost:5174, the production build of 897d17a83
- Run at: 2026-12-26T20:57:07Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-1955.md`](./visual-validation-2026-12-26-1955.md)

Only D1 of that report was rechecked, in English and in light mode, with every control of the gear stage. The arrow works again. D2, D3 and D4 are defects seen on the way. This branch does not bring D3 or D4, whose components it does not change.

## Test data

The data is that of [`visual-validation-2026-12-26-1955.md`](./visual-validation-2026-12-26-1955.md), created again with its `data.py`. The seeded concert at "Le Petit Bain" and its 4 gear items served first. This line was added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Gear items with a place on the stage | `STAGE_OBJECTS`, `apps/pragma/domain/stage-plot.core.ts` | 15 items named "Item" and their object: 12 that the stage names first, such as `lead-voice-mic` and `console`, and `cable-1`, `cable-4`, `cable-6`. Without them "Names" has almost nothing to hide |

## Assertions

Every touch is a real one, sent by `scripts/browser/touch-tap.ts`. "Free" means that `elementFromPoint` gives the control on every point sampled inside its shape.

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1a | Row 46 | On a phone on its side, a tap on the arrow over the gear stage leads back to the concert | Touch on the arrow at 667x375, 568x320 and 812x375, at 667x375 with the install banner, and at 667x375 with insets of 50 px left and right and 34 px at the bottom | Each leads to `/sessions/<id>?view=details`, and nothing covers the link. Seven touches across the disc, from x=14 to x=51, each with a radius of 1 and of 12 px, all lead there too. Touches beside it, at 3,30, 150,30 and 32,65, leave the address alone. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-667x375-open.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-667x375-after-arrow.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-667x375-banner-after-arrow.png` | PASS |
| D1b | Row 46 | The full screen button takes a touch | Touch on it, then on the cross that replaces it, in the states of D1a, at 375x553, 390x650, 412x720, 320x568 and 1280x720, and starting from full screen | The address gains `?stage=full`, then loses it. Both are free. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-667x375-toggled.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-375x553-toggled.png` | PASS |
| D1c | Row 46 | "Cables", "Names" and "Musicians" take a touch | Touch on each, off then on, in the states of D1b, in the page and in full screen | `aria-pressed` turns to `false`, then back to `true`, every time, and all three are free. With the 15 items, "Names" takes the names on the stage from 3 to 0 and back at 667x375, and from 8 to 0 and back in full screen. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-gear-667x375-open.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-gear-667x375-full-open.png` | PASS |
| D1d | Row 46 | The seven views take a touch | Touch on "Top", "Guitar", "Drums", "Piano", "Bass", "Console", then "Audience", in the same states | Each moves the camera: 20 % of the pixels of the stage or more change, against 0 % when nothing is touched. With the install banner the second row starts under the edge of the screen at 667x375, and a scroll brings it in full. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-568x320-open.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-667x375-banner-open.png` | PASS |
| D1e | Row 46 | No control of the stage covers another | Compared every pair of boxes in the states above, and with an item's card open at 667x375, 375x553 and 390x650 | No two boxes meet, and every control is free with the card open. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-card-375x553.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-2024/D1-667x375-insets-open.png` | PASS |
| D2 | Seen | The whole disc of the arrow leads back | Mouse click at x=14, 17, 32, 47 and 51, y=30, at 667x375 | Only x=32 leads back. The disc is 44 px wide and the link in it 24 px. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-595/docs/features/meta/lessons-from-pr-595/validation/visual-validation-2026-12-26-2024/D2-disc-edge-after-click.png` | FAIL |
| D3 | Seen | A word is never cut in two on the card of a gear item | Opened the card of "Item console" at 667x375 and 812x375 | "Nobody" is written "Nobo" then "dy". `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-595/docs/features/meta/lessons-from-pr-595/validation/visual-validation-2026-12-26-2024/D3-item-card-667x375.png` | FAIL |
| D4 | Seen | A word is never cut in two in the list of gear | Opened the gear page at 667x375 with insets of 50 px left and right | "Multiprise" is written "Multipri" then "se". `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-595/docs/features/meta/lessons-from-pr-595/validation/visual-validation-2026-12-26-2024/D4-gear-list-667x375-notch.png` | FAIL |

## Notes

- **D2.** This one needs a mouse. Every touch on the same points led back, because Chromium moves a touch to the nearest link. Safari on an iPhone was not tried. The disc is the `rounded-pill bg-stage-scrim px-3` wrapper in `apps/pragma/site/src/components/organisms/ConcertStage.tsx`, from x=12 to 56. The link starts at 20 and ends at 44, so 8 px of the disc are dead on the left and 12 px on the right. The full screen button beside it answers on its whole disc. The arrow shows only in a window under 1024 px wide and 512 px high, held sideways, so a mouse meets it there in a small window or on a phone with a mouse.
- **D3.** To see it, hold the phone sideways, open the gear of a concert and tap an item nobody has. The picker of "Who has it" shares one line with "Installed" and its box, which leaves the name 34 px. The text is in a `line-clamp-2 min-w-0 leading-tight break-words` span. At 375x553 the word is whole. The branch does not change `StageItemCard.tsx`.
- **D4.** The insets are those of a phone with a notch, set by hand in Chromium. The column keeps 50 px free on the right, and the name of the item gets what the picker and the box leave. Without insets the word is whole. "Multiprise" comes from the seed.

## Verdict: FAIL
