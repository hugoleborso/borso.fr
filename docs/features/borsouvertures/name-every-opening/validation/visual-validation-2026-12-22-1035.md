# Visual validation — Name every opening of a played game

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T10:43:40Z
- Tooling: agent-browser 0.45.0
- Continues: docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1027.md

Setup. Only D1 and behaviours 1, 5, 6 and 7 were rechecked. 93 games were imported signed out through the app's own Lichess form, whose request was answered by a stub: 8 King's Indian, 9 Grünfeld (one in another move order), 1 Slav, the 20 first moves, the 40 longest added names and the 15 longest trained names. Expected names come from the Lichess TSV files the earlier run had saved, replayed with chess.js outside the app. "Production build" is this branch built with a Sentry address on localhost, served by a local server that can refuse one file.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen, earlier report | The page of a game shows a long opening name whole at 375 px | Open the game named `English Opening: King's English Variation, Four Knights Variation, Fianchetto Line, with .. d6, Be7` | Full text on 2 lines. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/D1-longest-name-375.png` | PASS |
| 01 | Behaviour 1 | The list names any opening Lichess lists | Read all 93 rows and compare with the Lichess files | 92 of 93 equal. The other is a line of a trained opening, see Notes. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/01-games-list-375.png` | PASS |
| 02 | Behaviour 1 | The page of a game names any opening Lichess lists | Open 86 of the games and compare the header | 85 of 86 equal, same single difference | PASS |
| 03 | Behaviour 1 | 1. d4 Nf6 2. c4 g6 3. Nc3 d5 is the Grünfeld Defense, 1. d4 d5 2. c4 c6 the Slav Defense | Read those games in the list and on their page | `Grünfeld Defense` and `Slav Defense` | PASS |
| 04 | Behaviour 5 | The names are part of the installed app | Production build. Clear worker and caches, visit the home screen once, read the caches | The precache holds `assets/untrained-openings-BURLC3Xb.js` | PASS |
| 05 | Behaviour 5 | Games are named with no network after one visit | Then stop the server, go offline, reload, open Games and a Grünfeld game | Same 92 of 93 names, `Grünfeld Defense` on the page. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/08-offline-games.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/09-offline-game-page.png` | PASS |
| 06 | Behaviour 6 | The file is a separate download | Production build | Its own file, 22.89 kB with gzip as Vite reports it | PASS |
| 07 | Behaviour 6 | Asked for when a screen names a game | With no game, open Coach, Train, Progress and Games, then import | No page request on the four screens, one after the import | PASS |
| 08 | Behaviour 6 | Asked for when a screen names an opening card | With no game, answer one Openings card, then open Progress | No page request during the card, one on Progress, which names `Nimzo-Indian Defense`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/16-progress-one-card.png` | PASS |
| 09 | Behaviour 6 | When it cannot load, the screens open with the names of the 20 trained openings | The server answers 503 for that file. Open Games, a Grünfeld game, Progress and Coach | All open. The Grünfeld game reads `King's Indian Defense`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/11-file-fails-games.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/12-file-fails-game-page.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/13-file-fails-progress.png` | PASS |
| 10 | Behaviour 6 | The failure reaches Sentry | Read what the local Sentry address received | One `TypeError`, "Failed to fetch dynamically imported module", tagged `source: untrained-openings` | PASS |
| 11 | Behaviour 7 | The page shows the full name, on as many lines as it needs | Put each of the 3,174 distinct names in the header at 375 px | 0 cut, 0 past the screen edge, 3 lines at most. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/06-longest-added-name-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/17-longest-name-fr-375.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/D1-longest-name-1280.png` | PASS |
| 12 | Behaviour 7 | The list keeps one line per name, cut with an ellipsis | Measure the 93 rows at 375 px | 0 taller than one line. 55 too long, ended by an ellipsis. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/05-list-long-names-375.png` | PASS |
| D2 | Seen | At 375 x 667, a name of two lines or more pushes the move arrows under the "Analyse this game" button | Open a game with a 3-line name on a game not analysed yet, do not scroll, tap at y = 560, where the Next arrow lies | Arrows and move counter are hidden, and the tap starts the analysis. <https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-552/docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1035/D2-before-tap.png>, <https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-552/docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1035/D2-after-tap-on-next.png>, two lines: <https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-552/docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1035/D1-longest-name-375x667.png> | FAIL |

## Notes

- **D2.** Measured on the not yet analysed page, at 375 x 667, before any scroll. The button's top edge is at 551 px.
  - One-line name: the arrows span 501.5 to 549.5 px, clear of the button by 1.5 px, and the centre of Next answers as Next.
  - Two lines: 521.5 to 569.5 px. Three lines: 541.5 to 589.5 px. In both, the centre of Next answers as "Analyse this game".
  - In this header 1,099 of the 3,174 names take two lines or more: 836 trained ones, 263 added ones.
  - The page scrolls, and the arrows are free once scrolled to the end. They are also free once the game is analysed, because the button goes away, and at 375 x 812 with insets of 50 and 34 px (`https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/14-two-lines-812-insets.png`, `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1035/15-three-lines-812-insets.png`).
  - The wrapped name causes it: with the name on one line, as before the D1 fix, the arrows were clear.
- **Rows 01, 02 and 05, the one difference.** Lichess names it `English Opening: Symmetrical Variation, Anti-Benoni Variation, Kasparov-Vaganian Gambit`, the app `English Opening: Symmetrical Variation, Anti-Benoni Variation`. The longer name is in neither shipped file. The English Opening is one of the 20 trained openings, and the spec's *Out of scope* leaves their few dozen differing lines alone.

## Verdict: FAIL
