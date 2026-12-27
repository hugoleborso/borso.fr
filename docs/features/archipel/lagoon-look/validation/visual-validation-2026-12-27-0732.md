# Visual validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, at http://localhost:5181/
- Run at: 2026-12-27T07:46:05Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-27-0630.md`](./visual-validation-2026-12-27-0630.md)
- The games were seeded in the local database, with their points, hands, nicknames, clocks and offer answers set there.

## Test data

The data is that of [`visual-validation-2026-12-26-2334.md`](./visual-validation-2026-12-26-2334.md) and of the previous run. This run adds these lines.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Points and cards of one row | None | 4/3, 10/9, 7/5, 6/12, 3/4, 2/0, then 5/4, 7/5, 10/9, 11/12, 20/45, 4/40, then 4/3, 20/45, 7/5, 3/6, 6/7, 2/2 |
| Nickname with capital accents, or a few emoji | 24, `apps/archipel/domain/game-settings.types.ts` | `Émile-Édouard Châtelain`, `👑 Léa 👑`, `gjpqyÂÉgjpqyÂÉgjpqyÂÉgjp`, `Marie-Christine` |
| Answers to an offer | One per other seat | Accepted, countered, refused and waiting, for 3 and 5 other seats |
| Kinds of seats in a row | | People only, then people beside one or two bots |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D23 | Seen | At 320 px with six seats, the digits of a closed seat run past its rounded corners | 4, 5 and 6 seats, each seat open in turn and in a rush, with eight sets of counts up to 20 points and 45 cards, at 320 and 375 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D23-widest-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D23-rush-320.png` Still gone. In 144 rows of people, no digit leaves its seat, crosses a corner or covers an icon or a badge, by script | PASS |
| D24 | Seen | In a row of closed seats, the points and cards of one seat stand higher than those of its neighbours, under a smaller face | The same 144 rows and 27 rows with bots, at 320 and 375 px. Seven of them also at 390, 412 and 667 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D24-rows-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D24-rows-375.png` Gone. In each row the faces share one top and one size, and the points and the cards share one baseline and one font size, by script. The box of a bot is that of a person, and its drawing is 2 px larger | PASS |
| D25 | Seen | With six seats, the round badge of a player’s state touches the nickname of the open seat | An offline player has the turn, with 4, 5 and 6 seats and seven nicknames, at 320 and 375 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D25-badge-24w.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D25-names-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D25-names-375.png` Gone. The badge ends 2.2 px above the box of the name wherever the name stands under it. The coloured face behind the badge is row D28 | PASS |
| D26 | Seen | At 320 px with five or six seats, the yellow ring of the open seat runs into both neighbours, and the next seat cuts it | Each seat open in turn, 4, 5 and 6 seats, at the five phone sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D26-ring-320.png` Gone. At least 2 px of sea stay between the ring and each neighbour, and the row still ends 8 px from both edges | PASS |
| D27 | Seen | In the sign of the pause, the disc of the player who moves the robber stands above the middle of the sign | Paused rush, with cities and without, at 320, 375 and 1280 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D27-pause-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D27-pause-cities-320.png` Gone. The disc and both icons are 0.0 px from the middle at each width | PASS |
| A1 | Edge case | A nickname of 24 characters fits the open seat on two lines | Seven nicknames with 4, 5 and 6 seats, at 320 and 375 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D25-names-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/D25-names-375.png` Never more than two lines, and 4 px or more from the sides. « Maximilienne-Alexandrine » breaks after its hyphen. 24 W measure 5.8 px at 320 px with six seats | PASS |
| A2 | Seen | The names on the answers to an offer are whole | Offers sent to 3 and 5 players with ordinary, hyphenated, 24 W and emoji names, at six sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/ANS-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/ANS-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/ANS-24w-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/ANS-667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/ANS-ordinary-375.png` No name is cut or leaves its colour band, by script. The hyphenated name breaks after its hyphen. 24 W take 3 or 4 lines of 11 px | PASS |
| A3 | Seen | In the wide column, the seats of a bot and of a person line up | 4, 5 and 6 seats with bots and people, at 1280 x 720 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0732/COL-1280.png` Faces share one centre and names start at 52 px on every seat, by script. The height of the points is row D29 | PASS |
| D28 | Seen | In the open seat, the coloured face touches the nickname under it when the name starts with emoji or holds a capital with an accent | An offline player has the turn. « ⚽ » x 12 with 4, 5 and 6 seats, then `Émile-Édouard Châtelain` and `👑 Léa 👑` with six, at 320 and 375 px. Then six seats, in a browser started at 2 and 3 pixels per point | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0732/D28-face-on-accent-320.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0732/D28-face-on-emoji.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0732/D28-face-on-crown-375.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0732/D28-true-density.png` The disc meets the accent of É, the crown and the balls | FAIL |
| D29 | Seen | In the wide column, the points of a seat stand lower than its cards and its name | 1280 x 720 with six seats, drawn digits measured in the picture | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0732/D29-points-low-1280.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0732/D29-points-low-zoom.png` The points are centred 2.0 px below the middle of the seat, and the cards 1.25 px above it, on all six seats | FAIL |

## Notes

- **D28**. The fix gave the badge 2.2 px of room. The disc behind it reaches lower than the badge, so it now stands closest to the name. Plain letters stay clear, because they leave room above them in their line. Emoji and accented capitals fill that room.
- **D29**. The points end 6 px lower than the cards, on two lines of digits that read as one. In the pictures of the previous run the points stand at the same height and the cards 0.9 px lower, so the step was 2.3 px and is now 3.25 px. On the phone both share one baseline.
- Question: on the answers to an offer, the colour band is as high as its own name. At 375 px « Hugo le Grand » has a band of 24 px beside « Marie-Christine » at 40 px, so their marks stand at two heights. Should the bands of a row share one height?

## Verdict: FAIL
