# Visual validation — Name every opening of a played game

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T10:58:12Z
- Tooling: agent-browser 0.45.0
- Continues: docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1045.md

Setup. Only D3, D4 and behaviour 7 were rechecked. 21 games were imported signed out through the app's own Lichess form, whose request was answered by a stub. They hold the longest Lichess names, names with no variation, and one game with two blunders. "3-line name" is `Queen's Pawn Game: Accelerated London System, Steinitz Countergambit, Morris Countergambit Accepted`. Positions are pixels from the top of the screen, before any scroll.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D3 | Seen, earlier report | At 375 x 667, the bar of the "Analyse this game" button no longer covers the arrows | Touch Next at y = 540, 495 and 518, then Previous at y = 540 | Arrows 493.5 to 541.5, bar from 543. The counter goes 1, 2, 3, 2 and no analysis starts. Same positions with "Stop" and "Replay my blunders". `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/D3-three-lines-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/D3-after-taps-on-arrow-edges.png` | PASS |
| D4 | Seen, earlier report | At 375 x 667, on an analysed game with no blunder, no empty strip cuts the full name | Analyse the game with a 2-line name, wait for "No blunder to replay in this game." | The empty bar has no box. The name spans 553.5 to 597.5, whole above the tabs at 611. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/D4-analysed-two-lines-375x667.png` | PASS |
| 01 | Behaviour 7 | The page of a game shows the opening, such as "English Opening", on one line above the board | Open 21 games at 375 px, then put each of the 139 opening names in the header at 375 px and at 1280 px | `English Opening` read on the page. 21 of 21 are 20 px high, 0 of 139 cut or taller than one line | PASS |
| 02 | Behaviour 7 | The full name with its variation is under the move arrows, on as many lines as it needs | Put each of the 3,174 distinct names there at 375 px and at 1280 px, and scroll to the 3-line name in English and French | 0 cut, 0 past the screen edge, 3 lines at most. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/02-three-lines-scrolled-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/02-three-lines-fr-scrolled-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/02-three-lines-1280.png` | PASS |
| 03 | Behaviour 7 | When it says more than the opening | Open `English Opening`, `Grünfeld Defense`, `Slav Defense`, `Benko Gambit Accepted`, then `Italian Game: Two Knights Defense` | No second name on the first four, the full name on the last | PASS |
| 04 | Behaviour 7 | A long name never moves the board or the arrows | Read the arrows on 21 games at 375 x 667, then with each of the 3,174 names at 375 px and at 1280 px | Always 493.5 to 541.5 at 375 x 667, 0 names move them | PASS |
| 05 | Behaviour 7 | The same while analysing, with blunders to replay, and at 375 x 812 with insets of 50 and 34 px | Open the 3-line name in each case | Arrows in the same place in both states. At 812 with insets they span 543.5 to 591.5 and the bar starts at 654. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/05-running-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/05-to-replay-375x667.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/05-three-lines-375x812-insets.png` | PASS |
| 06 | Behaviour 7 | The list keeps one line per name, cut with an ellipsis | Measure 21 rows at 375 px | All 20 px high, the long ones end with an ellipsis. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1055/06-list-375x667.png` | PASS |
| D5 | Seen | At 375 px, both arrows overlap the brown frame of the board by 1 px, with no space between them | Open any game at 375 x 667, and the 3-line name at 375 x 812 with insets | Frame down to 494.5, arrows from 493.5. <https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-552/docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1055/D5-arrows-on-board-frame-375x667.png>, enlarged four times: <https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-552/docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1055/D5-arrows-on-board-frame-zoom.png> | FAIL |

## Notes

- **D5.** The board ends at 489.5 and its frame is a shadow 5 px high below it. The space under the board is now 4 px, so the arrows start inside the frame.
  - The frame shows as a brown line through the top of the greyed Previous arrow. The Next arrow hides that line.
  - It shows in every state of the game page at 375 px. It is absent at 1280 px, where the arrows sit beside the board.
  - The fix of D3 brought it: commit 10730fbb7 cut that space from 8 px to 4 px on narrow screens. With 8 px, 3 px were left free (computed from the styles, the older version was not opened).
  - Touches are not affected. A touch at y = 495 moved the game.
  - The frame above the board also enters the box of the opening's line by 1 px. No letter touches it, so it is not counted as a defect.
- Question: at 375 x 812 with insets, before any scroll, the button bar hides most of the third line of the 3-line name. It is the only one of the 3,174 names with three lines, and scrolling shows it whole. At 375 x 667, while a button shows, the full name is hidden behind the bar until the reader scrolls, whatever its length. Is that acceptable?

## Verdict: FAIL
