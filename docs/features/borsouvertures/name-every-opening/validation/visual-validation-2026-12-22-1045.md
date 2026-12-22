# Visual validation — Name every opening of a played game

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T10:51:31Z
- Tooling: agent-browser 0.45.0
- Continues: docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1035.md

Setup. Only D1, D2 and behaviour 7 were rechecked. 21 games were imported signed out through the app's own Lichess form, whose request was answered by a stub: the six longest Lichess names, the longest opening names, names with no variation, and one game holding two blunders. "3-line name" is `Queen's Pawn Game: Accelerated London System, Steinitz Countergambit, Morris Countergambit Accepted`. Positions are pixels from the top of the screen, before any scroll.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen, earlier report | The page of a game shows a long opening name whole at 375 px | Open the 3-line name at 375 x 667 and scroll to the end | Whole on 3 lines, nothing over it, in English and French. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1045/D1-three-lines-375x667-scrolled.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1045/07-longest-fr-375.png` | PASS |
| D2 | Seen, earlier report | At 375 x 667, a long name no longer pushes the arrows under "Analyse this game" | Touch the centre of Next twice, then Previous, on a not yet analysed game with a 2-line name | The counter goes 0, 1, 2, 1 and no analysis starts. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1045/D2-after-tap-on-next.png`, 3-line name: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1045/D2-three-lines-375x667.png` | PASS |
| 01 | Behaviour 7 | The page of a game shows the opening, such as "English Opening", on one line above the board | Open 20 games, then put each of the 139 opening names in the header, at 375 px and at 1280 px | `English Opening` read on the page. 0 cut, 0 taller than one line | PASS |
| 02 | Behaviour 7 | The full name with its variation is under the move arrows, on as many lines as it needs | Put each of the 3,174 distinct names there, at 375 px and at 1280 px | 0 cut, 0 past the screen edge, 3 lines at most. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1045/07-longest-1280.png` | PASS |
| 03 | Behaviour 7 | When it says more than the opening | Open games named `English Opening`, `Grünfeld Defense`, `Slav Defense`, `Benko Gambit Accepted`, then `Italian Game: Two Knights Defense` | No second name on the first four, the full name on the last | PASS |
| 04 | Behaviour 7 | A long name never moves the board or the arrows | Read the arrows on 20 games at 375 x 667, then with each of the 3,174 names at 375 px and at 1280 px | Always 501.5 to 549.5 at 375 x 667, 0 names move them | PASS |
| 05 | Behaviour 7 | The same while analysing, with blunders to replay, and at 375 x 812 with insets of 50 and 34 px | Open the 3-line name in each case | Same place at 375 x 667 in both states. Arrows free at 812. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1045/07-running-long-name-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1045/07-to-replay-long-name-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1045/07-longest-812-insets.png` | PASS |
| 06 | Behaviour 7 | The list keeps one line per name, cut with an ellipsis | Measure 20 rows at 375 px | All one line high, the long ones end with an ellipsis. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1045/01-list-375x667.png` | PASS |
| D3 | Seen | At 375 x 667, the bar of the "Analyse this game" button covers the bottom 6.5 px of both arrows, whatever the name | Touch Next at y = 547, inside its bottom edge | The arrows look cut, and the touch starts the analysis instead of moving. <https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-552/docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1045/D2-three-lines-375x667.png>, <https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-552/docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1045/D3-after-tap-on-next-bottom-edge.png> | FAIL |
| D4 | Seen | At 375 x 667, on an analysed game with no blunder, an empty strip above the tabs cuts the second line of the full name in half | Open the analysed game with a 2-line name | <https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-552/docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1045/D4-empty-strip-375x667.png> | FAIL |

## Notes

- **D3.** The arrows span 501.5 to 549.5. The fixed bar that holds the button starts at 543 and is opaque, and the button inside it answers touches from 545.
  - It also shows with a one-line name, with "Stop" during the analysis and with "Replay my blunders" after it. So the length of the name does not cause it.
  - The 10:35 report called the arrows "clear of the button by 1.5 px". It measured the button's box from 551 and missed the bar around it.
  - Its one-line arrows had these same positions, so the overlap was there before this fix (inferred, `main` was not opened). It is absent at 375 x 812 with insets, at 1280 px, and once the page is scrolled.
- **D4.** With no button to show, the fixed bar stays as an empty strip of the page's colour from 595 to 611, over the name's second line, which spans 583.5 to 605.5. The tabs start at 611, so without the strip that line would be whole. Scrolling shows it.

## Verdict: FAIL
