# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king, talos
- Rows run here: on Last Loop, D7 to D11, 01, 02c, 07b and 14a to 14g. 06d on the tree. No screen of the eight other applications was opened: since `be81236dc`, `git diff --stat` lists only files of Last Loop's site under `apps/` and `packages/`. Their rows, and the other rows of Last Loop, stand in the earlier reports, [`visual-validation-2026-12-28-0730.md`](visual-validation-2026-12-28-0730.md) and those it names
- Served at: Last Loop's production build on the walk's answer server, on localhost ports, such as http://localhost:36115/admin (keypad), http://localhost:42271/equipe (team), http://localhost:37063/ (live) and http://localhost:42963/archives
- Run at: 2026-12-28T08:48:06Z
- Tooling: agent-browser 0.45.1, and the Chromium of `launchChromium`
- Commit: `b5f052b2b14fbbba3b20c2c851b20f7a416c56a5`
- Continues: [`visual-validation-2026-12-28-0730.md`](visual-validation-2026-12-28-0730.md)

## Test data

The data is in [the previous report](visual-validation-2026-12-28-0730.md) and those it names. These lines are added, because the application accepts them and no line held them.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Runner name that starts with an accent, or holds one on its first line | `export const MAXIMUM_RUNNER_NAME_LENGTH = 120;` at `apps/last-loop-lepin/domain/runner-limits.core.ts:1` | « Émilie Camille Évrard de La Bauche Étang de Lépin », « Façade Camille Évian Église Français », « Émilie Camille Évrard Élodie » |
| Station name | `export const MAXIMUM_STATION_NAME_LENGTH = 80;` at `apps/last-loop-lepin/domain/registration-limits.core.ts:18` | The first of the names above |
| Tied rank | None | Every rank tied, then the ranks of the walk, in French and in English |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D7 | Seen | The names over 40 letters in the team roster stay clear of the line above | Open a full team with « Ça Marguerite de La Bauche Évian Étang de Lépin » and two other names, on the six sizes, at pixel ratios 1, 2 and 3, and measure the gap between the pixels of two lines | No contact. Tightest 1 px at ratio 2, 1.33 px at ratio 3, 2 px at ratio 1, at 375x553. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0830/D7-roster-names.png` and `D7-typed-roster-375.png` | PASS |
| D8 | Seen | In English, the rank « ex aequo » of the live runners list stays clear of the runner's avatar | Open Live, Runners, in both languages on the six sizes, and compare the text's right edge with the avatar's left | 5.98 px at 320, 375, 390 and 667 wide, 11.98 px at 412 and 1280, in both languages. The rank takes two lines. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0830/D8-typed-runners-320.png` | PASS |
| 14f | Result 14 | A rank stays clear of what follows it, « ex aequo » included | The same with every rank tied, on the live runners, the live relays, the sheet that follows a runner, the archives, and the runners and relays of an archived race, usual and longest data | 144 openings. Tightest 5.98 px, and the rank stays inside its row. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0830/14r-ranks-320.png` | PASS |
| 14a | Result 14 | The accents of a title on two lines stay clear of the line above, as in « Boucle 4 validée » and « Équipe complète » | Measure every pair of neighbouring lines on the 146 screens, on the six sizes, with the walk's usual, longest and no data | No title within 1.2 px of the line above it. On `main` the same measure finds « validée » 2.53 px into « Boucle 4 » and « complète » 1.34 px into « Équipe » | PASS |
| 14b | Result 14 | The accents of a typed name on two lines stay clear of the line above, in capitals or not | The same measure with six names put in every answer, then real pixels at ratios 1, 2 and 3 on 15 screens with three names | No contact between two lines of one name. In the pixels, the tightest is 0.67 px at ratio 3, on Corrections at 390x650. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0830/14-changed-screens.png` | PASS |
| 14c | Result 14 | The accents of an error on two lines stay clear of the line above | The same measures on the errors the walk opens, « … a déjà pointé pour cette boucle. » with a long name among them | No contact, and no error within 1.2 px. Fourth to sixth screens of `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0830/14-changed-screens.png` | PASS |
| 14d | Result 14 | The accents of an edition's name in the archives stay clear of the date above | Open Archives with « Façade Camille Évian Église Français » at 390x650, at ratios 1, 2 and 3 | Clear by one row of light pixels at each ratio, 0.55 px in the measure. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0830/14-archive-date-over-name.png` | PASS |
| 14e | Result 14 | The same, on the keypad's last punch bar, the punch tiles, the replay bar and the registrations | Real pixels at the three ratios, with the names above | Last punch bar 3 px, tiles 1.67 px, registrations 2 px. Replay bar clear on the picture. No contact | PASS |
| 14g | Result 14 | A typed name keeps its accents on the keypad | Type 3 on the keypad with a 48-letter name | See D9. At 320x568, « Émilie … Évrard » reads « Emilie … Evrard » | FAIL |
| D9 | Seen | On the keypad (Pointage, Clavier), the runner's name stays inside its cell | Type 3 with three names, on the six sizes, on `main` and on the branch | At 320x568, a name over 40 letters on two lines runs 1.5 px over the top border, and its accents vanish in it. At 412x720 the same name is 0.33 px clear. There, « Façade Camille Évian Église Français », 36 letters, touches the border, 0.25 px over. On `main` the 48-letter name is 0.53 px clear at 320. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0830/D9-keypad-name-over-border.png` and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0830/D9-typed-keypad-320.png` | FAIL |
| D10 | Seen | In the archives, a runner's name stays clear of the line that separates two rows | Open Archives with « Émilie Camille Évrard de La Bauche Étang de Lépin » on the six sizes | On three lines or more, at 320x568 and 1280x720, the accent of the first line runs 0.5 px into the line above the row. In the first row it joins the dashes. `main` does the same. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0830/D10-archives-name-on-row-line.png` and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0830/D10-typed-archives-320.png` | FAIL |
| D11 | Seen | In Inscriptions, Postes, a station's name stays clear of the line that separates two rows | Open the stations with the same name on the six sizes | On three lines or more, at 320x568 and 375x553, the accent of the first line runs 0.25 px into the line above the row. `main` does the same. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0830/D11-station-name-on-row-line.png` | FAIL |
| 01 | Result 1 | At 375 px wide and above, no text changes size | Compare every text of Last Loop on `main` and on the branch, on 375x553, 390x650, 412x720, 667x375 and 1280x720 | No change in 132 902 measures, nor in the team pages, matched apart | PASS |
| 02c | Result 2 | At 320 px wide, a text of 20 px or more is 85.3 % of its size at 375 px, and a text under 20 px keeps its size unless its class makes it a share | Compare 320x568 with 375x553 on the branch, then with `main` and with the previous report | 1 936 large texts at 85.3 %. The only others are the + and − of the map, out of scope. The one small text that changes is the button of 13 px on `main`, 13.65 px here. No size changed since the previous report, in 154 846 measures | PASS |
| 07b | Result 7, Command (no scroll) | Last Loop is clean | `pnpm screens last-loop-lepin` | `no defect on 146 screens and sheets, 3744 measures`, exit 0 | PASS |
| 06d | Result 6 | The branch itself passes both checks | Run `scripts/check-stylesheet-contents.sh` and `scripts/check-tailwind-classes-generate.ts` on the tree | Exit 0 for both | PASS |

## Notes

- **D9 and 14g.** One defect, `apps/last-loop-lepin/site/src/components/organisms/BibKeypad.tsx:26`. The change replaced `leading-none` by `leading-tight` and kept `-my-0.5`, so two lines of 14.2 px now need more height than the cell gives. This is a regression of the branch at 320x568 with a name over 40 letters. The 36-letter name at 412x720 touches the border by the same 0.25 px on `main`, so that case is older than the branch. `pnpm screens` reports nothing there.
- **D10.** `apps/last-loop-lepin/site/src/components/organisms/ArchivedEditionCard.tsx:78`, a row of `min-h-11` with no space above and below the name. It takes a name of three lines whose first line holds an accented capital. The branch did not cause it.
- **D11.** `apps/last-loop-lepin/site/src/components/organisms/StationListEditor.tsx`, a row of `min-h-12` with no space above and below. The branch did not cause it.
- Behaviour 14 speaks of the line above. I read it as the line of text above, so D10 and D11 are `Seen` rows and not rows of the spec. 14g is under behaviour 14 because the accent of a typed name disappears.
- **14a to 14c.** The measure draws each line again in a canvas at four times its size and compares the ink, column by column. A gap under 1.2 px was then read on a picture. What it listed beside the rows above was hidden text for screen readers, or a list that scrolls under a neighbour.
- **14b.** Two of the 15 screens, a punch from the grid and its refusal, opened with two names of the three, because their step looks for « Camille ».
- **14f.** The English site was opened on the lists of ranks and by hand on the team, the live and the archives. The walk opens French only.
- **01 and 02c.** `main` is the measure the 23:30 report took.
- The names were put in the answers of the walk's server, in place of its own.
- The page check of the typed screenshots printed nothing.

## Verdict: FAIL
