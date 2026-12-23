# Visual validation — Every borso.fr screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5176/
- Run at: 2026-12-23T04:27:33+00:00
- Tooling: agent-browser 0.45.0
- Continues: docs/features/borso-fr/screens-fit/validation/visual-validation-2026-12-23-0350.md

Recheck of I4, I6, D1, D2 and every spec row on the three screens the fix touched. Row 27 keeps its earlier verdict without a new check. Rows 18, 28 and I2 carry over the one part they name.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 1 | "The panel shows its title, the three tabs, the controls of the chosen tab, then Compose and Download" | Open the studio, read the panel in each tab, 375 and 1280 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/01-studio-composition-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/01-studio-libre-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/01-studio-libre-1280.png` | PASS |
| 02 | Behaviour 1 | Compose and Download "stay in reach from every tab" | Real touch on both from each tab at 375 | Seed 9DE54276, then CB739B74, D055B0A7, CBB336DB, and three `mondrian-<seed>.png` downloads requested. Buttons at y = 446 at 375, 481 to 482 at 1280 | PASS |
| 03 | Behaviour 1 | "It opens on Composition" | Load, read the pressed tab | `aria-pressed=true` on Composition at both sizes | PASS |
| 04 | Behaviour 1 | "The five custom colours fit in Palette" | Palette, then Libre, both sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/01-studio-libre-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/01-studio-libre-1280.png`. Five swatches, one row at 375, two rows at 1280, all inside the panel | PASS |
| 05 | Behaviour 1 | "Nothing scrolls at either size" | Turn the wheel over the panel in each tab, and in Libre | Panel 515/515 at 375 and 720/720 at 1280, page 667/667 and 720/720, no scroller | PASS |
| 06 | Behaviour 1 | "Every control keeps its name" | Read each name in the panel | Complexité, Épaisseur du trait, Équilibre des couleurs, the 5 palettes, Modifier Couleur 1 to 3, Papier, Encre, the 4 animation modes, Composer, Télécharger | PASS |
| 07 | Behaviour 1 | Every control "stays at least 44 px high" | `getBoundingClientRect()` on each control | Tabs, segments, sliders and swatch labels 44.0, action buttons 45 and 51. The colour input inside its 44 px label is 42 | PASS |
| 08 | Behaviour 1 | The three tabs and their controls answer a finger | Real touch on Atelier, Composition, Palette, Libre, Animation, Cascade at 375 | Each touch reached its target, and the chosen tab or mode took effect | PASS |
| 09 | Behaviour 1 | Settings survive a change of tab | Sliders to their maximum, Couleur 1 to `#00ff88`, switch tabs and return | 60 champs, 14 px, 100% and `#00ff88` kept | PASS |
| 10 | Product choice | "The two paragraphs of the panel go" | Read the text of the panel in each tab | Neither paragraph present | PASS |
| 11 | Product choice | "The hint on how to compose stays under the painting" | Read the text under the painting | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/01-painting-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/D1-mondrian-1440.png`. "Appuyez sur espace pour composer" | PASS |
| 12 | Product choice | "Pressing Cascade shows it" | Press Cascade, wait 9 s | Seed went from CBB336DB to 52B76B24 without a press | PASS |
| 13 | Behaviour 2 | The Close button "becomes 44 px" | Menu, Demande de date, measure, tap Fermer, both sizes | Height 44 at both sizes, `dialog.open` is false after the tap. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/I6-date-request-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/I6-date-request-1280.png` | PASS |
| 14 | Behaviour 3 | The seven French texts read as written | Compare the table with `fr.json`, then `fr.json` with the rendered page | Seven of seven equal the table. The six notes are present in their months, and the project line in L'année. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/I4-year-375.png` | PASS |
| 15 | Behaviour 3 | The seven English texts read as written | Load `en.json` into the running page, same comparison | Seven of seven equal the table and are rendered. The site itself loads only French | PASS |
| 16 | Behaviour 3 | The listed keys are deleted | Read `fr.json` and `en.json` | No `subtitle-*-de-stijl`, no `mondrian.credit`, no `filmstrip` key in either | PASS |
| 17 | Behaviour 4 | "The title, the edition and the two tabs stay at the top" | Both tabs, both sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/I4-month-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/I4-year-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/04-month-1280.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/04-year-1280.png` | PASS |
| 18 | Behaviour 4 | "smaller than today" | Read the title size | 28 px at 375, 56 px at 1280. The size on `main`, 96 px and more, is carried over from the earlier report | PASS |
| 19 | Behaviour 4 | "The month opens first" | Load `/12-travaux/` | `aria-selected=true` on Le mois, December 2026 chosen | PASS |
| 20 | Behaviour 4 | "the twelve months, all visible without sliding at both sizes" | Count month buttons wholly inside the view, 24 months | 12 of 12 each time at both sizes, and at 768, 1024, 1100 and 1279 px wide | PASS |
| 21 | Behaviour 4 | "the challenges of the chosen month as one list, the only thing that scrolls" | Open the 24 months at both sizes, real touch swipe on May 2025 | Page never taller or wider than the view. Only the `<ol>` overflows (10 months at 375, 5 at 1280), its end reachable. The swipe moved the list by 235 px and the page by 0. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/04-may-2025-375.png` | PASS |
| 22 | Behaviour 4 | "The year shows the project line, the score of the edition and what else the page says of the year" | L'année, 2026 read, 2025 measured | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/I4-year-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/04-year-1280.png`. Score, bar, three counts, edition title and subtitle, project line | PASS |
| 23 | Behaviour 4 | In The year "nothing scrolls" | Both editions, both sizes | No scroller, nothing below the fold, page 667/667 and 720/720 | PASS |
| 24 | Behaviour 4 | "Every challenge, photo, note, figure and edition of today stays reachable" | Compare the page with the site's own data in the 24 months, both sizes | No title, note or proof missing, no broken image, both editions selectable | PASS |
| 25 | Behaviour 4 | "A change of month or edition keeps the tab" | Touch 2025 and May from Le mois, then 2026 from L'année | Le mois stays selected on Mai. L'année stays selected and shows 2026 | PASS |
| 26 | Product choice | "The hint click to bring into focus goes" | Read the page | Text absent. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/04-month-1280.png` | PASS |
| 27 | Reachability | Each list has a way to gain a record | Carried over | Not rechecked. Static site, challenges are written in `labours-2025.ts` and `labours-2026.ts` | PASS |
| 28 | Edge | Dark mode and reduced motion | Labours in dark mode, studio with reduced motion | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/05-dark-labours.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/05-reduced-motion-studio.png`. The studio in dark mode is carried over | PASS |
| I1 | Invariant | No scroll, Mondrian studio | Painting, and the panel in each tab, 375 x 667 and 1280 x 720 | Rows 05 and D1 | PASS |
| I2 | Invariant | No unnecessary or long text, Mondrian studio | Read all French texts | Control names, wordmark, screen tag, and the compose hint the spec keeps. None over two lines. English is carried over | PASS |
| I3 | Invariant | No scroll except one list, twelve labours | Both tabs, 375 x 667 and 1280 x 720 | Rows 21 and 23 | PASS |
| I4 | Invariant | No unnecessary or long text, twelve labours | List the texts, count lines at 375 in the 24 months, both languages | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/I4-month-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/I4-year-375.png`. The three repeated lines are gone. No text passes two lines | PASS |
| I5 | Invariant | No scroll, home with the menu and the date request open | Both sizes | Page 667/667 and 720/720 in each state | PASS |
| I6 | Invariant | No unnecessary or long text, date request | Count the lines | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/I6-date-request-375.png`. "Plus de demande de date ici. Bisous quand même." takes two lines at 375 and at 1280 | PASS |
| D1 | Seen | The Mondrian page scrolled on larger laptop and desktop screens | Four compositions at 14 sizes from 768 x 1024 to 2560 x 1440, turn the wheel | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/D1-mondrian-1440.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/D1-mondrian-1920.png`. Page 900/900 and 1080/1080, `scrollY` 0 at every size | PASS |
| D2 | Seen | Month names spilled out of their buttons between 768 and 1024 px wide | Compare each name with its button in the 24 months at 768, 1024, 1100, 1279, 1280 and 375 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/D2-month-names-768.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-0420/D2-month-names-1024.png`. No spill, in French at all six widths, in English at 375, 768, 1024 and 1280 | PASS |

## Notes

- Question: on the phone, the open studio panel leaves the painting's own Composer button visible under it, so two Composer buttons show at once (`01-studio-libre-375.png`). Should the lower one hide while the panel is open? Both work.
- Question: with the Libre palette the painting is titled "Un chant patient en couleur 2" (`01-studio-libre-1280.png`). Should a custom colour get a better name in the title?
- Question: at 768 px wide, between the two sizes the spec names, three French notes and one challenge title take three lines beside the month. Is that acceptable on a tablet? At 375 and 1280 none passes two.
- Question: carried over from the earlier report and not rechecked, should the twelve labours also fit a phone smaller than 375 x 667 or held sideways? The spec names only 375 x 667 and 1280 x 720.

## Verdict: PASS
