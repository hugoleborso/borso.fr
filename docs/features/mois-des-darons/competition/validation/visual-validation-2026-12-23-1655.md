# Visual validation — A group of friends scores its January 2027 "mois des darons"

- Continues: docs/features/mois-des-darons/competition/validation/visual-validation-2026-12-23-1624.md
- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5182/
- Run at: 2026-12-23T16:59:54Z
- Tooling: agent-browser 0.45.0
- Result: 5 PASS
- Recheck of rows D10 to D14 only. Each row keeps the wording of the defect it was opened for, so PASS means the defect is gone.
- Added data: the eight seeded members renamed in the local database to "GRAND DARON GROS", "MOUSTACHE MAMMUT", "DARON DU DIMANCH", "Daron des Années", "Marteau du Matin", "Tondeuse du Père", "CLAQUETTE HUMIDE" and "MAMMOUTH MOQUEUR", and four successes added for D13. The month was reseeded afterwards.
- Most screenshots were taken from scripts. The page-health hook ran on typed screenshots of Course, Fil and Palmarès, and reported nothing.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D10 | Seen | A pseudo of the longest length allowed is cut in Fil and in the Palmarès header | Eight pseudos of 15 or 16 characters, all 83 cards of Fil measured from 360 to 1920 px as an admin and as a member, Palmarès opened on 2 February from 360 to 1280 px | No letter is cut and no "…" is drawn. At 375, 390, 1280, 1440 and 1920 px, a name drawn as shipped and drawn with nothing hidden give the same pixels. At 320 px three names are still cut, see Notes `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D10-fil-long-admin-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D10-fil-long-admin-390.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D10-fil-long-admin-1280.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D10-fil-long-admin-1440.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D10-zoom-1280.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D10-zoom-1440.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D14-palmares-375.png` | PASS |
| D11 | Seen | Fil, enlarged proof on a phone: the pseudo is cut | Open the 13 photos of Fil as an admin at 320, 375, 390, 430, 768, 1024 and 1280 px, then press "Refuser" at 375, 1024 and 1280 px | Every name is whole, at 17 px from 375 px up. On a phone "Refuser" now sits on its own line under the name. The name stays whole with the reason form open `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D11-preuve-long-admin-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D11-refus-long-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D11-preuve-long-admin-1024.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D11-preuve-seeded-admin-375.png` | PASS |
| D12 | Seen | Fil at 1024 px wide, as an admin: seeded pseudos are cut | Open Fil as Moustache at 1024 x 768, then at 1100, 1152, 1194 and 1279 px, and resize between widths without reloading | All 83 names are whole and at 17 px. The grid has two columns from 1024 to 1279 px and three from 1280 px. No element passes the right edge and no task title is clipped `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D12-fil-seeded-admin-1024.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D12-fil-seeded-admin-1024-suite.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D10-fil-long-admin-1024.png` | PASS |
| D13 | Seen | Course: a name is cut when its score gains a digit while the screen is open | With Course open at 375 and 1280 px, add successes that take two members from 95 to 175 and from 79 to 159, let the page refresh its data without a reload | Both names shrink again and stay whole: at 375 px "CLAQUETTE HUMIDE" goes from 10.9 to 10.4 px and "MAMMOUTH MOQUEUR" from 9.6 to 9.2 px, each as wide as its box `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D13-course-avant-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D13-course-apres-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D13-course-apres-1280.png` | PASS |
| D14 | Seen | Palmarès header on a phone: the shrunk pseudo and the place are not on one line | Open Palmarès on 2 February as "MOUSTACHE MAMMUT", compute both baselines from the text boxes and font metrics at 320, 360, 375, 390, 430, 1024 and 1280 px | Same baseline at every width, 97.98 px for both at 375 px, with the name at 14.2 px and ", 1er" at 17 px `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D14-palmares-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-23-1655/D14-palmares-1280.png` | PASS |

## Notes

- Question: at 320 px, below the 375 px every page must support, an admin still sees three all-capitals names cut in Fil (by 3 to 13 px), and "MOUSTACHE MAMMUT" cut by 8 px in the Palmarès header. The shrinking stops at 10.2 px, and with no "…" the last letter is cut without a sign. Seeded names fit in Fil at 320 px, and nothing is cut from 360 px up. Does a 320 px screen matter?

## Verdict: PASS
