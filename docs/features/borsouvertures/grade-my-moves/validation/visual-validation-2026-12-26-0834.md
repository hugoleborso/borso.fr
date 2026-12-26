# Visual validation — Grade the moves of a game, and tell a miss from a blunder

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: borsouvertures, at http://localhost:5174/ (production build of 48c6492d3)
- Run at: 2026-12-26T08:47:56Z
- Tooling: agent-browser 0.45.1
- Continues: [`visual-validation-2026-12-26-0751.md`](visual-validation-2026-12-26-0751.md)

D12, D13, D14, D15 and behaviour 15 PASS. Two small defects seen on the same screens FAIL, D16 and D17. No other row was checked. The sizes are the six of `screens.ts` plus 844×390, each with and without insets. Playwright drove the taps and seeds in the browser agent-browser launched.

## Test data

The data is that of [the first report](visual-validation-2026-12-26-0315.md#test-data) and the lines [a later one](visual-validation-2026-12-26-0653.md#test-data) added. One line is new, for the last sentence of behaviour 15.

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Old analysis with a blunder in the book | none, `site/src/games/replayable-analyses.core.ts` | 1. f3 e5 2. g4 Qh4#, analysed by the build of `d41fa16c9`: never answered, answered right, answered wrong. Beside it, a Petrov with one blunder out of the book |

## Assertions

### Games analysed before, behaviour 15

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| G15a | Behaviour 15 | A game analysed before this change keeps its blunders | Let the build of `d41fa16c9` analyse the game that ends in the Fool's Mate, then open that analysis here | 2. g4 is in the book and was a blunder, 43 % to 0 %. The list counts one `??`, the page says « 1 gaffe dans cette partie » and the replay asks it. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-old-build-list.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-none-before-list-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-none-before-foolsmate-at3-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-none-before-replay-fr.png` | PASS |
| G15b | Behaviour 15 | It shows no grades until it is analysed again, and the page offers that in one tap | Open the page, then tap « Noter les coups » once | No grade and no badge before. After one tap each move has its grade, 2. g4 is « Livre ». `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-none-before-foolsmate-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-none-after-foolsmate-at3-fr.png` | PASS |
| G15c | Behaviour 15 | Once it is graded, a blunder the book holds leaves the moves to replay | Grade the two games, never having answered | The Fool's Mate says « Rien à rejouer dans cette partie. » and the list « Rien à rejouer ». The other game keeps 4... Cf6, a blunder out of the book. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-none-graded-foolsmate-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-none-after-list-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-none-graded-petrov-fr.png` | PASS |
| G15d | Behaviour 15 | unless he answered it | The same with the blunder answered right, then with it answered wrong, in French and in English | It stays to replay in both cases: the button is there and *Mes parties* asks two questions, as before the grading. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-ans-after-foolsmate-at3-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-ans-after-replay-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/15-missed-after-foolsmate-at3-en.png` | PASS |
| G15e | Behaviour 15 | its answers, its points and their due dates | Answer the book blunder on 22 and 25 December, then compare the old and the graded analysis | 70 points both times, and the same two answers. The coach first speaks of a move to replay on the same day, among 26 to 29 and 31 December and 2, 4, 8 and 15 January: 8 January. (Text of the screens, equal.)  | PASS |
| G15f | Behaviour 15 | The analysis of the next games takes them after the games never analysed | Seed 5 new games and 3 old analyses, start from the list | Stored in this order: grandprix, caro, albin, transpo, inbook, all new, then opera, miss, vienna, all old. (Read in the device's database.)  | PASS |

### Defects

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D12 | Seen | The decor of the goal reached screen runs into the coach and the number | Pass the goal with the screen opened at each size, in both languages, and cross each lantern with the coach, the texts and the button | No lantern meets any of them. All of them hang at the two edges. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D12-goal-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D12-goal-fr-320x568.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D12-goal-fr-320x568i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D12-goal-fr-667x375.png` | PASS |
| D13 | Seen | The coach shrinks to a speck when two bands show | Open the coach with both bands, at each size | With insets at 375×553 and 320×568 the coach is no longer drawn. It is 67 px wide or more everywhere else. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D13-two-bands-320x568i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D13-two-bands-390x650i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/D13-two-bands-375x553.png` | PASS |
| D14 | Seen | The current bead of the day is cut at the bottom on the summary | Finish a session with the band and a new level, at 375×553 and 320×568 with insets, in both languages | The bead is whole, with room above the button. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/79-summary-kept-fr-375x553i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/79-summary-kept-fr-320x568i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/79-summary-kept-en-375x553i.png` | PASS |
| D15 | Seen | The new level breaks between its word and its number | Finish a session with a new level at 667×375 and 844×390, in both languages | « Niveau 4, / Tour ! » and "Level 4, / Rook!". Upright it takes one line. `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/79-summary-level-fr-667x375i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/79-summary-level-fr-844x390i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0834/79-summary-level-en-844x390i.png` | PASS |
| D16 | Seen | Stars stick out of the letters on the goal reached screen | Hide the decor, then count the pixels of the title under each star, at the sizes up to 412 px wide in both languages, and look at the pictures enlarged | A star shows under a letter like an accent: under the first « a » of « atteint » at 375×553, and under the « a » of "Goal" at 320×568 with insets. By the pixel count the title also meets stars at 375×553 with insets and at 390×650 with insets, in both languages. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0834/D16-star-fr-375x553.png` `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0834/D16-star-en-320x568i.png` | FAIL |
| D17 | Seen | The second band is stuck to the panel of the coach | Open the coach with both bands at 375×553 with insets, and measure the boxes | The band ends at 178 px and the panel starts at 179 px, in both languages. The two bands are 8 px apart, and the panel is 15 px below at 320×568 with insets. `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/funny-davinci-zqb4v7/docs/features/borsouvertures/grade-my-moves/validation/visual-validation-2026-12-26-0834/D17-band-panel-375x553i.png` | FAIL |

## Notes

- D16: the stars are the small yellow dots of the decor. The last change moved the lanterns and left the stars. Those behind the large number are the same yellow and mostly hidden by it, so only the title is counted here.
- D17: it needs both bands and the insets at 375×553. The coach that used to fill that room is no longer drawn there.

## Verdict: FAIL
