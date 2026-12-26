# Technical validation — Learn a line, and the ten specs that ship with it

- Spec: [`../spec/spec.md`](../spec/spec.md), and `docs/features/borsouvertures/<slug>/spec/spec.md` for analyse-my-moves, choose-my-daily-goal, grade-my-moves, leave-the-book, read-my-opening-results, replay-blunders-blind, replay-the-opening, sharp-top-and-steady-rotation (behaviour 8 only), show-the-moves-to-imagine and take-back-a-move
- Plan: [`../plan/plan.md`](../plan/plan.md), for learn-a-line. The other specs have none by design.
- Branch: claude/funny-davinci-zqb4v7
- Base: d41fa16c948cbb875ef1d0e4f34a0146de742de1
- Run at: 2026-12-26T02:46:10Z
- Round: 1
- Reviewed: 2cb5d88bd65215fb30f160bf4a1b68b3d15022dc
- Touched workspaces: @borso-app/borsouvertures (site, content, documents), and root `scripts/` with `.github/workflows/iphone.yml`

12 use cases routed to /visual-validation; out of scope for this report.

Paths are relative to `apps/borsouvertures/site/src/` unless they start elsewhere. The two blocking defects each have a row in A and the matching coverage row in D. The rest of sharp-top-and-steady-rotation waits for the next round.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | learn-a-line 1 | The deck page counts the lines learned | components/organisms/DeckPage.tsx:124 | `{t('decks.learned-count', {` with `learned: progress.learnedLineCount` | PASS |
| A02 | learn-a-line 2 | *Apprendre* starts the first line not learned, whatever the daily limit | review/line-progress.core.ts:155 | `if (next !== null) return { kind: 'learn', lines: [next] };` | PASS |
| A03 | learn-a-line 3 | *Réviser* plays the due lines, else the one played longest ago | review/line-progress.core.ts:157 | `if (due.length > 0) return { kind: 'review', lines: due };` then `selectLinePlayedLongestAgo(lines, finishedLines)` | PASS |
| A04 | learn-a-line 4 | Traps, *Revoir la ligne* and *Retirer* are reachable, and the names deck has no tab | components/organisms/LineSession.tsx:88, components/molecules/LineEnd.tsx:39 | `REMOVE_BY_PERSONAL_DECK[`${isPersonalDeck(deck.id)}`]`; `label={t('decks.line-pass.step-through')}` | PASS |
| A05 | learn-a-line 5, 7 | A line not learned starts guided, then leads by itself to memory | review/line-pass-machine.utils.ts:179-181, 299 | `beginPass(next, next.isLearned ? 'memory' : 'guided');`; `if (pass.mode === 'guided') { … beginPass(prepared, 'memory');` | PASS |
| A06 | learn-a-line 6 | Any other guided move is refused and stores nothing | review/line-pass-machine.utils.ts:285 | `if (!isQuestion \|\| isSameSquares(asked.move.uci, uci)) return 'refused';` | PASS |
| A07 | learn-a-line 8, 9 | A miss is shown, corrected by hand, and asked again at the end | review/line-pass-machine.utils.ts:188, 236 | `askNextReturn({ prepared, pass: { ...pass, returningPlies: pass.missedPlies } });` | PASS |
| A08 | learn-a-line 10, 17 | Learned is read from the events, right or wrong, older ones included | review/line-progress.core.ts:81 | `isLearned: oldestLastAnswer !== NEVER,` | PASS |
| A09 | learn-a-line 11 | The end names the moves known and offers the next line | components/molecules/LineEnd.tsx:32, components/organisms/LineSession.tsx:85 | `t('decks.line-pass.known', { count: knownCount, total: moveCount })`; `selectLinesAfter(buildPreparedLineRef(current.prepared), nextLines)` | PASS |
| A10 | learn-a-line 12, 13 | Today plays learned lines with a due move, and an added line the day after | review/line-progress.core.ts:62, 115; review/daily-plan.core.ts:171 | `listCoveringLines(lines.filter((line) => line.isLearned))`; `card.dueFromDay ?? null` | PASS |
| A11 | learn-a-line 14 | Traps enter once a line of the deck is learned, and the limit counts cards only | review/daily-plan.core.ts:160 | `const startedDeckIds = new Set(lines.filter((line) => line.isLearned).map((line) => line.deckId));` | PASS |
| A12 | learn-a-line 15 | Today, the decks and the summary count lines and cards | components/molecules/ReviewSummary.tsx:32, components/molecules/DeckRow.tsx:46 | `t('review.completed.due-tomorrow', { lines: tomorrow.lineCount`; `t('decks.row-learned', {` | PASS |
| A13 | learn-a-line 16 | One first answer per move and day, and every miss | review/line-pass-machine.utils.ts:233, 267 | `storeAnswer(move.cardId, 'missed')`; `run.cardIdsToStore.has(move.cardId)) storeAnswer(move.cardId, 'recalled')` | PASS |
| A14 | learn-a-line 19 | No evaluation bar in a pass | components/organisms/LinePassStage.tsx:106 | `evaluationBar={null}` | PASS |
| A15 | learn-a-line Production strategy | One product event when a line is learned, with its deck | review/line-pass-machine.utils.ts:186 | `options.recordProductEvent({ name: 'line_learned', deckId: prepared.deck.id });` | PASS |
| A16 | learn-a-line Changes, Vocabulary | *Learned line*, *guided pass* and *pass from memory* enter VOCABULARY.md, and DESIGN.md follows | ../../VOCABULARY.md, ../../DESIGN.md | `## Learned line`, `## Guided pass`, `## Pass from memory`; DESIGN: *A line session names the line, then the pass and the reader's move count* | PASS |
| A17 | analyse-my-moves 2 | No board shakes, and a wrong choice button still does | components/atoms/TrainingChoiceButton.tsx:23 | `bg-verdict-wrong text-on-verdict-wrong animate-shake`, the only use of `animate-shake` in the site | PASS |
| A18 | analyse-my-moves 3 | *Analyser* only on an answered card that asked for moves | training/card-analysis.core.ts, `selectAnalysedCard` | `if (cardOutcome === null \|\| board === null \|\| step === undefined) return null;` | PASS |
| A19 | analyse-my-moves 5 | Leaving brings back the same verdict | components/organisms/TrainingAskedCard.tsx:255-257 | `{analysedCard !== null && isAnalysing ? (` … `onLeave={() => setIsAnalysing(false)}` | PASS |
| A20 | analyse-my-moves 6, 7, 8 | Two lines or one, opening after his last move | training/card-analysis.core.ts:54, 79 | `const isSolutionEnough = playedMovesUci.length === 0 \|\| isSameLine(playedMovesUci, solutionUci);`; `openingPosition: countMovesUntilHisLast(playedMovesUci),` | PASS |
| A21 | analyse-my-moves 9, 10 | Moves written in his notation, and two buttons blocked at each end | components/organisms/CardAnalysisScreen.tsx:170 | `isDisabled={isLineStepControlBlocked(position, control, moveCount)}` | PASS |
| A22 | analyse-my-moves 11, 12, 13 | Either side moves, an idea replaces the rest, a button puts the line back | training/card-analysis.core.ts:84, 99; components/organisms/CardAnalysisScreen.tsx:121, 161 | `movesUci: isNextMove ? movesUci : [...movesUci.slice(0, position), uci],`; `mover="both"`; `isDisabled={!isAnalysisChanged(analysis, line)}` | PASS |
| A23 | analyse-my-moves 14, 15 | The bar of Explore, under its setting, and none on the question | components/organisms/CardAnalysisScreen.tsx:71; components/organisms/TrainingAskedCard.tsx:187 | `useStockfishEvaluation(fen, isEvaluationBarShown)`; `evaluationBar={null}` | PASS |
| A24 | analyse-my-moves 16 | The bar is 12 px with text turned along it | components/atoms/BoardStage.tsx:17; components/atoms/EvaluationBar.tsx:19 | `[--evaluation-bar-size:0.75rem]`; `[writing-mode:vertical-rl] rotate-180` | PASS |
| A25 | analyse-my-moves Data shape | The snapshot holds the moves played, and a new card empties them | training/training-machine.utils.ts:82, 188 | `playedMovesUci: [],`; `playedMovesUci: [...snapshot.playedMovesUci, wrongMoveUci],` | PASS |
| A26 | choose-my-daily-goal 1 | 100 to 500 by steps of 50, 100 by default | ratings/daily-goal.core.ts:4-6 | `DEFAULT_DAILY_GOAL = 100`, `HIGHEST_DAILY_GOAL = 500`, `DAILY_GOAL_STEP = 50` | PASS |
| A27 | choose-my-daily-goal 2 | Coach, summary and flame read the picked goal | coach/celebration.core.ts:53-54 | `goal: readDailyGoal(projection, pickedGoals, today), streakDays: countGoalDays(projection, pickedGoals, today),` | PASS |
| A28 | choose-my-daily-goal 3, 4, data shape | Each day keeps the last goal picked on it or before it | ratings/daily-goal.core.ts:39 | `return pickedGoals.findLast((goal) => goal.fromDay <= day)?.points ?? DEFAULT_DAILY_GOAL;` | PASS |
| A29 | choose-my-daily-goal 5 | The goal screen comes once | training/training-machine.utils.ts:137 | `isGoalJustReached: dailyGoal.isReached && !snapshot.dailyGoal.isReached,` | PASS |
| A30 | choose-my-daily-goal 6 | The coach says the day is over only when the goal is reached | coach/coach-advice.core.ts:99 | `if (!situation.goal.isReached) return null;` | PASS |
| A31 | choose-my-daily-goal 7 | An unknown stored goal reads as 100 | state/persistedState.utils.ts:60-63 | `.array(pickedGoalSchema.nullable().catch(null)).catch([])` | PASS |
| A32 | grade-my-moves 1, 2 | Every move has one grade, the first that fits: **book**, miss, blunder… | games/game-grades.core.ts:28 | `kindByPly.get(ply) ?? (ply < bookPlies ? 'book' : grade)`. The stored blunder or miss is read before the book. Failing case, run with a probe: `projectShownGrades` with a blunder kept at ply 5 and `bookPlies` 6 returns `book ×5, 'blunder', 'best'`, where the spec gives `book` at ply 5. A reader gets there two ways. He adds to his deck, from Explore, a line that holds the blunder move after the analysis. Or he answered, before this change, a blunder that sits inside the book, and `keepAnsweredBlunders` keeps it when the game is analysed again. The board then shows *Gaffe* while the panel of the same page counts that move in the book. | FAIL (blocking) |
| A33 | grade-my-moves 3 | The losses 2, 5, 10 and 15 | games/move-grade.core.ts, `EXCELLENT_LOSS`, `GOOD_LOSS`, `INACCURACY_LOSS` | `if (loss > INACCURACY_LOSS) return { grade: 'mistake', loss: roundedLoss };` | PASS |
| A34 | grade-my-moves 4, 7 | Miss against blunder, and neither in a lost position | games/move-grade.core.ts:148-149 | `if (before < LOST_BELOW_PERCENT) return 'mistake';` `return after >= readChancesBeforeError(opponentMove) - MISS_MARGIN ? 'miss' : 'blunder';` | PASS |
| A35 | grade-my-moves 5 | Brilliant is a sacrifice, not worse, not already won | games/move-grade.core.ts:163 | `if (isSharp && isSacrifice()) return 'brilliant';` | PASS |
| A36 | grade-my-moves 6 | *Great* is the best move when every other legal move loses 10 points or more, for both sides (behaviour 1) | games/move-grade.core.ts:119; games/game-analyser.utils.ts:171-173 | `movesUci: [bestMovesUci[ply], movesUci[ply]].map(String)` and `(ply) => !evaluationsByPly.has(ply)`. An opponent move whose screening fell by 10 points is compared on two moves, then left out of the search of the other moves. Failing case, run through `createGameAnalyser` with a scripted engine: White, the opponent, plays `e2e4`, which the engine names best, the next position screens at 400 centipawns for him instead of 0, and every other move is at -900. The searches are two screenings and `searchmoves e2e4 e2e4`, and the stored grade is `best`, taken for a forced move, where the spec gives `great`. The reverse holds too: a played move that beats the screened best by 10 points is `great` though no third move was searched. Rarity, measured with the shipped engine on 238 generated games: none of 713 opponent comparisons compared a move with itself. | FAIL (blocking) |
| A37 | grade-my-moves 8 | The badge sits on the square reached, with a sign per grade | components/organisms/GamePage.tsx:174 | `mark={step === null \|\| grade === null ? null : { tone: grade, square: step.toSquare }}` | PASS |
| A38 | grade-my-moves 9 | His own moves are counted by grade, and a tap goes to the next | games/game-grades.core.ts:47 | `.filter(([ply, shown]) => shown === grade && selectSideOfPly(ply) === readerSide)` | PASS |
| A39 | grade-my-moves 10 | The jump buttons stop at misses and say so | i18n/fr.json:885-886 | `"Gaffe ou occasion manquée précédente"`, `"Gaffe ou occasion manquée suivante"` | PASS |
| A40 | grade-my-moves 11 | A miss has its own question and explanation | games/blunder-cards.core.ts:71-75 | `key: 'games.miss.explanation'`, `error: readOpponentError(game, miss),` | PASS |
| A41 | grade-my-moves 13 | Blunders and misses counted apart, and the mission renamed | games/game-list.core.ts:70; i18n/fr.json:579, en.json:579 | `waiting.filter(({ kind }) => kind === 'miss').length`; `"Rejoue tes parties"`, `"Replay your games"` | PASS |
| A42 | grade-my-moves 14 | No text calls a miss a blunder | i18n/fr.json:756-770 | `"miss": "Occasion manquée"`, `"blunder": "Gaffe"`. The clock advice names blunders only, and `clock.core.ts` leaves out the misses. | PASS |
| A43 | grade-my-moves 15 | Older games keep their blunders and come after the games never analysed | games/analysis-order.core.ts:39; components/organisms/GamePage.tsx:239 | `pass: Number(analysedIds.has(game.id)),`; `{isGradingWaiting ? <GradeAction onAnalyse={askForAnalysis} /> : null}` | PASS |
| A44 | grade-my-moves 16 | A new analysis keeps an answered card and its id | games/answered-blunders.core.ts:14 | `!foundPlies.has(ply) && answeredCardIds.has(buildBlunderCardId(found.id, ply))` | PASS |
| A45 | grade-my-moves 17 | The analysis takes at most 1.5 times as long, on the same games | games/game-analyser.utils.ts | The branch holds no figure, so this review measured it with the shipped Stockfish worker in Node. Added searches against the ones the base makes: 1.11 on 170 games (none above 1.5), 1.18 on 30 games at Elo 1900, 1.11 on 30 at Elo 1400. Games were generated by the engine. See Notes for 3 single games above. | PASS |
| A46 | grade-my-moves Data shape | Optional `grades`, `kind` read as `blunder` when absent, words in the vocabulary | games/stored-analysis.core.ts:25, 35 | `kind: z.enum(['blunder', 'miss']).default('blunder'),`; `grades: z.array(z.object({ grade: gradeSchema, loss: percentSchema })).optional(),` | PASS |
| A47 | leave-the-book 1 | The two lists plus his decks, by position | components/organisms/GamePage.tsx:130 | `addDecksToBook(listsBook, decks)` | PASS |
| A48 | leave-the-book 2, 5 | Who left it, or the book ends | games/game-book.core.ts:78 | `if (moves.length === 0) return 'book-end';` | PASS |
| A49 | leave-the-book 3, 4 | Three moves at most, his deck first, then the most held | games/game-book.core.ts:87-89 | `Number(isInHisDeck(right)) - Number(isInHisDeck(left)) \|\| right.lineCount - left.lineCount`; `.slice(0, BOOK_MOVES_SHOWN)` | PASS |
| A50 | leave-the-book 6 | Nothing for a game inside the book, nor from another start | games/game-book.core.ts, `findBookExit`; games/chesscom.core.ts:103; games/lichess.core.ts:44 | `return null;` after the last ply; `if (CUSTOM_START_PATTERN.test(game.pgn)) return null;`; `variant: z.literal(STANDARD_VARIANT)`. Such a game is never imported. | PASS |
| A51 | leave-the-book 7, 8 | A waiting blunder hides the book moves, an answered one keeps its arrow | games/game-page.core.ts:143, 154 | `const moves = isAnswerWaiting ? [] : exit.moves;`; `if (better !== null && better !== undefined) return [better.uci];` | PASS |
| A52 | leave-the-book 9 | A list that cannot load leaves the others working | games/game-openings.setup.ts:17-19 | `} catch (error) { reportTaggedError(error, { source: 'untrained-openings' }); return [];` | PASS |
| A53 | read-my-opening-results 1, 2 | Whole percentage of wins, the most played first | ratings/opening-performance.core.ts:54 | `return Math.round((FULL_PERCENT * wins) / games);` | PASS |
| A54 | read-my-opening-results 3 | Three looks and a text for screen readers | components/atoms/ResultsBar.tsx:12, 24 | `drawn: PART_CLASS + ' bg-(image:--image-drawn)'`; `role="img" aria-label={label}` | PASS |
| A55 | read-my-opening-results 4 | All games, then the last 20 | components/organisms/ProgressOpenings.tsx:97-98 | `results={games}`, `results={recentGames}` | PASS |
| A56 | read-my-opening-results 5 | A row holds results only | ratings/opening-progress.core.ts, `OpeningProgressRow` | `{ openingId; openingName; results: GameResults }` | PASS |
| A57 | read-my-opening-results 8 | The link says *Mes résultats par ouverture* | i18n/fr.json:774, en.json:774 | `"Mes résultats par ouverture"`, `"My results by opening"` | PASS |
| A58 | read-my-opening-results 9 | The coach keeps its comparison | ratings/rating-gap.core.ts:67 | `games < FEWEST_GAMES_FOR_A_GAP \|\|` | PASS |
| A59 | replay-blunders-blind 1, 2, 3 | No better move until answered, save for a hurried blunder | games/game-page.core.ts:91 | `if (!isAnswered && !isPlayedInAHurry(game, ply)) return null;` | PASS |
| A60 | replay-blunders-blind 5, 6 | 10 points and 0 for a game, from the day of the change on | ratings/points.core.ts:23, 54 | `BLUNDERS_PAY_LESS_FROM_DAY: CalendarDay = '2026-12-27'`; `if (day < BLUNDERS_PAY_LESS_FROM_DAY) return guessedPoints;` | PASS |
| A61 | replay-the-opening 1, data shape | Only an opening card carries its moves | training/openings/opening-cards.core.ts:181; training/opening-replay.core.ts:41 | `movesFromStartUci: right.line.movesUci,`; `if (movesUci === undefined) return { fen, leadingSquares: [], arrows: null };` | PASS |
| A62 | replay-the-opening 2 | The arrows wait for the last move | training/opening-replay.core.ts:42 | `if (isBoardMoving) return { fen, leadingSquares: [], arrows: NO_TARGETS };` | PASS |
| A63 | replay-the-opening 3 to 6 | One move per tap, answered from any step, no trace in the session | training/opening-replay.core.ts:29 | `const isStepOfThisQuestion = phase === 'asking' && step?.askNumber === askNumber;` | PASS |
| A64 | replay-the-opening 8 | The accessible names of the games page | components/molecules/ReplayArrows.tsx:19, 25 | `label={t('games.page.previous')}`, `label={t('games.page.next')}` | PASS |
| A65 | show-the-moves-to-imagine 1, 2, 8 | Label, moves, then the question, each on its line | components/atoms/TrainingHiddenMoves.tsx | `<span className="text-base …">{label}</span>` then `<span className="text-2xl …">{moves}</span>` | PASS |
| A66 | show-the-moves-to-imagine 3, 4, 5 | The moves are played after the answer, the checking move too | training/training-machine.utils.ts:157; training/vision/blindfold-questions.core.ts:122 | `playedAfterAnswerUci: [...movesUci, answerUci]` | PASS |
| A67 | show-the-moves-to-imagine 7 | Reduced motion goes straight to the end | training/training-snapshot.core.ts:101 | `isMotionReduced ? { fen: laterFens.at(-1) ?? fen, laterFens: [] }` | PASS |
| A68 | show-the-moves-to-imagine 9 | No question writes its answer in its moves | training/vision/blindfold-cards.core.ts:75 | `if (question === null \|\| isAnswerWritten(question.step, hidden)) return null;` | PASS |
| A69 | show-the-moves-to-imagine 10, 11 | 28 queen and 5 capture cards leave and keep their rating, the rest does not change | ratings/retired-cards.core.ts:46 | `RETIRED_CARD_RATINGS: ReadonlyMap<CardId, number>`. A probe ran the generator of the base beside this one on the shipped book: 130 cards before, 102 now, 97 kept, 0 of them with another answer, choice or rating. | PASS |
| A70 | take-back-a-move 1, 5 | An undo button, disabled with nothing to take back | components/organisms/DeckGame.tsx:122-125 | `icon="undo"`, `isDisabled={!snapshot.isTakeBackPossible}` | PASS |
| A71 | take-back-a-move 2, 6 | The moves left rebuild the whole game | opponent/deck-game-machine.utils.ts:269-274 | `const keptMoves = moves.slice(0, lastReaderMoveIndex);` … `const nextRun: DeckGameRun = { deck, chess, moves: keptMoves };` | PASS |
| A72 | take-back-a-move 3 | The coming answer never lands | opponent/deck-game-machine.utils.ts:180 | `if (currentRun !== run) return;` | PASS |
| A73 | take-back-a-move 7 | A waiting move is dropped | components/atoms/board-interaction.utils.ts:120, 126 | `const isTakenBack = readPly(fen) < readPly(state.fen);` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 226 changed .ts and .tsx files of apps and scripts>` | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nE '\bas …'` on the changed files | one `as unknown` in a test, and `any` only inside a comment | PASS |
| B03 | Standards checklist, every `reviewer` bullet of `docs/standards/` | changed source files read in full | nothing found but B04. The bullets on the API and the database have no file to read here | PASS |
| B04 | Standards checklist, 01-naming: each entry of `VOCABULARY.md` is true of the code | read in full | `A move of the reader that lets go most of what an error of the opponent just gave him` under *Miss*, and `A move of the reader that costs him 15 points` under *Blunder*, in `apps/borsouvertures/VOCABULARY.md`. `gradeGame` gives both grades to the moves of the opponent too, and its own test asserts it (*'gives the opponent no replay'*, `grade: 'blunder'`). Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | The one lint exception carries a checkable reason | `grep eslint-disable` on the changed files | `components/atoms/Modal.tsx:21`: `-- scrolls the one list of the sheet, such as the moves of Explore, or a text opened on purpose` | PASS |
| B06 | Shell and workflow | `bash -n scripts/iphone.sh`, `actionlint .github/workflows/iphone.yml` | both exit clean | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed d41fa16c948cbb875ef1d0e4f34a0146de742de1 --coverage --reporter=verbose` | 0, 134 files, 1563 tests, 100% of statements, branches, functions and lines. The feature's own files ran, `review/line-pass-machine.utils.test.ts` and `games/move-grade.core.test.ts` among them | PASS |
| C02 | @borso-app/borsouvertures e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | root scripts | `pnpm exec vitest run scripts/browser/iphone-steps.core.test.ts --reporter=verbose` | 0, 17 tests | PASS |
| C04 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D001 | learn-a-line 1: each line shows whether it is learned | `it('shows both lines learned, since they share their moves, and goes round the deck')` at routes/OpeningTrainerPage.lines.test.tsx:106; `expect(lines.getAllByText('learned')).toHaveLength(2)` (:110) | PASS |
| D002 | learn-a-line 1: how many are, out of how many | `it('teaches the first line with no new card left today, …')` at routes/OpeningTrainerPage.lines.test.tsx:72; `expect(screen.getByText('0 / 2 learned')).toBeTruthy()` (:74) | PASS |
| D003 | learn-a-line 2: *Apprendre* starts the first line not learned | `it('learns the first line not learned')` at review/line-progress.core.test.ts:196; `toEqual({ kind: 'learn', lines: [next] })` (:204) | PASS |
| D004 | learn-a-line 2: a tap on any line starts it | `it('offers a line to learn when nothing is left today')` at routes/OpeningTrainerPage.lines.test.tsx:53; `pressButton('Main line')` then `getByText('Guided · 1/2')` (:67) | PASS |
| D005 | learn-a-line 2: never tied to the daily number | same test as the second row, with no new card left; `getByText('Guided · 1/2')` at routes/OpeningTrainerPage.lines.test.tsx:77 | PASS |
| D006 | learn-a-line 3: due lines, once all are learned | `it('reviews the due lines once all are learned')` at review/line-progress.core.test.ts:207; `lines: [{ deckId: 'deck', lineName: 'due' }]` (:213) | PASS |
| D007 | learn-a-line 3: else the one played longest ago | `it('reviews the line played longest ago when none is due')` at review/line-progress.core.test.ts:219; `lineName: 'oldest'` (:225) | PASS |
| D008 | learn-a-line 4: the traps start from this page | `it('starts the traps of the deck from their tab, whatever the daily limit')` at routes/OpeningTrainerPage.lines.test.tsx:127; heading `Albin Countergambit · 1/1` (:134) | PASS |
| D009 | learn-a-line 4: *Revoir la ligne* opens the stepper | routes/OpeningTrainerPage.test.tsx:121; clicks *Replay the line*, then `expect(line.getByText('0 of 8')).toBeTruthy()` (:124) | PASS |
| D010 | learn-a-line 4: *Retirer* on an added line | routes/OpeningTrainerPage.explorer.test.tsx:155 clicks *Remove*; `expect(storedKinds.toSorted()).toEqual(['line-added', 'line-removed'])` (:161) | PASS |
| D011 | learn-a-line 4: *Noms d'ouvertures* has one button and no tab | `it('gives the names deck one button and no tab')` at routes/OpeningTrainerPage.lines.test.tsx:139; `expect(screen.queryByRole('tablist')).toBeNull()` (:142) | PASS |
| D012 | learn-a-line 5: the opponent plays alone, then the arrow, the move and its idea | routes/OpeningTrainerPage.lines.test.tsx:72; `expect(countArrows()).toBe(1)` (:81), `getByText('English idea 1.')`; `toEqual([450])` at review/line-pass-machine.utils.test.ts:48 | PASS |
| D013 | learn-a-line 5: his move leads on with no other tap | `it('goes on with the opponent as soon as he plays the move shown')` at review/line-pass-machine.utils.test.ts:57; `phase: 'opponent-moving'` (:60) | PASS |
| D014 | learn-a-line 6: another move goes back | `it('refuses another move, keeps the question and stores nothing')` at review/line-pass-machine.utils.test.ts:67; `expect(machine.playMove('g8f6')).toBe('refused')` (:73) | PASS |
| D015 | learn-a-line 6: nothing written, no point | same test; `expect(driver.storedEvents).toEqual([])` (:77) | PASS |
| D016 | learn-a-line 7: leads by itself to memory, on the starting position | `it('leads by itself to the pass from memory, at the starting position')` at review/line-pass-machine.utils.test.ts:81; `fen: STARTING_FEN` (:91) | PASS |
| D017 | learn-a-line 7: the screen says which pass | routes/OpeningTrainerPage.lines.test.tsx:72; `findByText('From memory · 1/2')` | PASS |
| D018 | learn-a-line 8: the whole line with no arrow | `it('starts a learned line at once, and stores one answer per move')` at review/line-pass-machine.utils.test.ts:101, and `it('gives no move and no arrow before an answer')` at review/line-pass-view.core.test.ts:75; `toEqual([null])` (:78) | PASS |
| D019 | learn-a-line 9: marked, then shown, then played by him | `it('shows a wrong move for one second, then the book move, which he plays to go on')` at review/line-pass-machine.utils.test.ts:140; `phase: 'correcting'` (:152), `playMove('d7d5')).toBe('played')` (:161) | PASS |
| D020 | learn-a-line 9: *Montrer* is a miss | `it('misses a move on Show, and shows it at once')` at review/line-pass-machine.utils.test.ts:169; `expect(listOutcomes(pass)).toEqual(['missed'])` (:176) | PASS |
| D021 | learn-a-line 9: asked again at the end | `it('asks a missed move again at the end, from the move before it, …')` at review/line-pass-machine.utils.test.ts:179; `fen: AFTER_D4_D5` (:185) | PASS |
| D022 | learn-a-line 10: learned once each move was answered | `it('says a line is learned once each of its moves was answered, right or wrong')` at review/line-progress.core.test.ts:58; `events.slice(1))[0]?.isLearned).toBe(false)` (:88) | PASS |
| D023 | learn-a-line 10: a line left halfway keeps its answers and is not learned | `it('leaves a line during the opponent move, and plays nothing after')` at review/line-pass-machine.utils.test.ts:398; `expect(pass.driver.storedEvents).toHaveLength(1)` (:406), with the `isLearned` false row above | PASS |
| D024 | learn-a-line 11: how many he knew | `it('counts the moves he knew at the end')` at review/line-pass-view.core.test.ts:129; `expect(countKnownMoves(readCurrent(pass))).toBe(3)` (:134) | PASS |
| D025 | learn-a-line 11: the next line, then round the deck | `it('offers each line once when a whole deck was played today')` at review/line-progress.core.test.ts:236; `toEqual(['a', 'b', 'c', 'a', 'b', 'c'])` (:244) | PASS |
| D026 | learn-a-line 11: leaving is one tap | routes/OpeningTrainerPage.lines.test.tsx:53; `pressButton('Leave the session')` then `getByText('You play Black')` (:69) | PASS |
| D027 | learn-a-line 12: a learned line with a due move, and none half learned | `it('asks a learned line whole once one of its moves is due, and no line half learned')` at review/daily-plan.core.test.ts:108; `expect(plan.lines).toEqual([…'Main line'…])` (:114) | PASS |
| D028 | learn-a-line 12: one pass covers every due move | `it('covers the due moves with the fewest lines, in the order of the deck')` at review/line-progress.core.test.ts:156; `toEqual([ … 'two' … 'three' …])` (:163) | PASS |
| D029 | learn-a-line 12: not asked again the same day | `it('does not ask again today a line whose due moves were played this morning')` at review/daily-plan.core.test.ts:121; `expect(plan.lines).toEqual([])` (:127) | PASS |
| D030 | learn-a-line 13: an added line comes back, guided when not learned | `it('plays the due line whole, then the line added yesterday, then the trap, …')` at routes/OpeningTrainerPage.daily-lines.test.tsx:70; heading *Vienna Game* then `getByText('Guided · 1/2')` | PASS |
| D031 | learn-a-line 14: due first, then new up to the limit | `it('asks due cards by due instant then by id, then the new ones up to the limit')` at review/daily-plan.core.test.ts:196 | PASS |
| D032 | learn-a-line 14: the number no longer counts moves | `it('spends the limit on cards only, never on the moves of a line')` at review/daily-plan.core.test.ts:214; `newCardIds).toEqual(['trap:a'])` (:218) | PASS |
| D033 | learn-a-line 14: traps after one learned line | `it('takes the traps of a deck once one of its lines is learned, and names at once')` at review/daily-plan.core.test.ts:168; `toEqual(['name:a'])` then `toEqual(['trap:a', 'name:a'])` (:173-174) | PASS |
| D034 | learn-a-line 15: Today counts lines and cards | routes/OpeningTrainerPage.daily-lines.test.tsx:70; `expect(readCount('lines')).toBe('2')` (:72) | PASS |
| D035 | learn-a-line 15: the list of decks | components/molecules/DeckRow.test.tsx:77, `'say in %s that %i lines of %i are learned'` | PASS |
| D036 | learn-a-line 15: what comes back tomorrow | routes/OpeningTrainerPage.daily-lines.test.tsx:70; `getByText('1 line and 0 cards due tomorrow')`; `toEqual({ lineCount: 1, cardCount: 1 })` at review/daily-plan.core.test.ts:144 | PASS |
| D037 | learn-a-line 15: nothing left, a line to learn | routes/OpeningTrainerPage.lines.test.tsx:53; `getByText('Nothing left for today.')` (:63), `name: 'Learn'` (:65) | PASS |
| D038 | learn-a-line 16: first answer of the day, and every miss | `it('stores no second right answer for a move answered today, but every miss')` at review/line-pass-machine.utils.test.ts:267; `[line.moves[3]?.cardId, 'missed']` (:273) | PASS |
| D039 | learn-a-line 16: shared first moves count once | `it('stores a move shared by two lines once')` at review/line-pass-machine.utils.test.ts:280; `expect(pass.driver.storedEvents).toHaveLength(6)` (:288) | PASS |
| D040 | learn-a-line 17: older answers count, ids keep their shape | review/line-progress.core.test.ts:58 on plain review events; the whole event is asserted at review/line-pass-machine.utils.test.ts:115 | PASS |
| D041 | learn-a-line 18: a board screen at each size | routed to /visual-validation | routed to /visual-validation |
| D042 | learn-a-line 19: no evaluation bar in a pass | `it('draws the evaluation bar in Explore, and never in a pass')` at routes/OpeningTrainerPage.evaluation-bar.test.tsx:27; `queryByRole('img', EVALUATION_BAR)).toBeNull()` (:37) | PASS |
| D043 | learn-a-line edge: lines that share their first moves | routes/OpeningTrainerPage.lines.test.tsx:106; `getByText('2 / 2 learned')` (:108). The guided pass over shared moves holds by construction: `beginPass` reads the whole line and no answered move (review/line-pass-machine.utils.ts:299) | PASS |
| D044 | learn-a-line edge: leaving during the opponent's move | review/line-pass-machine.utils.test.ts:398; `expect(pass.machine.getSnapshot()).toBe(left)` (:405) | PASS |
| D045 | learn-a-line edge: the store cannot open | `it('says progress will not be kept, reports the failed operation, and still teaches a line')` at routes/OpeningTrainerPage.unavailable-store.test.tsx:59; `'This browser cannot keep your progress.'` (:61) | PASS |
| D046 | learn-a-line edge: an emptied deck or a removed line | `it('drops a line that is gone, or whose deck is gone')` at review/prepared-line.core.test.ts:32; `expect(prepareLines([deck], refs, [])).toEqual([])` (:38) | PASS |
| D047 | learn-a-line production: the `line_learned` event | `it('records the line once its pass from memory ends, before its missed moves return')` at review/line-pass-machine.utils.test.ts:303; `expect(pass.driver.productEvents.at(-1)).toEqual(learned)` (:310) | PASS |
| D048 | analyse-my-moves 1: slides straight, nothing else moves | `it('slides a piece straight to its square, and starts nothing else on it')` at components/atoms/BoardView.gestures.test.tsx:472; `expect(drawings.map(…animation).join('')).toBe('')` (:486) | PASS |
| D049 | analyse-my-moves 1: a dropped piece stays still | `it('leaves a dropped piece still once it has landed')` at components/atoms/BoardView.gestures.test.tsx:462; `expect(animations.listKeyframes()).toEqual([])` (:469) | PASS |
| D050 | analyse-my-moves 2: no board shakes | `it('does not shake the board')` at components/organisms/TrainingAskedCard.test.tsx:397; `expect(board?.closest('.animate-shake')).toBeNull()` (:402) | PASS |
| D051 | analyse-my-moves 3: after a wrong answer, never before | `it('is offered after a wrong answer, never before it nor on the next question')` at components/organisms/TrainingAskedCard.test.tsx:161; (:163, :165) | PASS |
| D052 | analyse-my-moves 3: after a right answer or *Montrer* | `it('is offered after a right answer, and after the answer is shown')` at components/organisms/TrainingAskedCard.test.tsx:170; (:174, :186) | PASS |
| D053 | analyse-my-moves 3: not on a card that asked for no move | `it('is not offered on a card that asked for no move')` at components/organisms/TrainingAskedCard.test.tsx:189; `toBeNull()` (:193) | PASS |
| D054 | analyse-my-moves 4: a board screen at each size | routed to /visual-validation | routed to /visual-validation |
| D055 | analyse-my-moves 5: the same verdict, nothing changed, no second celebration | `it('brings back the same verdict, changes nothing of the session and goes on')` at components/organisms/TrainingAskedCard.test.tsx:196; `toBe(verdict)` (:209), `expect(machine.getSnapshot()).toBe(answered)` (:210) | PASS |
| D056 | analyse-my-moves 6: *Mes coups* holds the wrong move and the replies | `it('ends on the wrong move as soon as it is played, and the correction is not one of them')` at training/training-machine.utils.test.ts:527; `toEqual(['e2e8', 'a8e8', 'g2g3'])` (:532) | PASS |
| D057 | analyse-my-moves 6: *Solution* holds the whole solution | components/organisms/TrainingAskedCard.test.tsx:236; `expect(listMoves()).toEqual(['Re8+', 'Rxe8', 'Rxe8#'])` (:245) | PASS |
| D058 | analyse-my-moves 7: one line, no tabs | `it('has one line when he played nothing or exactly the solution')` at training/card-analysis.core.test.ts:103; `toEqual(['solution'])` (:104-105) | PASS |
| D059 | analyse-my-moves 8: opens after his last move, or on the question | `it('opens after his last move, a reply not counted, or on the question')` at training/card-analysis.core.test.ts:109; `openingPosition).toBe(1)` (:111) | PASS |
| D060 | analyse-my-moves 9: his notation, the current move, a tap goes to it | components/organisms/TrainingAskedCard.test.tsx:274, `getByRole('button', { name: 'Te8+' })`; components/organisms/TrainingAskedCard.test.tsx:259, `expect(readCurrentMove()).toBe('Rxe8')` | PASS |
| D061 | analyse-my-moves 9: 44 px | routed to /visual-validation | routed to /visual-validation |
| D062 | analyse-my-moves 10: two buttons, blocked at each end, squares highlighted | `it('steps by the buttons and by a tap on a move, and stops at each end')` at components/organisms/TrainingAskedCard.test.tsx:259; `isDisabled('Next move')).toBe(true)`; first position at components/organisms/TrainingAskedCard.test.tsx:249, `readColour('b8')` (:255) | PASS |
| D063 | analyse-my-moves 11: either side; the next move steps; another replaces the rest | `it('replaces what followed with any other move, of either side')` at training/card-analysis.core.test.ts:126; `movesUci: ['g2g3', 'a8b8']` (:132); components/organisms/TrainingAskedCard.test.tsx:284 for the next move | PASS |
| D064 | analyse-my-moves 12: the line put back, disabled while unchanged; a tab does the same | components/organisms/TrainingAskedCard.test.tsx:284, `isDisabled('Put the line back')).toBe(true)`; components/organisms/TrainingAskedCard.test.tsx:303, `expect(listMoves()).toEqual(['g3'])` | PASS |
| D065 | analyse-my-moves 13: a long line shows the moves around; a solution is whole | training/card-analysis.core.test.ts:174, `toEqual([2, 3, 4, 5, 6, 7, 8, 9])` (:177); training/card-analysis.core.test.ts:181, `toBeLessThanOrEqual(LONGEST_SHOWN_LINE)` (:192) | PASS |
| D066 | analyse-my-moves 14: obeys the setting | `it('obeys its setting')` at components/organisms/TrainingAskedCard.test.tsx:327; `querySelector('[data-evaluation-bar]')).toBeNull()` | PASS |
| D067 | analyse-my-moves 14: fails invisible, in its place | `it('keeps the place of a bar Stockfish could not fill, and hides it')` at components/atoms/BoardView.test.tsx:280; `toContain('invisible')` (:284). The screen uses the same `selectShownEvaluationBar`. | PASS |
| D068 | analyse-my-moves 15: none on the question nor the verdict | components/organisms/TrainingAskedCard.test.tsx:316; `queryByRole('img', EVALUATION_BAR)).toBeNull()` twice | PASS |
| D069 | analyse-my-moves 16: 12 px, text along the bar | `it('keeps 12 px for the bar, and writes the longest reading along it on one line')` at components/atoms/BoardView.test.tsx:262; `'has-[[data-evaluation-bar]]:[--evaluation-bar-size:0.75rem]'` (:265). The look is for /visual-validation. | PASS |
| D070 | analyse-my-moves data shape: a new card empties the moves | training/training-machine.utils.test.ts:515; `expect(readMoves(machine)).toEqual([])` (:524) | PASS |
| D071 | choose-my-daily-goal 1: the choices and the setting | `it('go from 100 to 500 points by steps of 50')` at ratings/daily-goal.core.test.ts:73 (:74); components/organisms/TopBar.test.tsx:109 finds *Daily goal* under *General* | PASS |
| D072 | choose-my-daily-goal 2: every place follows | `it('makes today unfinished, keeps yesterday lit, and celebrates once past the new goal')` at routes/OpeningTrainerPage.daily-goal.test.tsx:109; `percent: '70', isProud: false` (:114); coach/coach-day.core.test.ts:89; coach/celebration.core.test.ts:79 | PASS |
| D073 | choose-my-daily-goal 3: past days keep their goal | `it('neither lights nor puts out a past day when the goal changes')` at review/streak.core.test.ts:79; `toBe(3)` (:87) | PASS |
| D074 | choose-my-daily-goal 4: the last pick of a day; the flame stands on yesterday | ratings/daily-goal.core.test.ts:57 (:60); review/streak.core.test.ts:95, `toBe(1)` (:103) | PASS |
| D075 | choose-my-daily-goal 5: the goal screen comes once | routes/OpeningTrainerPage.daily-goal.test.tsx:109; `expect(goalScreens).toHaveLength(1)` (:120) | PASS |
| D076 | choose-my-daily-goal 6: never says the day is over | `'never says the day is over %s, when the missions are done and not the goal'` at coach/coach-advice.core.test.ts:155; `.kind).not.toBe('goal-reached')` (:158) | PASS |
| D077 | choose-my-daily-goal 6: he can still start a training | **structural:** the tab *Train* reads no goal and no mission (`navigation/app-screen.core.ts`); its nine skills are asserted at routes/OpeningTrainerPage.training.test.tsx:113 | PASS |
| D078 | choose-my-daily-goal 7: stays on the device, unknown reads as 100 | state/persistedState.utils.test.ts:184, case `'a goal this version does not offer'`, `points: 175` read as `points: 100` (:231) | PASS |
| D079 | choose-my-daily-goal 8: the settings tab never scrolls | routed to /visual-validation | routed to /visual-validation |
| D080 | grade-my-moves 1: one grade per move of both sides | `it('gives each move of both sides one grade, and a replay to the blunder of the reader')` in games/move-grade.core.test.ts, `describe('gradeGame')`; seven grades asserted in order | PASS |
| D081 | grade-my-moves 1, 2: the book comes before a miss or a blunder | (none found) games/game-grades.core.test.ts: *'shows the book first, then the grade, …'* sets `bookPlies` 2 and the miss at ply 5, so the two never meet. Same defect as the row of behaviours 1 and 2 in category A. | FAIL (blocking) |
| D082 | grade-my-moves 3: the thresholds | `describe('the grade of a loss')` in games/move-grade.core.test.ts, cases 2, 2.1, 5, 5.1, 10, 10.1, 14.9, 15 | PASS |
| D083 | grade-my-moves 4: miss against blunder | `it('leaves him no more than 5 points under what he had before the error')` in games/move-grade.core.test.ts; `gradeAnswer(45)).toBe('miss')`, `gradeAnswer(44.9)).toBe('blunder')`; the 10 points at 25 and 25.1 | PASS |
| D084 | grade-my-moves 5: brilliant | `describe('a brilliant move')` in games/move-grade.core.test.ts; `gradeSacrificeAt(49.9)).toBe('best')`; exchange of equal value at games/piece-sacrifice.core.test.ts:25 (:32) | PASS |
| D085 | grade-my-moves 6: great for the reader, and a forced move | `describe('a great move')` in games/move-grade.core.test.ts; `gradeGap(50)).toBe('great')`, `gradeGap(50.1)).toBe('best')`, forced `best` | PASS |
| D086 | grade-my-moves 6: great for a move of the opponent that was compared | (none found) The comparison of an opponent's move is asserted only as `{ ply: 1, movesUci: ['c7c5', 'e7e5'] }`. No test has the two moves equal. Same defect as the row of behaviour 6 in category A. | FAIL (blocking) |
| D087 | grade-my-moves 7: a lost position | `it('is never a blunder from under 20 points')` in games/move-grade.core.test.ts; `gradeLoss(15, 19.9)).toBe('mistake')`, and with an error of the opponent before | PASS |
| D088 | grade-my-moves 8: badge, name, one sign per grade | components/organisms/GamePage.test.tsx:185, `getByText('Miss · 6/7')`, `getByRole('img', { name: 'Miss' })`; components/atoms/grade-look.core.test.ts:25, `new Set(signs).size).toBe(GRADES.length)` | PASS |
| D089 | grade-my-moves 9: the counts, the tap, no room for none | `it('goes to the next move of that grade, then back to the first')` in games/game-grades.core.test.ts, `toEqual([1, 5, 5, 1, 1])`; components/organisms/GamePage.test.tsx:189 | PASS |
| D090 | grade-my-moves 10: the jump buttons stop at misses | `it('stops at a miss with the jump buttons, and opens its replay')` at components/organisms/GamePage.test.tsx:197, *Next blunder or miss* | PASS |
| D091 | grade-my-moves 11: replayed, its words, never blunder | `it('words a miss with the error of the opponent, never as a blunder, under the same id')` at games/blunder-cards.core.test.ts:56; `not.toMatch(/blunder\|gaffe/iu)` (:95) | PASS |
| D092 | grade-my-moves 11: the better move hidden until he answers | games/game-page.core.test.ts:71, `better: null` (:73). `listBlunderViews` reads no kind. | PASS |
| D093 | grade-my-moves 12: 10 points | `it('pays a miss the 10 points of a blunder')` at games/blunder-cards.core.test.ts:78; `toEqual([10, 10])` (:89) | PASS |
| D094 | grade-my-moves 13: counted apart in the list | `it('counts the blunders and the misses of a game apart, …')` at components/molecules/GameList.test.tsx:45; `['1 blunder to replay', '2 misses to replay']` (:71) | PASS |
| D095 | grade-my-moves 13: replayed when both are | `it('is replayed only once the misses are too')` at games/game-list.core.test.ts:75; `.kind).toBe('replayed')` (:86) | PASS |
| D096 | grade-my-moves 13: the name of the mission | **structural:** i18n/fr.json:579 `"Rejoue tes parties"`, en.json:579 `"Replay your games"` | PASS |
| D097 | grade-my-moves 14: *Occasion manquée* | components/atoms/grade-look.core.test.ts:36; the advice at coach/clock.core.test.ts:149 | PASS |
| D098 | grade-my-moves 15: older games keep blunders, no grades | `it('reads an analysis kept before the misses as blunders without grades')` at games/stored-analysis.core.test.ts:35 (:39-40) | PASS |
| D099 | grade-my-moves 15: offered in one tap, and after the others | components/organisms/GamePage.test.tsx:173, `toHaveBeenCalledExactlyOnceWith(GAME_ID)` (:182); games/analysis-order.core.test.ts:32, `toEqual([never, ungraded])` (:36) | PASS |
| D100 | grade-my-moves 16: an answered card stays, and keeps its id | games/answered-blunders.core.test.ts, `toEqual([3, 5, 9])`; through the analyser at games/game-analyser.utils.test.ts:227 | PASS |
| D101 | grade-my-moves 17: at most 1.5 times as long | **structural:** a duration cannot be asserted without flakiness. One search at most is added per move, `games/game-analyser.utils.ts:171-173`; measured in category A | PASS |
| D102 | grade-my-moves 18: the layout | routed to /visual-validation | routed to /visual-validation |
| D103 | leave-the-book 1: lists and decks | `it('counts a line of his own deck as the book')` at games/game-book.core.test.ts:65; `toBeNull()` (:69) | PASS |
| D104 | leave-the-book 1: another order of moves | `it('knows a position reached in another order of moves')` at games/game-book.core.test.ts:85 (:87) | PASS |
| D105 | leave-the-book 2: the move and who played it | four real games at games/game-book.core.test.ts:56 (:62); `'You left the book: 5... Nc6'` at components/organisms/GamePage.test.tsx:214 | PASS |
| D106 | leave-the-book 3: the button, the arrows, the names | components/organisms/GamePage.test.tsx:214; `expect(listArrowMoves()).toEqual(['f7-f5'])` (:219), `'In the book: 5... f5'` | PASS |
| D107 | leave-the-book 4: his deck first, then the most held | games/game-book.core.test.ts:94; `['c7c6', 'e7e5', 'e7e6']` against `['d7d6', 'e7e5', 'e7e6']` (:99-100) | PASS |
| D108 | leave-the-book 5: the book ends | `it('says where the book ends, and names no move')` at components/organisms/GamePage.test.tsx:222; `queryByText(/In the book/)).toBeNull()` (:226) | PASS |
| D109 | leave-the-book 6: nothing for a game inside the book | games/game-book.core.test.ts:113; `toBeNull()` (:114-115) | PASS |
| D110 | leave-the-book 6: nothing from another start | games/chesscom.core.test.ts:137, `[FEN …]` read as `null` (:143). No such game reaches the page. | PASS |
| D111 | leave-the-book 7: a waiting blunder shows no book move | `it('shows no book move while the same move waits as a blunder')` at games/game-page.core.test.ts:140 (:143-144) | PASS |
| D112 | leave-the-book 8: the arrow of the blunder, the book in the text | games/game-page.core.test.ts:153; `toEqual(['g7g6'])` (:156), `'3... Qe7'` (:157) | PASS |
| D113 | leave-the-book 9: the longer list cannot load | games/game-openings.setup.test.ts:12; `openingByPositionKey.size).toBe(2313)` (:15). The book reads the same request. | PASS |
| D114 | leave-the-book 9: does not wait for Stockfish | components/organisms/GamePage.test.tsx:214 shows it with no analysis kept | PASS |
| D115 | leave-the-book 10: the layout | routed to /visual-validation | routed to /visual-validation |
| D116 | read-my-opening-results 1, 4: rows in one form, all, last 20, then the most played | components/organisms/ProgressOpenings.test.tsx:91; `'All games26 games42% wins', 'Last 20 games20 games55% wins'` (:94) | PASS |
| D117 | read-my-opening-results 2: a draw is not a win, a whole number | ratings/opening-performance.core.test.ts:28, `toBe(25)`; :32, `toBe(67)` | PASS |
| D118 | read-my-opening-results 3: three looks, one text | components/organisms/ProgressOpenings.test.tsx:101; `--image-drawn`, `border-missed` (:110-113) | PASS |
| D119 | read-my-opening-results 5: a trained opening never played is absent | components/organisms/ProgressOpenings.test.tsx:136 (:143); the exact row text at :94 leaves no room for a gap or a rating | PASS |
| D120 | read-my-opening-results 6: time control, search, show all | components/organisms/ProgressOpenings.test.tsx:123 (:126) and components/organisms/ProgressOpenings.test.tsx:76 (:78-88) | PASS |
| D121 | read-my-opening-results 7: the invitation without a game | components/organisms/ProgressOpenings.test.tsx:146 (:151) | PASS |
| D122 | read-my-opening-results 8: the link | components/organisms/GamesScreen.test.tsx:232; `'{"kind":"progress"}'` (:235) | PASS |
| D123 | read-my-opening-results 9: the comparison of the coach | `it('names the opening that does worse in the games than in training')` at coach/coach-day.core.test.ts:144 | PASS |
| D124 | read-my-opening-results 10: fits at 375 px | routed to /visual-validation | routed to /visual-validation |
| D125 | replay-blunders-blind 1: no better move, arrow nor text | components/organisms/GamePage.test.tsx:121; `getByText('You played 3... Nf6')`, `listArrowMoves()).toEqual([])` (:139) | PASS |
| D126 | replay-blunders-blind 1: the jump buttons still work | games/game-page.core.test.ts:165 (:173-174) | PASS |
| D127 | replay-blunders-blind 2: shown once answered, right or wrong | `'counts a %s answer as answered'` at games/game-page.core.test.ts:76; `'g7g6'` (:79); *Montrer* stores `missed` | PASS |
| D128 | replay-blunders-blind 3: a hurried blunder | games/game-page.core.test.ts:94; `better: { uci: 'g7g6' }` (:96) | PASS |
| D129 | replay-blunders-blind 4: no other screen names it | **structural:** `bestUci` is read for display only at games/game-page.core.ts:92, behind the test of :91, and in the card of the blunder itself (games/blunder-cards.core.ts:75, 85) | PASS |
| D130 | replay-blunders-blind 5: 10 points, 20 at most, nothing for the game | ratings/points.core.test.ts:42; `['blunder:a', 2400, 20]`, `['game:a', null, 0]` (:53) | PASS |
| D131 | replay-blunders-blind 6: each answer by the rule of its own day | `it('pays an answer by the rule of its own day, whenever it is synced')` at ratings/points.core.test.ts:87; `total: 60` (:97) | PASS |
| D132 | replay-blunders-blind 7: the badge stays | games/game-list.core.test.ts:89, `'says every blunder was replayed'` | PASS |
| D133 | replay-blunders-blind 7: the mission keeps its number | **structural:** the diff changes no target in `coach/mission.core.ts` | PASS |
| D134 | replay-the-opening 1: on this question only | `it('shows the arrows on no other question')` at components/organisms/TrainingAskedCard.test.tsx:390; training/opening-replay.core.test.ts:26 (:28) | PASS |
| D135 | replay-the-opening 2: opens on its position, arrows after landing | training/opening-replay.core.test.ts:35 (:36) | PASS |
| D136 | replay-the-opening 3: one move per tap, disabled at each end | `it('goes back and forward one move per tap, and stops at each end')` at components/organisms/TrainingAskedCard.test.tsx:349; `isDisabled('Previous move')).toBe(true)` | PASS |
| D137 | replay-the-opening 4: the two squares | training/opening-replay.core.test.ts:48; `leadingSquares: ['e2', 'e4']` (:49) | PASS |
| D138 | replay-the-opening 5: answers from any step | `'shows the card again when he taps %s from a step'` at components/organisms/TrainingAskedCard.test.tsx:365; `readPawns()).toEqual(['e4', 'c5'])`, arrows `toBeNull()` | PASS |
| D139 | replay-the-opening 6: changes nothing | components/organisms/TrainingAskedCard.test.tsx:349; `expect(machine.getSnapshot()).toBe(asked)` | PASS |
| D140 | replay-the-opening 6: asked again on its position | components/organisms/TrainingAskedCard.test.tsx:374; training/opening-replay.core.test.ts:69 (:70) | PASS |
| D141 | replay-the-opening 7: the layout and 44 px | routed to /visual-validation | routed to /visual-validation |
| D142 | replay-the-opening 8: the names of the arrows | components/organisms/TrainingAskedCard.test.tsx:349 presses *Previous move* and *Next move*; the keys are those of the games page in both languages | PASS |
| D143 | show-the-moves-to-imagine 1, 8: label, moves, question, in that order | `it('reads the label, the moves on a line of their own, then the question')` at components/organisms/TrainingAskedCard.test.tsx:413; `compareDocumentPosition(moves)).toBe(isBefore)` | PASS |
| D144 | show-the-moves-to-imagine 1: larger than the question | routed to /visual-validation | routed to /visual-validation |
| D145 | show-the-moves-to-imagine 1: *De tête* | components/organisms/TrainingAskedCard.test.tsx:432; `getByText('De tête')` | PASS |
| D146 | show-the-moves-to-imagine 2: the question without the moves | training/training-view.core.test.ts:352; `hiddenMoves: '2. Re8 Rxe8 3. Rxe8', text: 'Where does the knight go?'` (:354) | PASS |
| D147 | show-the-moves-to-imagine 3: the board hints at nothing | components/organisms/TrainingAskedCard.test.tsx:423; `expect(readBoard()).toBe(board)`; training/training-machine.utils.test.ts:595, `fen: ROOKS_ASKED` (:600) | PASS |
| D148 | show-the-moves-to-imagine 4: played one by one, kept beside the explanation | components/organisms/TrainingAskedCard.test.tsx:443; `readRooks()).toEqual(['e8'])`; training/training-machine.utils.test.ts:595, `toEqual([true, true, true])` (:609) | PASS |
| D149 | show-the-moves-to-imagine 5: the checking move too | training/vision/blindfold-cards.core.test.ts:145; `expect(isWrong).toEqual([])` (:156) | PASS |
| D150 | show-the-moves-to-imagine 6: *Next* at once, nothing on the next card | `'goes on after %i moves, and plays nothing on the next card'` at training/training-machine.utils.test.ts:615; `toBe(nextCard)` (:628) | PASS |
| D151 | show-the-moves-to-imagine 7: reduced motion | training/training-machine.utils.test.ts:631; `fen: AFTER_MATE` (:635) | PASS |
| D152 | show-the-moves-to-imagine 9: no answer written, over every card | `it('never writes the whole answer of a question in the moves it gives')` at training/vision/vision-source.setup.test.ts:38; `toHaveLength(102)`, `toEqual([])` (:49-50) | PASS |
| D153 | show-the-moves-to-imagine 9: replaced by the next lines | training/vision/blindfold-cards.core.test.ts:138; `toEqual(FILLED_CAPTURES)` (:142) | PASS |
| D154 | show-the-moves-to-imagine 10: never asked again, points and flame still | ratings/retired-cards.core.test.ts:60, `toEqual([])` (:73); :49, `toBe(185)` (:52) | PASS |
| D155 | show-the-moves-to-imagine 11: the cards that stay | ratings/retired-cards.core.test.ts:80 holds the id of every card ever shipped, and training/vision/blindfold-cards.core.test.ts:107 the ratings by drill. The probe in category A found 0 change over 97 cards. | PASS |
| D156 | show-the-moves-to-imagine 12: the layout | routed to /visual-validation | routed to /visual-validation |
| D157 | take-back-a-move 1: the button beside *Nouvelle partie* | `it('takes his move back with the undo button, beside a new game')` at components/organisms/DeckGame.test.tsx:252 (:264) | PASS |
| D158 | take-back-a-move 2: his turn before his last move, down to the first | `it('returns to his turn before his last move, down to his first turn')` at opponent/deck-game-machine.utils.test.ts:634; `toEqual(secondTurn)` (:648), `toEqual(firstTurn)` (:651) | PASS |
| D159 | take-back-a-move 3: only his move while the opponent thinks | opponent/deck-game-machine.utils.test.ts:656; `toEqual(turn)` after the timer (:664) | PASS |
| D160 | take-back-a-move 4: after a mate | opponent/deck-game-machine.utils.test.ts:702; `phase: 'reader-to-move', ending: null` (:706) | PASS |
| D161 | take-back-a-move 4: after a draw | (none found) opponent/deck-game-machine.utils.test.ts:539 ends on a draw and takes nothing back. The code holds: a probe that adds `machine.takeBack()` to that game reads `reader-to-move` and no ending. | FAIL (non-blocking) |
| D162 | take-back-a-move 4: after a game Stockfish could not answer | opponent/deck-game-machine.utils.test.ts:718 (:724) | PASS |
| D163 | take-back-a-move 5: disabled, and Black keeps the first move | opponent/deck-game-machine.utils.test.ts:634; `isTakeBackPossible: false, lastMoveSquares: ['d2', 'd4']` (:640) | PASS |
| D164 | take-back-a-move 6: the game he would have had, back in the deck | opponent/deck-game-machine.utils.test.ts:667; `toEqual({ notation: '2. c4', source: 'book' })` (:678) | PASS |
| D165 | take-back-a-move 7: a waiting move is dropped | components/atoms/board-interaction.utils.test.ts:370; `.queuedMove).toBeNull()` (:380) | PASS |
| D166 | take-back-a-move 8: the layout and 44 px | routed to /visual-validation | routed to /visual-validation |
| D167 | sharp-top-and-steady-rotation 8: Coach fits sideways | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No database write, no server state | Check-then-write, per-process state | `git diff d41fa16c948cbb875ef1d0e4f34a0146de742de1...HEAD --stat -- *.service.ts *.repository.ts *.controller.ts` prints nothing. The module state the branch adds lives in one browser tab, such as `const holder: { book: GameBook } = { book: new Map() };` at games/game-analysis.setup.ts:16 and `requests` at games/game-openings.setup.ts:7, and holds no rule for the application | PASS |

## Blocking findings

- A32, D081 — a stored blunder or miss is shown before the book, so a move his book holds reads *Gaffe*, where behaviour 1 of grade-my-moves puts the book first.
- A36, D086 — a compared move of the opponent is graded on two moves only, so his only good move can read *best* instead of *great*, and the reverse.

## Non-blocking findings

- B04 — *Miss* and *Blunder* in `VOCABULARY.md` are defined for the reader only, while both sides are graded.
- D161 — no test takes a move back after a draw. The code holds.

## Notes

- Does behaviour 17 of grade-my-moves hold for each game or for the set? The set is at 1.11 to 1.18. Three games of the 60 stronger ones were at 1.51, 1.63 and 1.73. Each had no error of the reader, so the base ran no slow comparison on it, and each stayed under 0.6 s of search on this machine. The games were generated, not his. A phone was not measured.
- Is it wanted that the counts by grade leave the panel while the board stands on a blunder or a miss (`isGradeCountShown`, games/game-grades.core.ts)? After a tap on *Gaffe: 3*, a second tap needs one step away first, or the jump buttons, which also stop at misses.
- Is *Toutes les parties* meant to leave out the games under 10 moves, as the performance of an opening already does (ratings/opening-performance.core.test.ts:79)? Behaviour 4 of read-my-opening-results says all his games.
- `BLUNDERS_PAY_LESS_FROM_DAY` is 2026-12-27. The spec asks to set it again if the merge comes later.
- The plan of learn-a-line shows a wrong move for 700 ms, and the code for 1000 ms (`WRONG_MOVE_SHOWN_MILLISECONDS`). DESIGN.md says one second and the spec names no duration.
- The changes to `scripts/iphone.sh`, `scripts/browser/iphone-run.ts` and `.github/workflows/iphone.yml` have no behaviour in these specs. They serve the device run that sharp-top-and-steady-rotation waits for. No simulator run was made here.
- The French texts of the shipped ideas under `apps/borsouvertures/content/decks/` changed their piece letters. learn-a-line 18 covers it with *the notation follows the language*, and decks/shipped-move-letters.test.ts:96 holds it.

## Verdict: FAIL
