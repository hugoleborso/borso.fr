# Visual validation — Archipel looks like its own icon, and every screen says what is happening

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: archipel, at http://localhost:5181/
- Run at: 2026-12-27T09:21:45Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-27-0732.md`](./visual-validation-2026-12-27-0732.md)
- The games were seeded in the local database, with their points, hands, nicknames, clocks and offer answers set there.

## Test data

The data is that of [`visual-validation-2026-12-26-2334.md`](./visual-validation-2026-12-26-2334.md) and of [`visual-validation-2026-12-27-0732.md`](./visual-validation-2026-12-27-0732.md). This run adds one line.

| Field, list or state | Bound, as the line of code that sets it, pasted with its `path:line` | Values |
|---|---|---|
| Nickname with a tail above an accented capital | 24, `apps/archipel/domain/game-settings.types.ts` | `Jean-Philippe Étienne` |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D28 | Seen | In the open seat, the coloured face touches the nickname under it when the name starts with emoji or holds a capital with an accent | An offline player has the turn, nine nicknames, then the own seat and a bot, with 4, 5 and 6 seats at 320 and 375 px. Five of the names again in a browser started at 2 and 3 pixels per point | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D28-names-clear.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D28-all-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D28-all-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D28-true-density-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D28-true-density-375.png` Gone. The drawn name stays at least 2.5 px from the face in all of them, measured in the pictures | PASS |
| D29 | Seen | In the wide column, the points of a seat stand lower than its cards and its name | 1280 x 720 with 4 and 6 seats, drawn digits measured in four pictures | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D29-column-1280.png` Gone. Points and cards end on the same line, to the half pixel, on every seat measured. The points are centred on the seat | PASS |
| D24 | Seen | In a row of closed seats, the points and cards of one seat stand higher than those of its neighbours, under a smaller face | 144 rows of people and 27 rows with bots, at 320 and 375 px. Seven of them also at 390, 412 and 667 px | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D24-rows-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D24-rows-375.png` Still gone. In each row the faces share one top, and the points and the cards share one baseline and one font size, by script. The drawing of a bot is 2 px larger in the same box | PASS |
| D25 | Seen | With six seats, the round badge of a player’s state touches the nickname of the open seat | The pictures of D28 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D28-all-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D28-all-375.png` Still gone. The drawn name stays at least 3.9 px under the badge, and 1.7 px beside it when it stands at its right | PASS |
| D26 | Seen | At 320 px with five or six seats, the yellow ring of the open seat runs into both neighbours, and the next seat cuts it | The rows of D24 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D24-rows-320.png` Still gone. At least 2 px of sea stay between the ring and each neighbour | PASS |
| A1 | Edge case | A nickname of 24 characters fits the open seat on two lines | The nicknames of D28 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D28-all-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D28-all-375.png` Never more than two lines, and none leaves its seat. « Maximilienne-Alexandrine » breaks after its hyphen at 320 px, and fits one line at 375 px with 4 or 5 seats. The two lines touching is row D30 | PASS |
| A2 | Seen | The names on the answers to an offer are whole | Offers sent to 3 and 5 players with ordinary, hyphenated, 24 W and emoji names, eight offers at six sizes | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/ANS-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/ANS-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/ANS-24w-320.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/ANS-667.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/ANS-wide-sizes.png` No name is cut or leaves its colour band, by script | PASS |
| A2b | Decided after the go | The answers to an own offer share one height of colour band per row | The same 48 screens | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/ANS-375.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/ANS-wide-sizes.png` In each row the bands, the tiles and the marks differ by 0.0 px, by script. « Hugo le Grand » and « Marie-Christine » now both have a band of 40 px at 375 px | PASS |
| A3 | Seen | In the wide column, the seats of a bot and of a person line up | 4, 5 and 6 seats with bots and people, at 1280 x 720 | `https://screenshots-pr-<n>.preview.borso.fr/2026-12-27-0850/D29-column-1280.png` Faces share one centre, names start at 52 px and points end at 14 px on every seat, by script | PASS |
| D30 | Seen | In the open seat, the two lines of a nickname touch each other when it is made of emoji, or when a letter with a tail stands above an accented capital | « ⚽ » x 12 with 4 seats at 320 px and 6 seats at 375 px. `gjpqyÂÉgjpqyÂÉgjpqyÂÉgjp` with 4 and 5 seats at 320 px, and 6 at 375 px. Drawn at 8 pixels per point | `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/wonderful-ride-qsvrhg/docs/features/archipel/lagoon-look/validation/visual-validation-2026-12-27-0850/D30-lines-touch.png` The six balls of the first line join the six of the second, by script. The tails of « g » and « p » meet the accents of « Â » and « É », by eye | FAIL |

## Notes

- **D30**. Both lines of the name are 12 px high with 13 px from one to the next, which leaves an emoji no room. At 320 px with six seats the emoji are smaller and stay apart. « Jean-Philippe Étienne » and « Émile-Édouard Châtelain » stay clear, because no tail falls on an accent. The contact is under one pixel. The previous reports did not name it. The last change took the lines of the seats of 4 and 5 players at 320 px from 1.12 to 1.08 times the letters. The seat with the name under the face already had 1.08.
- The typed screenshot that starts the page-health hook was not taken, because the run was asked to end. So this run says nothing on page errors.

## Verdict: FAIL
