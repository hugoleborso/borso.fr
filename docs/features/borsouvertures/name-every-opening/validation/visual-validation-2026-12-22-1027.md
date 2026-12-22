# Visual validation — Name every opening of a played game

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5173/
- Run at: 2026-12-22T10:32:23Z
- Tooling: agent-browser 0.45.0

Setup. The seed holds no game. 45 games were imported through the app's own Lichess form, with `https://lichess.org/api/games/user/…` answered by a stub, then 3 more the same way. Each game opens with the moves named below and goes on with random legal moves. Expected names come from the Lichess TSV files at the commit `build-openings.ts` pins, replayed with chess.js outside the app. Ten review events of King's Indian name cards were posted to `/api/review-events` (ids `0f1e2d3c-0000-4000-8000-0000000a0000` to `…0009`). They are still in the local dev database.

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Behaviour 1 | The list of games names any opening Lichess lists | Import 45 games, scroll the whole list, compare each name with the Lichess files | 45 of 45 names equal. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/02-games-list.png` | PASS |
| 02 | Behaviour 1 | Any opening Lichess lists, over the whole list | In the page, look up the moves of all 3,865 Lichess lines with the app's own index | 3,829 return their exact name. The other 36 are all lines of the 20 trained openings, see Notes | PASS |
| 03 | Behaviour 1 | The page of a game names the opening | Open a Grünfeld game from the list | Header text `Grünfeld Defense`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/03-game-page-grunfeld.png` | PASS |
| 04 | Behaviour 1 | 1. d4 Nf6 2. c4 g6 3. Nc3 d5 is the Grünfeld Defense | Read the 8 games that open so | `Grünfeld Defense` on all 8 | PASS |
| 05 | Behaviour 1 | 1. d4 d5 2. c4 c6 is the Slav Defense | Read the game that opens so | `Slav Defense` | PASS |
| 06 | Behaviour 2 | Progress shows one row per opening, with its own rating | Open Progress, press *Show all 27* | 27 rows, no name twice. A figure shows from 5 games, "5 games needed" below. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/05-progress-all.png` | PASS |
| 07 | Behaviour 2 | Grünfeld games leave the King's Indian row | 8 King's Indian games won, 9 Grünfeld games lost or won | King's Indian `+267, 8 games`. Grünfeld `-215, 9 games`. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/04-progress.png` | PASS |
| 08 | Behaviour 2 | The coach's advice reads the same names | Open Coach with 10 King's Indian name answers | "You play King's Indian Defense 267 points better than you know it", the same name and figure as the Progress row. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/06-coach.png` | PASS |
| 09 | Behaviour 3 | A position one of the 20 openings names keeps that name | In the page, compare an index of the 20 openings alone with the full index | 2,313 positions compared, 0 changed name or opening | PASS |
| 10 | Behaviour 4 | Every first move has a name | Import one game for each of the 20 first moves | 20 of 20 named, from `Anderssen's Opening` (a3) to `Amar Opening` (Nh3) | PASS |
| 11 | Behaviour 4 | A standard game no longer falls under "Other openings" | Read all 27 rows of Progress | No row reads `Other openings` | PASS |
| 12 | Behaviour 5 | Games are named with no network after one visit | Production build served locally. Clear worker and caches, visit the home screen once, stop the server, reload, open Games, a game and Progress | 45 of 45 names equal, `Grünfeld Defense` on the game page, same Progress rows. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/07-offline-games.png`, `…/08-offline-progress.png`, `…/22-offline-game-page.png` | PASS |
| 13 | Behaviour 5 | The names are part of the installed app | Read the worker's precache after that one visit | It holds `assets/other-openings-BURLC3Xb.js` | PASS |
| 14 | Behaviour 6 | The file is a separate download | Production build, network log | `other-openings-BURLC3Xb.js` is its own file, 23 kB with gzip | PASS |
| 15 | Behaviour 6 | Asked for when a screen names a game or an opening card | Signed out with no game, open Coach, Train, Progress and Games, then import | No page request on the four screens. One request once the games are in. The worker precaches it apart from that, as row 13 needs | PASS |
| 16 | Edge case | A game that leaves every known line keeps its last name | Games that go on with random moves, and Grünfeld 4. h4 followed by shuffles | Names held to the end, the last one `Grünfeld Defense: Zaitsev Gambit` | PASS |
| 17 | Edge case | A position reached in another order of moves gets the same name | 1. d4 g6 2. c4 Nf6 3. Nc3 d5, and 1. c4 c6 2. d4 d5 | `Grünfeld Defense` and `Slav Defense` | PASS |
| 18 | Edge case | "Accepted" and "Declined" stay openings of their own | One game each of Benko Gambit, Benko Gambit Accepted, Queen's Gambit Accepted and Declined | Four separate rows in Progress | PASS |
| 19 | Out of scope | The Openings skill, the decks and Explore keep the 20 openings | Open each. Read the skill's cards in the page | 2,313 cards, none naming an added opening. Explore offers only e4, d4, c4 and Nf3 at the start. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/20-openings-skill.png`, `…/17-decks.png`, `…/18-explore.png` | PASS |
| 20 | Implied | 375 px, English and French | List elements past the right edge on Games, a game, Progress and Coach (Coach and the game page in English only) | None but two decorative ellipses of the Coach scene. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/09-games-375.png`, `…/10-progress-375.png`, `…/11-coach-375.png`, `…/15-games-fr-375.png`, `…/16-progress-fr-375.png` | PASS |
| 21 | Implied | Dark mode | `set media dark` on Games and a game | Names stay readable. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/13-game-page-dark.png`, `…/14-games-dark.png` | PASS |
| 22 | Reachability | Games offers a path to add a game | Games, *Import*, *Import my games* | 45 games stored. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-22-1027/01-import-done.png` | PASS |
| D1 | Seen | The page of a game cuts a long opening name at 375 px, and no screen shows the rest | Open the game named `English Opening: King's English Variation, Four Knights Variation, Fianchetto Line, with .. d6, Be7` | It reads "English Opening: King's English Variation, Four Knight…". <https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/lessons-from-pr-552/docs/features/borsouvertures/name-every-opening/validation/visual-validation-2026-12-22-1027/21-longest-name-375.png> | FAIL |

## Notes

- **D1.** The name sits on one line, 303 px wide, and ends in "…". It has no `title`, and the Games list cuts it too. Every distinct name was measured in that element: 260 of the 1,272 names this feature adds are cut, such as `Grob Opening: Grob Gambit, Fritz Gambit, Romford Countergambit`, and 833 of the 1,902 names of the 20 trained openings. The cut style is older than this feature. The opening itself, before the colon, stayed readable in the games opened.
- Question: the Games list also ends long names in "…" at 375 px, such as "Benko Gambit Accepted: Fully Accepted Va…". The game page shows that one whole. Should the list keep one line per name?
- Question: 36 Lichess lines of the 20 trained openings get another name of the same opening or a shorter one, such as `Queen's Gambit Declined: Barmen Variation` for `Exchange Variation, Reshevsky Variation`. The spec's *Out of scope* leaves these few dozen lines out, so row 02 passes. Is that still the choice?

## Verdict: FAIL
