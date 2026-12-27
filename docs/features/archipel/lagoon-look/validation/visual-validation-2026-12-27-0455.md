# Visual validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, at http://localhost:5181/
- Run at: 2026-12-27T04:59:43Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-27-0338.md`](./visual-validation-2026-12-27-0338.md)
- The games were seeded in the local database. Hands and clocks were set there, and the rolls were drawn by the server.

## Test data

The data is that of [`visual-validation-2026-12-26-2334.md`](./visual-validation-2026-12-26-2334.md). This run adds these lines.

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Latest line of a roll | One gain per seat fed, `apps/archipel/domain/rules/production.core.ts` | 110 live rolls, from no gain to five seats fed |
| Start of the longest turn | 600 s | 10:00 |
| Pause of a rush | | With cities, so with a third die |
| Counts of a closed seat | The bank | 10 points with 45 cards, and 11 points with 12 cards |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 13a | Use case 13 | On the phone, outside the viewer’s turn, the log button fills the row and shows the latest line, name included | A person at another seat rolled through the API while the viewer watched, 110 rolls in eight games of four and six seats, each read at 320 x 568 and 375 x 553 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0455/13-roll-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0455/13-roll-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0455/13-roll-crowded-375.png` Every line held the face, the name, the dice and the gains, and no item covered another. The items that leave the pill are rows D20 and D21 | PASS |
| 13b | Use case 13 | The clock stands next to the menu, and the button of the reactions follows it | Own turn at 320 x 568 and five other sizes, in six games | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0455/13-clock-320.png` Menu, clock and reactions are 8 px apart at the phone sizes and 10 px at 1280 px. The digits are whole, with 10 px of room on their right at 320 px. The room before the dice is rows D19 and D22 | PASS |
| D18 | Seen | In a closed seat, the round badge of a player’s state covers the corner of the icon of the cards | Players offline or waiting, four and six seats, 1 to 72 cards, at six sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0455/D18-four-seats-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0455/D18-four-seats-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0455/D18-six-seats-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0455/D18-six-seats-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0455/D18-badges-zoom.png` Gone. With four seats the ring ends 2 px before the icon at every phone size. With six seats the badge stands above the icon and hides no part of it | PASS |
| D19 | Seen | At 320 px in a cities game, the button of the reactions touches the first die | Own turn at 9:4x, then a turn of ten minutes started by the end of the previous one, at 320 x 568 | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D19-ten-minutes-320.png` From 9:59 down the gap is 6.5 px. While the clock reads 10:00 the gap is 0.0 px, and the third die ends at 316.2 px where it otherwise ends at 310 | FAIL |
| D20 | Seen | At 320 px the latest line of a roll takes three rows, and its cards and dice leave the white pill at the top and at the bottom | The 110 rolls of row 13a | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D20-three-rows-six-seats-320.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D20-three-rows-four-seats-320.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D20-three-rows-zoom.png` 24 rolls of 110, one of them with four seats. Items pass the pill by 10 px on each side. None at 375 px | FAIL |
| D21 | Seen | The latest line of a roll that gives two cards to one player draws the cards past the lower edge of the pill | The roll 2 + 1 of a six-seat cities game, twice, at 320 and 375 px | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D21-large-cards-320.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D21-large-cards-375.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D21-large-cards-zoom.png` The two cards pass the edge by about 2 px at both widths | FAIL |
| D22 | Seen | At 320 px in a cities rush that is paused, the sign of the pause touches the first die | Rush with cities, a seven rolled, another player to move the robber, at six sizes | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D22-pause-touches-die-320.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D22-pause-touches-die-zoom.png` The sign ends at 204.0 px and the die starts at 204.0 px. The third die ends at 316.2 px. From 375 px up the gap is 49 px or more | FAIL |
| D23 | Seen | At 320 px with six seats, the digits of a closed seat run past its rounded corners | Six seats, one with 10 points and 45 cards | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D23-two-digits-320.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0455/D23-two-digits-zoom.png` The « 1 » of « 10 » and the « 5 » of « 45 » pass the sides by 0.3 px and cross the rounded corners. With 11 points and 12 cards there are 2.5 px of room, and at 375 px 1.7 px with 10 and 45 | FAIL |

## Notes

- **D19**. The fix holds from 9:59 down. A turn of 600 s is the longest the settings accept. Its clock read 10:00 for 0.7 s when a person's turn started, with the dice of the previous roll still shown.
- **D20**. It happens when the gains need more room than two rows give. The pill is 44 px high and the three rows take 64 px. In the six-seat games it came at sums such as 6, 8 and 10. The four-seat case is a roll of 1 + 4 that fed three seats. The names in those games are the longest ones, cut to « WW… ».
- **D21**. The line had three drawn items or fewer, so its cards kept their large size of 26 px, and they went under the dice. With the short name « Zoé » the lines I saw with large cards stayed on one row.
- **D22**. It is the shape of D19 with another neighbour. With two dice the gap is 33 px.
- **D23**. The six hands of 45 cards were set in the database, which is more than the bank holds for six players at once. One such hand is within the bank. The badge also touches the top of « 45 » there.
- The commit also changed when the summary of an absence closes (`absence-panel.hook.ts`). The brief did not name it, and it was not checked here.

## Verdict: FAIL
