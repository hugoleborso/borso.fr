# Visual validation — Analyse my moves, show the moves to imagine, leave the book

- Continues: [`visual-validation-2026-12-26-0653.md`](./visual-validation-2026-12-26-0653.md)
- Spec: [`../spec/spec.md`](../spec/spec.md), [`show-the-moves-to-imagine`](../../show-the-moves-to-imagine/spec/spec.md), [`leave-the-book`](../../leave-the-book/spec/spec.md)
- App: borsouvertures, at http://localhost:5175/ (production build of `91eefa71e`)
- Run at: 2026-12-26T08:26:38+00:00
- Tooling: agent-browser 0.45.1, driven over CDP with real touch events

*PASS.* D7 is fixed. Only D7 and the rows on a move written with its number were checked.

## Test data

The data of [the first report](./visual-validation-2026-12-26-0315.md#test-data), and for the games that of [the report on grades](../../grade-my-moves/validation/visual-validation-2026-12-26-0315.md#test-data). Lines added:

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Moves to imagine | All of them, `site/src/training/vision/blindfold-cards.core.ts` | The 102 lines, fr and en |
| Explanation of an opening | All of them, `site/src/training/openings/opening-cards.core.ts` | The 2313 texts, fr and en, with a placeholder for the name of the parent opening, which follows the moves |

## Assertions

### Analyse my moves after a problem

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| D7 | Seen | A move number stays on the line of its move | Read the line of each number and of its move, in French and in English, at 25 sizes and insets: the 102 lines to imagine in the question and beside the verdict, and the 2313 opening explanations on the verdict and in *Tout lire*. Each text was written in turn in the element the screen draws | 0 split, 0 ordinary space after a number, 0 text wider than its box. « 4... Cd7 / 5. Fc4 Cgf6 » at 320 × 568, one line at 667 × 375. The opening verdict breaks before « 6. Cf3 » `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/vision-findmove-fr-320x568t0.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/vision-check-fr-667x375t0.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/D7-opening-verdict-fr-320x568.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/D7-opening-verdict-en-320x568.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/D7-sheet-fr.png` | PASS |
| A12 | Behaviour 9 | The moves of the line are written under the board in the notation of his language, with the current one marked. A tap on a move goes to it. Each move is at least 44 px high | Open the solution, tap the third move, fr and en | This screen writes no number, so the change does not reach it. Seven moves, 44 px, the tapped one marked `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/A12-solution-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/A12-solution-en.png` | PASS |

### Show the moves to play in my head

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| V1 | Behaviour 1 | The moves are on a line of their own, above the question and larger, with the label *De tête*, *In your head* | Read sizes and tops on three kinds of question, fr and en | Moves 24 px at y 459, question 18 px at y 510 or lower, label 16 px at y 439 `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/V-findmove-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/V-findmove-en.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/typed-vision.png` | PASS |
| V4 | Behaviour 4 | After the answer, the board plays the moves and stays on the final position. The moves stay written beside the explanation | Right answer, wrong square, then compare each position | Every position equals the expected one. « 4... Cd7 5. Fc4 Cgf6 » and « 9... Fe6 10. f4 Dc8 » stay above the explanation `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/V-findmove-verdict-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/V-findmove-verdict-en.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/V-capture-verdict-fr.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/typed-visionverdict.png` | PASS |
| V8 | Behaviour 8 | A screen reader reads the label, the moves, then the question | Read the accessibility tree | *De tête*, « 4... Cd7 5. Fc4 Cgf6 », *Quel coup blanc donne échec ?*, in that order | PASS |
| V12 | Behaviour 12 | The layout of one-glance-screens with three moves and four answers. The notation follows the language | 25 sizes and insets, fr and en, three kinds of question and two verdicts | No scroll, no overlap, nothing outside the insets, no button under 44 px. *Cgf6* in French, *Ngf6* in English `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/vision-findmove-fr-375x667t20.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/vision-findmove-en-320x568t0.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/vision-findmove-en-844x390t0.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/vision-findmove-verdict-fr-320x568t0.png` | PASS |

### See where a game left the book

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| B2 | Behaviour 2 | The page says the first move that left the book, with its number, and who played it | Open games left by each side, fr and en | « Tu sors du livre : 5. Fb5 », « Ton adversaire sort du livre : 3... Dg5 », "You left the book: 5. Bb5" `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/60-book-fr-grandprix.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/60-book-fr-miss.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/60-book-en-grandprix.png` | PASS |
| B3 | Behaviour 3 | A button on that text goes to the position before that move. The board draws the book moves and the panel names them, three at most | Tap the text | Position after 3. Fc4, three arrows, « Dans le livre : 3... Fc5, Cf6, Fe7 » `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/60-book-fr-miss.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/typed-book.png` | PASS |
| B4 | Behaviour 4 | The move of his deck comes first, then the move held by the most lines | Open the same two games as the earlier run | « 4... Cc6, c5 » and « 3. f4, g3, d3 », the order counted then `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/60-book-fr-deckfirst.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/60-book-fr-deckfirstw.png` | PASS |
| B5 | Behaviour 5 | When no line goes further, the page says that the book ends at that move, and names no move to play | Open the Caro-Kann of the spec | « Le livre s'arrête à 4. Cf3 », no arrow and no move named `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/60-book-fr-caro.png` | PASS |
| B7 | Behaviour 7 | A waiting blunder: the page says where he left the book and shows no book move | Open a game whose exit is a waiting blunder | « Tu sors du livre : 4... h6 » alone, no arrow `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/67-book-blunder-waiting.png` | PASS |
| B8 | Behaviour 8 | An answered blunder: the arrow is its better move, and the book moves stay in the text | Answer that blunder | One arrow, Fb4+, and « Dans le livre : 4... Cc6, c5 » `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/67-book-blunder-answered.png` | PASS |
| B10a | Behaviour 10 | The page keeps the layout of one-glance-screens, at each size | 32 sizes and insets, fr and en, eight states with the longest names. Then the line of each numbered move on 13 games | No page or inner scroll, nothing outside the screen or over the board. 9,728 numbered moves measured, 0 split `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/35-widebook-fr-320x568i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/35-widebook-en-375x667i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/33-answered-fr-320x568i.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/36-old-fr-375x667i.png` | PASS |
| B10b | Behaviour 10 | The notation follows the language | Compare French and English | « Fc5, Cf6, Fe7 » and "Bc5, Nf6, Be7" `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/60-book-fr-miss.png` `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-0751/60-book-en-miss.png` | PASS |

## Notes

No row failed and none is unverifiable.

## Verdict: PASS
