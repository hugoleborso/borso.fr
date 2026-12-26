# Visual validation — Grade the moves of a game, and tell a miss from a blunder

- Spec: [`../spec/spec.md`](../spec/spec.md), and five more, one section each
- App: borsouvertures, at http://localhost:5175/ (production build of 35d2e29e7)
- Run at: 2026-12-26T07:36:49Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-0315.md`](visual-validation-2026-12-26-0315.md)

61 rows PASS, 6 FAIL, 1 is UNVERIFIABLE. Many taps and seeds were driven by Playwright in the browser agent-browser launched. The rows of the earlier report that are not here were not checked again.

## Test data

The data is that of [the earlier report](visual-validation-2026-12-26-0315.md#test-data). Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Points of the day beside a long flame | goal of 500, `site/src/ratings/daily-goal.core.ts` | 495 of 500 with 30 days, 45 of 100 with 30 days |
| Summary of a session | new level, band « progression not kept » | each |
| Coach sentences | `site/src/i18n/fr.json`, `en.json` | all, in both languages |

## Assertions

### Grade the moves of a game

Spec: [`../spec/spec.md`](../spec/spec.md)

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| G1 | Behaviour 1 | every move of both sides has one grade | Let the app analyse 32 games again, then step through two games | 32 of 32 games have as many grades as moves, and each ply shows one name and one badge. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/01-miss-7.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/01-opera-19.png` | PASS |
| G2 | Behaviour 2 | A move is *book* while the game is in the book | Step through the first moves of two games | « Livre » on plies 1 to 5 of one game and 1 to 7 of the other, up to the exit the page names. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/01-miss-5.png` | PASS |
| G3 | Behaviour 3 | Up to 2 is excellent, up to 5 good, up to 10 an inaccuracy, under 15 a mistake | Compare 1,740 stored grades with their losses | Each grade is in its band. The only borderline values are losses stored rounded to 2.0 and 5.0 | PASS |
| G4 | Behaviour 4 | A *miss* loses 15 points or more right after an error of the opponent that gave him 10 points or more, and leaves him no more than 5 points under what he had before that error | Read 4. O-O after 3... Qg5, then 6. Nxe5, and check the 27 misses and 107 blunders | 4. O-O is « Occasion manquée » (97 to 66 %, error of 46.1 points). 6. Nxe5 is « Gaffe ». Every miss follows a loss of 10 or more, and no blunder meets the rule of a miss. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/01-miss-7.png` | PASS |
| G5 | Behaviour 5 | *Brilliant* is a best or excellent move that gives up a knight, a bishop, a rook or a queen for less than its value […] An exchange of equal value is not a sacrifice | Analyse the Opera game and a Vienna | 10. Nxb5 and 16. Qb8+ are « Brillant », no equal exchange is. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/01-opera-19.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/01-opera-31.png` | PASS |
| G6a | Behaviour 6 | A forced move, the only legal one, is *best* and never brilliant or great | Read the grade of the 9 positions with one legal move | 9 of 9 are « best » | PASS |
| G6b | Behaviour 6 | *Great* is the best move when every other legal move loses 10 points or more | Search every legal move of the 65 positions graded great with the same engine, at the depth the app uses (10), then at depth 12 | 65 of 65 are the best move, and 65 of 65 have the second move 10 points behind or more at depth 10. At depth 12 it is 63 of 65, the two others at 8.6 and 9.5 | PASS |
| G7 | Behaviour 7 | A loss in a position already lost, under 20 points, is never a miss or a blunder | Read the losses of 15 to 20 points in lost positions | Losses of 15, 18.8 and 17.1 are graded mistake | PASS |
| G8a | Behaviour 8 | The move on the board shows its grade as a small badge on the square it reaches, and its name in the panel | Step to each move of a game | The badge is on the corner of the reached square, and the name is under the move. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/01-miss-7.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/ab-game.png` | PASS |
| G9a | Behaviour 9 | The page counts his brilliant and great moves, his misses and his blunders. A tap on one goes to the next move with that grade | Tap each count with a real touch (`scripts/phone.sh touch`) | "Great: 2" goes to 27, 33, then 27. Miss goes to 7, blunder to 11. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/ab-game.png` | PASS |
| G9b | Behaviour 9 | A grade with no move takes no room | Open a game with no miss and no blunder | Only `!!` and `!` are drawn. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/01-opera-start.png` | PASS |
| G10 | Behaviour 10 | The two buttons that jump from blunder to blunder stop at misses too, and their names say so | Tap « and » in French, read their names in both languages | They stop at both. Named « Gaffe ou occasion manquée précédente / suivante », "Previous / Next blunder or miss" | PASS |
| G11 | Behaviour 11 | The question and the explanation say that a chance was there, name the error of the opponent, and never use the word blunder | Replay the miss in French and in English | « Dg5 est une erreur. Saisis ta chance », then « Dg5 te donnait une chance. Tu as joué O-O, Cxg5 la saisissait : 97 % devient 66 %. » `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/11-replay-fr-0-ask.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/11-replay-fr-0-verdict.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/11-replay-en-1-verdict.png` | PASS |
| G13a | Behaviour 13 | The list of games counts the misses and the blunders apart | Open *Parties* after the analysis | `??` 1 and cross 1 on the row. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/00-list-after.png` | PASS |
| G15a | Behaviour 15 | It shows no grades until it is analysed again, and the page offers that in one tap | Seed an analysis in the old form | Blunders and answers are kept, no grade, « Noter les coups » grades them in one tap. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/15-old-analysis.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/16-after-regrade.png` | PASS |
| G15b | Behaviour 15 | The analysis of the next games takes them after the games never analysed | Seed 5 new games and 3 old analyses, start from the list | The 5 new ones go first, then the 3 old ones | PASS |
| G15c | Behaviour 15 | keeps its blunders, its answers, its points | Read the answers and the better moves before and after | Both answers are kept and still show their better move. The points come from those answers. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/16-after-regrade.png` | PASS |
| G15d | Behaviour 15 | and their due dates | Give the same three answers to the old analysis and to the graded one, then open the coach and *Mes parties* on 13 days from 27 December to 25 January | Each day is the same in both. The coach counts one move from 29 December and two from 10 January | PASS |
| G16 | Behaviour 16 | Analysing a game again never removes a card he already answered. A card that turns out to be a miss changes its words and keeps its id | Regrade a game with one answered card the engine no longer finds, and one that is a miss | The first is kept. The second becomes a miss with the same id. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/16-after-regrade.png` | PASS |
| G17 | Behaviour 17 | The analysis of a game does not become more than one and a half times as long as today | Build the merge base d41fa16c9 beside this commit. Analyse the same 10 games 6 times on each, in alternate order | 77.7 s before, 96.7 s after, so 1.24 times. By pair 1.02 to 1.40, on a machine shared with other agents. The engine reads 1.05 times as many nodes on these games, and 0.80 times on 12 others | PASS |
| G18 | Behaviour 18 | The page keeps the layout of one-glance-screens, behaviours 6 to 11 and 14, at each size listed there | Sweep the page at 32 sizes and insets, in both languages, in each state, with three names | Nothing scrolls, leaves the screen or covers the board, in the graded, answered, book, old, first-analysis, regrading and failed states. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/41-real-regrading-fr-375x667i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/42-real-regrade-failed-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/36-old-fr-375x667i.png` | PASS |

### See where a game left the book

Spec: [`../../leave-the-book/spec/spec.md`](../../leave-the-book/spec/spec.md)

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| B2 | Behaviour 2 | says the first move that left the book, with its number, and who played it | Open games left by each side | « Tu sors du livre : 5. Fb5 », « Ton adversaire sort du livre : 3... Dg5 ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/60-book-fr-grandprix.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/60-book-fr-miss.png` | PASS |
| B3 | Behaviour 3 | A button on that text goes to the position before that move. The board then draws the book moves […] and the panel names them, three at most | Tap the text | Position before the move, 3 arrows, « Dans le livre : 3... Fc5, Cf6, Fe7 ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/60-book-fr-miss.png` | PASS |
| B6b | Behaviour 6 | So does a game that does not start from the usual position | Import a Chess.com game that has its own start position, beside a normal one, through a stubbed answer of Chess.com | The import keeps the normal game and drops the other, so no screen can show one | UNVERIFIABLE |
| B7 | Behaviour 7 | the page says where he left the book and shows no book move until he has answered it | Open a game whose exit is a waiting blunder | « Tu sors du livre : 4... h6 » alone, no arrow. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/67-book-blunder-waiting.png` | PASS |
| B8 | Behaviour 8 | the arrow is the better move of the blunder, and the book moves stay in the text | Answer that blunder | One arrow, Bb4+, and « Dans le livre : 4... Cc6, c5 » in the text. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/67-book-blunder-answered.png` | PASS |
| B9 | Behaviour 9 | The answer needs no network and does not wait for the analysis by Stockfish | Abort the request of the longer list, then go offline, on a game never analysed | The exit is named both times. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/69-book-no-long-list.png` | PASS |
| B10a | Behaviour 10 | The page keeps the layout of one-glance-screens | Same sweep as G18 | The exit and its moves fit in every state. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/42-real-regrade-failed-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/38-failed-fr-667x375i.png` | PASS |
| B10b | Behaviour 10 | The notation follows the language | Compare French and English | « Fc5, Cf6, Fe7 » and "Bc5, Nf6, Be7". `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/60-book-en-miss.png` | PASS |

### Replay a blunder without seeing the answer first

Spec: [`../../replay-blunders-blind/spec/spec.md`](../../replay-blunders-blind/spec/spec.md)

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| R1 | Behaviour 1 | a blunder that waits to be replayed shows the move he played and no better move, neither as an arrow nor as text. The two buttons still jump | Step to a waiting move | « Tu as joué 4. O-O », no arrow. Both jumps work. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/01-miss-6.png` | PASS |
| R2 | Behaviour 2 | Once he has answered […] right or wrong, or asked to see it, the page shows its better move | Open the page with one right and one wrong answer | « Tu as joué 4. O-O. Mieux : Cxg5 » and one arrow, the same after the wrong one. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/20-answered-6.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/20-answered-10.png` | PASS |
| R3 | Behaviour 3 | A blunder that is never asked, because he played it with almost no time left, shows its better move | Seed a clock under 10 s | The better move is there, with its arrow. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/23-hurried.png` | PASS |

### Choose a daily goal above 100 points

Spec: [`../../choose-my-daily-goal/spec/spec.md`](../../choose-my-daily-goal/spec/spec.md)

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| C1 | Behaviour 1 | *Objectif quotidien* (*Daily goal*), a choice from 100 to 500 points by steps of 50. It is 100 until he changes it | Open *Général* | 100, 150 … 500, first value 100. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/70-settings.png` | PASS |
| C2 | Behaviour 2 | Every place that shows or uses the goal follows the choice at once | Pick 300, then 200, and open the places | Coach « Encore 300 points », summary « 210/150 points » with a goal of 150, goal screen « 160 » and flame follow. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/71-coach-300.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/74-session-1.png` | PASS |
| C4 | Behaviour 4 | A higher goal picked after today's was reached makes today unfinished again, and the flame then stands on yesterday | Reach the goal, then raise it to 400 | « Encore 235 points », and the flame goes back to the days before. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/72-coach-reached.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/73-coach-raised.png` | PASS |
| C5 | Behaviour 5 | the goal reached screen comes once, when the points pass the goal of the day | Play a session past 150 | Shown once, after the first answer and not after the second. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/74-session-1.png` | PASS |
| C6 | Behaviour 6 | the coach never says that the day is over, and he can still start a training | Finish the three missions with a goal of 500, at 10 h 30 and 21 h 30 | No such text, and « C'est parti ! » opens *M'entraîner*. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/75-missions-done-10h.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/75-missions-done-21h.png` | PASS |
| C8 | Behaviour 8 | The settings tab keeps its height rule and never scrolls, at each size listed in one-glance-screens behaviour 6 | Sweep the tab in both languages, signed in and out | No scroll at any listed size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/76-settings-fr-out-375x667i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/76-settings-signedin-fr-375x647i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/76-settings-fr-out-844x390i.png` | PASS |

### Read my results per opening

Spec: [`../../read-my-opening-results/spec/spec.md`](../../read-my-opening-results/spec/spec.md)

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| O1 | Behaviour 1 | its name, his percentage of wins as a whole number, one bar split in won, drawn and lost, and the number of games. The most played comes first | Seed 33 games in 8 openings | Each row has the four, 12 games first, then 7, 3, 2. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/90-progress-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/90-progress-en.png` | PASS |
| O7 | Behaviour 7 | Without any game, the list keeps today's invitation to add games | Open with no game | The invitation and its button. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/93-progress-empty-fr.png` | PASS |
| O8 | Behaviour 8 | says *Mes résultats par ouverture*, *My results by opening* | Tap it in both languages | Both names, and it opens *Progrès*. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/ab-games.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/30-list-fr-375x553.png` | PASS |
| O10 | Behaviour 10 | The names and the rows fit at 375 px with no text cut, in French and in English. The page keeps the scroll of its one list | Sweep both languages with the longest names | No name or row is cut, and the page scrolls by its list. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/91-progress-fr-375x812.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/91-progress-en-375x812.png` | PASS |

### Sharp top and steady rotation, behaviour 8 alone

Spec: [`../../sharp-top-and-steady-rotation/spec/spec.md`](../../sharp-top-and-steady-rotation/spec/spec.md)

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| S8 | Behaviour 8 | *Coach* fits a phone held sideways with no scroll | Open at 844×390, with and without insets, in both languages, in each state and with each band, then turn the phone twice | The page is 390 px in 390 in each case, and the boxes are the same after the turns. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/81-coach-flame-2-fr-844x390i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/87-band-paused+kept-fr-844x390i.png` | PASS |

### Defects and invariants, on every screen the five specs reach

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D1 | Seen | The counts of grades sit under the « and » buttons | Open a game at 667×375, with four counts of two figures | The counts stand between the buttons. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/31-start-fr-667x375i.png` | PASS |
| D2 | Seen | A long opponent name pushes the panel off the screen | Open a game against 25 W at 844×390, 667×375 and 1280×800 | The name is cut by dots, and the panel keeps its place. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/31-start-fr-844x390i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/31-start-fr-667x375i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/31-start-fr-1280x800.png` | PASS |
| D3 | Seen | The header of a game cuts its data | Open a drawn correspondence game against a 17-letter name at 375 px, and the list at 320 px | The rating, the result, the time control and the whole date are there. Only the name is cut. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/31n-start-fr-375x667i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/30-list-fr-320x568.png` | PASS |
| D4 | Seen | « Suivant » sticks out of the verdict card | Answer a miss at 667×375 with insets | The button is inside the card. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/51-miss-verdict-fr-667x375i.png` | PASS |
| D5 | Seen | A line of the French verdict starts with a colon | Answer the same miss at 844×390 and at the other sizes | The colon stays with the word before it. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/51-miss-verdict-fr-844x390i.png` | PASS |
| D6 | Seen | The tab « Ouvertures » overflows its button | Open *Progrès* in French at 320×568 | The word is inside the orange pill. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/91-progress-fr-320x568.png` | PASS |
| D7 | Seen | The goal reached screen draws its text over its button | Pass the goal at 375×553 with insets, 844×390 and 667×375 | No text covers another or the button. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/77-goal-reached-fr-844x390i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/77-goal-reached-fr-667x375i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/77-goal-reached-fr-375x553i.png` | PASS |
| D8 | Seen | The points of the day run under the level badge | Open the coach in French at 320×568, flame at 30, goal of 500, 495 points today | « 495/500 » ends at 256.6 px and the *Niveau* badge starts at 250 px. The last zero is partly covered. With 45/100 it fits, and in English too. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0653/82-coach-495-fr-320x568.png` | FAIL |
| D9 | Seen | The top of the coach's flame is cut by the edge of the screen | Watch the idle animation of the goal screen and of the summary, and keep the highest frame | Goal screen without inset: cut at 320×568, 375×553, 667×375 and 844×390, also sideways with insets. Summary: cut at 667×375 and 844×390, and the tip leaves the card over the yellow band when there is one. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0653/77-goal-cut-375x553.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0653/77-goal-cut-844x390.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0653/77-summary-cut-667x375i.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0653/79-summary-kept-fr-667x375i.png` | FAIL |
| D10 | Seen | The moon of the coach's scene touches the settings button | Open the coach at 320×568, then measure the two boxes | The moon ends at 271 px, the gear starts at 268 px, at the same height. No other size of the six has it. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0653/82-coach-495-fr-320x568.png` | FAIL |
| D11 | Seen | The text of the retry button fills its button to the edges | Let the grading fail in English at 320×568 | "Try the analysis again" takes three lines and touches the top and the bottom edge of its button. In French it takes two and fits. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0653/38-failed-en-320x568i.png` | FAIL |
| I1 | Invariant | No scroll: page of a game | `screens.ts`, then six sizes with insets, in each state | It fits in every state, regrading and failed included. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/42-real-regrade-failed-fr-375x553i.png` | PASS |
| I2 | Invariant | No scroll: replay, its verdict and its sheet | `screens.ts`, then the sweep with insets | All fit. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/51-miss-verdict-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/52-miss-sheet-fr-375x553i.png` | PASS |
| I3 | Invariant | No scroll: list of games | `screens.ts` with 8 games, then the sweep with none | With games it scrolls by its list. With none it fits at every size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/94-games-empty-fr-375x553.png` | PASS |
| I4 | Invariant | No scroll: coach | `screens.ts`, then the sweep with insets, in each state and with each band | It fits at every size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/80-coach-first-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/86-coach-two-bands-fr-375x553i.png` | PASS |
| I5 | Invariant | No scroll: settings, *Général* | `screens.ts`, then the sweep with insets | It fits at 375×553, 390×650, 412×720 and 1280×720. Signed in, in French, it scrolls by 56 px at 667×375, a size allowed to scroll, and all is reached. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/76-settings-fr-in-375x553i.png` | PASS |
| I6 | Invariant | No scroll: *Progrès*, openings, with games | `screens.ts` with games | It scrolls by its one list only. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/91-progress-fr-scrolled.png` | PASS |
| I6b | Invariant | No scroll: *Progrès* with no game | Sweep with and without insets | It fits at every size. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/93-progress-empty-fr.png` | PASS |
| I7 | Invariant | No scroll: summary of a session | Finish a session, sweep with insets, also with a new level and with the band | It fits at every size, sideways too. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/78-summary-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/78-summary-fr-844x390i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/79-summary-level-fr-375x553i.png` | PASS |
| T1 | Invariant | No unnecessary or long text: page of a game | List each sentence, count its lines at 375 px | The sentence that repeated the button is no longer drawn. But the failure text takes 3 lines in both languages: « L'analyse n'a pas pu aller au bout. Vérifie ta connexion, puis réessaie. », "The analysis could not finish. Check your connection, then try again." `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0653/42-failed-lines-fr-375x812.png` | FAIL |
| T2 | Invariant | No unnecessary or long text: replay | List each sentence at 375 px | Each is two lines at most and carries the answer. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/51-miss-verdict-fr-375x667i.png` | PASS |
| T3 | Invariant | No unnecessary or long text: list of games | List each sentence at 375 px | One sentence, on the empty screen, two lines. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/94-games-empty-fr-375x553.png` | PASS |
| T4 | Invariant | No unnecessary or long text: coach | Put each coach sentence of both languages in the bubble at 375 px, then open the one that is too long | All take two lines at most but one. "Hello, I am your coach. Shall we do three missions?" takes 3 lines at 375×812, on the first visits in English. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0653/83-coach-hello-en-375x812.png` | FAIL |
| T5 | Invariant | No unnecessary or long text: settings, *Progrès*, goal screen and summary | List each sentence | Labels only, and the invitation of the empty *Progrès* that O7 asks for. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/76-settings-fr-in-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/78-summary-fr-375x812.png` | PASS |
| E1 | Edge | Dark mode and reduced motion | `set media dark`, then `light reduced-motion` | The screens keep their colours and their layout. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/95-dark-games.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/95-dark-coach.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0653/95-reduced-progress.png` | PASS |

## Notes

- B6b: UNVERIFIABLE. The spec asks for silence on a game with another start position, and the import drops such a game before any screen.
- D8: only the narrowest of the six sizes shows it, with the longest flame of the test data. The label « Aujourd'hui » is longer than "Today", which leaves the number no room.
- D9: the drawing fits when it is still. The idle animation stretches it past the top.
- D10: 3 px, measured from the boxes.
- D11: the button keeps its height while its text takes a third line.
- T1: in the failed state the button beside the text already says « Réessayer l'analyse », so « puis réessaie » repeats it.
- T4: the same sentence takes two lines at 375×553 and 390×650, and the French one always takes two.
- Question: when 5 games are new and 3 only need their grades, the list still says « Analyser 8 parties de plus ». Should it count the two apart?

## Verdict: FAIL
