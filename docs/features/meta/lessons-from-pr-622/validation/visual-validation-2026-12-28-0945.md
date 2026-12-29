# Visual validation — Large text is a share of the screen, in the nine applications

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, banana-rush, borso-fr, borsouvertures, last-loop-lepin, mois-des-darons, pragma, skull-king, talos
- Rows run here: on Last Loop, D7 to D12, 01, 02c, 07b, 14a to 14c and 14f to 14h. 06d on the tree. No screen of the eight other applications was opened: since `b5f052b2b`, `git diff --stat` lists only nine files of Last Loop's site under `apps/` and `packages/`. Their rows, and the other rows of Last Loop, stand in the earlier reports, [`visual-validation-2026-12-28-0830.md`](visual-validation-2026-12-28-0830.md) and those it names
- Served at: Last Loop's production build on the walk's answer server, on localhost ports, such as http://localhost:42289/admin (keypad), http://localhost:36661/equipe (team), http://localhost:38519/ (live), http://localhost:39727/archives and http://localhost:38743/r/bruno-mars (a runner who did not start)
- Run at: 2026-12-28T10:05:34Z
- Tooling: agent-browser 0.45.1, and the Chromium of `launchChromium`
- Commit: `af093ad02f9652da12516145e8c1d26294a3ce64`
- Continues: [`visual-validation-2026-12-28-0830.md`](visual-validation-2026-12-28-0830.md)

## Test data

The data is in [the previous report](visual-validation-2026-12-28-0830.md) and those it names. This line is added, for a state the brief asked for and no line held.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Final rank of a runner who is out | `readonly rank: number \| 'ex-aequo';` at `apps/last-loop-lepin/domain/standings.types.ts:41` | `ex-aequo`, 1 and 250, with each reason (`did-not-start`, `manual`, `late`), in French and in English |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 14h | Result 14 | A rank stays clear of what follows it, « ex aequo » included, on the page of a runner who did not start | Open `/r/bruno-mars` with the reason `did-not-start` and a tied rank, in both languages on the six sizes | In English at 320x568, « aequo » is wider than its cell: its text box passes the inner edge by 1.72 px on the left and 1.75 px on the right, and its letters are drawn over the dashed line and the right border. At 375x553 the box passes by 0.94 px on each side and the letters almost touch both lines. Clear from 390 px up in English (1.31 px), and in French on the six sizes (2.52 px at 320). `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0945/14h-rank-over-borders.png` and `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0945/14h-typed-out-320.png` | FAIL |
| D12 | Seen | On the same page, the final rank sits in the middle of its cell, as its label does | The same | On two lines, « ex » and « aequo » start at the left of the cell under a centred « Final rank ». In French at 1280x720, 4 px on the left and 22.44 px on the right. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-622/docs/features/meta/lessons-from-pr-622/validation/.pending-upload/2026-12-28-0945/14h-out-rank-ex-aequo.png` | FAIL |
| 14g | Result 14 | A typed name keeps its accents on the keypad | Type 3 on the keypad with « Émilie Camille Évrard de La Bauche Étang de Lépin » at 320x568 | Every accent shows. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0945/D9-typed-keypad-320.png` | PASS |
| D9 | Seen | On the keypad (Pointage, Clavier), the runner's name stays inside its cell | Type 3 with names of 36 and 49 letters and one in accented capitals, on the six sizes | No name within 1.2 px of a border on any size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0945/D9-keypad-name.png` | PASS |
| D10 | Seen | In the archives, a runner's name stays clear of the line that separates two rows | Open Archives with the same names on the six sizes | No name within 1.2 px of a line, on three and four lines included. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0945/D10-archives-names.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0945/D10-typed-archives-320.png` | PASS |
| D11 | Seen | In Inscriptions, Postes, a station's name stays clear of the line that separates two rows | Open the stations with the same names on the six sizes | No name within 1.2 px of a line. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0945/D11-station-names.png` | PASS |
| D7 | Seen | The names over 40 letters in the team roster stay clear of the line above | Open a full team with three names, on the six sizes, at pixel ratios 1, 2 and 3, and measure the gap between the pixels of two lines | No contact. Tightest 3 px at the three ratios. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0945/D7-roster-names.png` and `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0945/D7-typed-roster-375.png` | PASS |
| D8 | Seen | In English, the rank « ex aequo » of the live runners list stays clear of the runner's avatar | Open Live, Runners, in both languages on the six sizes, and compare the text's right edge with the avatar's left | 5.98 px at 320, 375, 390 and 667 wide, 11.98 px at 412 and 1280, in both languages. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-28-0945/D8-typed-runners-320.png` | PASS |
| 14f | Result 14 | A rank stays clear of what follows it, « ex aequo » included, in the lists | The same with every rank tied, on the live runners, the live relays, the sheet that follows a runner, the archives, and the runners and relays of an archived race, usual and longest data | 144 openings. Tightest 5.98 px, and the rank stays at least 4 px inside its row | PASS |
| 14a | Result 14 | The accents of a title on two lines stay clear of the line above, as in « Boucle 4 validée » and « Équipe complète » | Measure every pair of neighbouring lines on the 146 screens, on the six sizes, with the walk's usual, longest and no data | No title within 1.2 px of the line above it | PASS |
| 14b | Result 14 | The accents of a typed name on two lines stay clear of the line above, in capitals or not | The same measure on the 146 screens with three names put in every answer, then real pixels at ratios 1, 2 and 3 on 19 screens with three names | No contact between two lines of one name. In the pixels, the tightest is 1.67 px at ratio 3. An archived edition's date is 1.05 px above the name | PASS |
| 14c | Result 14 | The accents of an error on two lines stay clear of the line above | The same measures on the errors the walk opens | No contact, and no error within 1.2 px | PASS |
| 01 | Result 1 | At 375 px wide and above, no text changes size | Compare every text of Last Loop on `main` and on the branch, on 375x553, 390x650, 412x720, 667x375 and 1280x720 | No change in 132 902 measures, nor in the team pages, matched apart | PASS |
| 02c | Result 2 | At 320 px wide, a text of 20 px or more is 85.3 % of its size at 375 px, and a text under 20 px keeps its size unless its class makes it a share | Compare 320x568 with 375x553 on the branch, then with `main` and with the previous report | 1 936 large texts at 85.3 %. The only others are the + and − of the map, out of scope. The one small text that changes is the button of 13 px on `main`, 13.65 px here. No size changed since the previous report, in 154 954 measures, the texts whose classes changed included | PASS |
| 07b | Result 7, Command (no scroll) | Last Loop is clean | `pnpm screens last-loop-lepin` | `no defect on 146 screens and sheets, 3744 measures`, exit 0 | PASS |
| 06d | Result 6 | The branch itself passes both checks | Run `scripts/check-stylesheet-contents.sh` and `scripts/check-tailwind-classes-generate.ts` on the tree | Exit 0 for both | PASS |

## Notes

- **14h.** `apps/last-loop-lepin/site/src/components/organisms/RunnerStandingPanel.tsx:86`. The cell is 30 % of the card. At 320 px it is 85.19 px wide, less a 2 px border and 8 px of padding, and « aequo » at 34.13 px needs about 86.7 px. The branch narrowed the defect without closing it: on `main` the same text passes the edge by 9.19 px at 320. At 375 px, `main` and the branch pass by the same 0.94 px. The cell is the same for a runner who withdrew or came back late, and so is the measure. « What follows it » is read here as the border on its right.
- **D12.** Same file, line 90. The label carries `text-center` and the rank does not. `main` has the same left alignment, with 12 px of padding in place of 4, so the branch puts the text nearer the dashed line.
- **07b and 14h.** `pnpm screens` stays clean because its walk opens that page in French and without a tied rank.
- The tied rank, the reason and the names were put in the answers of the walk's server, in place of its own. The runner of 14h therefore keeps the fixture's 14 loops, which a runner who did not start would not have. The cell does not depend on them.
- **14a to 14c.** The measure draws each line again in a canvas at four times its size and compares the ink. What it listed beside the rows above was hidden text for screen readers, a list that scrolls under a neighbour, or a day of the calendar placed over the page. « Shotgun » on the full home page at 412x720 is listed too. The picture shows no such title and nothing cut there, only « Complet » and the button.
- **14b.** The pixels gave an overlap of 1.33 px on the archived race, under « Façade Camille Évian Église Français, seul debout ». On the picture the two lines are clear, and the overlap is the drawing of the map beside them. The punch from the grid and its refusal opened with two names of the three, because their step looks for « Camille ».
- **01 and 02c.** `main` is the measure the 23:30 report took.
- The page check of the typed screenshots printed nothing.

## Verdict: FAIL
