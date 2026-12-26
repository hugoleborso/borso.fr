# Technical validation — Learn a line, and the ten specs that ship with it

- Spec: [`../spec/spec.md`](../spec/spec.md), and `docs/features/borsouvertures/<slug>/spec/spec.md` for analyse-my-moves, choose-my-daily-goal, grade-my-moves, leave-the-book, read-my-opening-results, replay-blunders-blind, replay-the-opening, sharp-top-and-steady-rotation, show-the-moves-to-imagine and take-back-a-move
- Plan: [`../plan/plan.md`](../plan/plan.md), for learn-a-line. The other specs have none by design.
- Branch: claude/funny-davinci-zqb4v7
- Base: d41fa16c948cbb875ef1d0e4f34a0146de742de1
- Run at: 2026-12-26T08:20:46Z
- Round: 2
- Reviewed: 91eefa71ea63a19cd8fdeacdf0308f15158c3620
- Touched workspaces: @borso-app/borsouvertures (site, content, documents), and root `scripts/`

This round reads `2cb5d88bd65215fb30f160bf4a1b68b3d15022dc..HEAD` only. Every other row stands in [`technical-validation-2026-12-26-0226.md`](technical-validation-2026-12-26-0226.md). `main` was merged in by `35d2e29e7c587b870b974db8fe4e318caa5904bb`, so the feature's files come from the first-parent log, and what `main` brought is not reviewed.

The fix commits carry new scope: the book filter on the moves to replay (`games/replayable-analyses.*`), promotions played early, analysis bounded by nodes, arrows that wait for the last move, and French texts. Categories A and D are walked for it.

4 use cases touched by this round are routed to /visual-validation; out of scope for this report: sharp-top-and-steady-rotation 8 and 9, grade-my-moves 18, read-my-opening-results 10. Behaviours 1 to 7 of sharp-top-and-steady-rotation are declared undelivered by their own spec, so they have no row.

Paths are relative to `apps/borsouvertures/site/src/` unless they start elsewhere.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | grade-my-moves 15 | A game analysed before this change keeps its blunders, its answers, its points and their due dates | games/replayable-analyses.core.ts:18; components/organisms/GamePage.tsx:133-136 | `blunders: analysis.blunders.filter(({ ply }) => ply >= bookPlies \|\| isAnswered(ply)),` applies to an analysis without `grades` too. Failing case, run with a probe on `GamePage`: the stored analysis of `d2d4 g8f6 c2c4 g7g6 b1c3 d7d5 c4d5 f6d5`, reader Black, one blunder at ply 5, no `grades`, no answer. The page says there is nothing to replay, shows no *Replay my moves*, and the session offers no card. Before commit `2b950b7c` the blunder was replayable. Second case, same analysis once answered: positions 5 and 6 show no arrow and no better move, where replay-blunders-blind 2 says the page shows them. The analyser of the base does store such blunders: 5 of 440 analyses of opening lines, run with the shipped Stockfish | FAIL (blocking) |
| A02 | grade-my-moves 1, 2 | In a graded game the book comes before a miss and a blunder | games/game-grades.core.ts:28 | `ply < bookPlies ? 'book' : (kindByPly.get(ply) ?? grade),` | PASS |
| A03 | grade-my-moves 3 | The loss is the drop in winning chances of the side that moves | games/move-grade.core.ts, `readComparedMove` | `before: Math.max(after, bestOther),` reads the two compared moves only, though `bestOfAllOthers` is now known. Failing case, engine-made game `skill5`, reader Black, White's `e5c6` at ply 40 of `4k2r/4bpp1/2p1pq1p/3nN2P/1p1P4/rNp1P3/P4PP1/R1Q1K2R w KQk - 2 21`: the move reads 19.9, the search of the others finds `e1g1` at 24.6, and the stored grade is `{"grade":"best","loss":0}` where a loss of 4.7 is `good`. Seen once in 56 analyses. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| A04 | grade-my-moves 17 | The analysis takes at most 1.5 times as long, on the same games | opponent/stockfish-analysis.core.ts:14-18 | Measured again, because every search changed. Base against HEAD, shipped Stockfish in Node. The four games of the implementer, both sides: 8.6 s against 11.8 s, x1.37. With 24 more analyses of random games: x0.90 in all. The commit message of `23d55e74` says x1.45. One analysis alone reaches x2.14. See Notes for a slow phone | PASS |
| A05 | learn-a-line 7, 8, and the promotion risk of the plan | A queued promotion with only the piece wrong is asked again and stores nothing; a piece he picked is a wrong move | review/line-pass-machine.utils.ts:285 | `if (asked !== null && isOnlyPieceWrong(asked.move.uci, uci)) return 'refused';` | PASS |
| A06 | replay-the-opening 2 | The arrows work once the last move has landed | training/opening-replay.core.ts:55 | `return { ...cardView, arrows: { ...WAITING_ARROWS, isLastMoveLanding: true } };` | PASS |
| A07 | read-my-opening-results 4, amended | A game under 10 moves counts in no row | ratings/opening-performance.core.ts:33 | `return Math.ceil(game.movesUci.length / PLIES_PER_MOVE) >= FEWEST_MOVES_TO_COUNT;` with `FEWEST_MOVES_TO_COUNT = 10` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A32, D081: a stored blunder or miss was shown before the book | `2b950b7c` games/game-grades.core.ts:28, held by `it('shows the book before a blunder or a miss it holds')` at games/game-grades.core.test.ts:36, `toEqual(Array.from({ length: 6 }, () => 'book'))` | PASS |
| R02 | A36: a compared move of the opponent is graded on two moves only | `2b950b7c` adds the search of the other moves, but games/move-grade.core.ts:126 still sends `[bestMovesUci[ply], movesUci[ply]]`, the same move twice when he played the engine's best. The shipped Stockfish answers `searchmoves f8e7 f8e7` with `multipv 1 score cp 229 … pv f8e7`, then `multipv 2 score cp 0 … pv f8e7`. `percentByMove.set(moveUci, winningPercent)` (opponent/stockfish-analysis.core.ts:72) keeps the last one, so his best move always reads 50 points. Failing case 1, the Opera Game (Morphy, 33 plies), reader White, real engine: Black's `15... Nxd7`, which allows mate in two (`score mate -2`), reads 50 and is stored as `great`. With the double removed it is `best`. Failing case 2, scripted with the lines as Stockfish prints them: `e2e4` at cp 300, every other move at cp -50, stored `best` where the spec gives `great` | FAIL (blocking) |
| R03 | D086: no test of *great* on a compared move of the opponent | `it.each([['great', …, 'e2e4', -900, 5], …])('grades a compared move of the opponent %s when %s')` at games/game-analyser.utils.test.ts:253. Its scripted engine answers the doubled move with one line, `...(bestUci === 'e2e4' ? [] : […])`, which the shipped Stockfish does not do. It passes while R02 is wrong | FAIL (blocking) |
| R04 | B04: *Blunder* and *Miss* defined for the reader only | `2b950b7c` `apps/borsouvertures/VOCABULARY.md`:56, *A move that costs the side that plays it 15 points of winning chances or more* | PASS |
| R05 | D161: no test takes a move back after a draw | `2b950b7c` `it('goes on after a draw')` at opponent/deck-game-machine.utils.test.ts:725, `expect(machine.playMove('c8d8')).toBe('accepted')` | PASS |
| R06 | Note on the counts by grade, dismissed in `2b950b7c`: *The tap on a grade count already walks the graded moves; a test holds it* | The claim holds. A tap goes to the position after the move, and the blunder text shows at the position before it. `it('walks the blunders one by one as their count is tapped, and keeps the counts')` at components/organisms/GamePage.test.tsx:247 taps through positions 2, 4, 6, 2 | PASS |
| R07 | Note on 700 ms, dismissed in `4784362e`: *The wrong move of a line stays on the board one second, as DESIGN.md says* | The claim holds. review/line-pass-machine.utils.ts:72 `WRONG_MOVE_SHOWN_MILLISECONDS = 1000`; `apps/borsouvertures/DESIGN.md`:119 *it leaves with the wrong move after one second* | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 128 changed .ts and .tsx files of apps and scripts>` | exit 0, nothing printed | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and a grep of `as` on the same files | the only hits are `expect.any(Number)`, comments and test titles | PASS |
| B03 | Standards checklist, every `reviewer` bullet of `docs/standards/` | the source changed by the fix read | nothing found. No file of the API or the database changed | PASS |
| B04 | The one lint exception carries a checkable reason | `grep eslint-disable` | components/atoms/Modal.tsx:21, unchanged since round 1 | PASS |
| B05 | Removed retry of an interrupted search, reason given in `95df469b`: *nothing else uses that worker* | `grep -rn gameAnalysisStockfishClient` | used by games/game-analysis.setup.ts:20-21 only, besides its definition and a test | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:core --changed 2cb5d88bd65215fb30f160bf4a1b68b3d15022dc --coverage --reporter=verbose` | 0: 270 files, 2954 tests, coverage 100 % | PASS |
| C02 | @borso-app/borsouvertures, e2e | not run: no api/ or domain/ file changed | n/a | PASS |
| C03 | root `scripts/` | `pnpm exec vitest run scripts/browser/iphone-steps.core.test.ts scripts/local-servers.test.ts scripts/vitest-coverage-gate.test.ts scripts/feature-pipeline-workflow.test.ts --reporter=verbose` | 0: 4 files, 44 tests | PASS |
| C04 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | grade-my-moves 15: a game analysed before keeps a blunder that sits in the book | (none found) The tests assert the opposite on analyses without grades: `it('offers no card for a blunder the book holds, unless he already answered it')` at games/replayable-analyses.setup.test.ts:25, `toEqual([])` (:29), and components/organisms/GamesScreen.test.tsx:204, `toContain('Nothing to replay')`. Same defect as A01 | FAIL (blocking) |
| D02 | grade-my-moves 15, 16: an answered card inside the book keeps its place in the replay | `it('keeps the one he answered, whose card has points and a due date, and drops the other')` at games/replayable-analyses.core.test.ts:22, `toEqual([3, 4, 5])` | PASS |
| D03 | grade-my-moves 1, 2: the page of a graded game shows *Book* on a blunder the book holds | `it('takes a blunder the book holds for a book move, still replayed once answered')` at components/organisms/GamePage.test.tsx:267, `getByText('Book · 6/8')` | PASS |
| D04 | grade-my-moves 6: the gap of a great move comes from one search that held both moves | `it('takes a gap two searches made up for no great move, once one search held both')` at games/game-analyser.utils.test.ts:188, `toEqual([{ grade: 'best', loss: 0 }])` | PASS |
| D05 | grade-my-moves 17 | **structural:** a duration, measured in A04. The bounds are held by `it('bound a search by its depth and its nodes, never by the clock')` at opponent/stockfish-analysis.core.test.ts:16 | PASS |
| D06 | learn-a-line 7, 8: a queued promotion asked again, a picked one a miss | `it('asks a queued promotion again when only the piece is wrong, since he chose none')` at review/line-pass-machine.utils.test.ts:262, `expect(pass.driver.storedEvents).toEqual([])`; `it('misses a promotion to the wrong piece, shows it, then gives the right one')` (:246), `toEqual(['missed'])` | PASS |
| D07 | learn-a-line 6: a wrong piece in the guided pass is refused and stores nothing | `it('refuses a promotion to the wrong piece in the guided pass, and stores nothing')` at review/line-pass-machine.utils.test.ts:280, `toBe('refused')` | PASS |
| D08 | The same promotion rule in a training card | training/training-machine.utils.test.ts:676, `expect(machine.playQueuedMove('f2g1q')).toBe('refused')`, and :692 for the piece he chose | PASS |
| D09 | replay-the-opening 2: arrows wait for the landing | `it('waits for the last move to land before an arrow works')` at components/organisms/TrainingAskedCard.test.tsx:364; `it('waits for a piece that still slides when the time of a slide is over')` at lib/board-motion.setup.test.ts:29, `not.toHaveBeenCalled()` | PASS |
| D10 | read-my-opening-results 4: a game under 10 moves counts in no row | `it('leaves out a game under 10 moves')` at ratings/opening-performance.core.test.ts:79, `expect([all.games, recent.games]).toEqual([5, 5])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No database write | Check-then-write and per-process state | `git diff --name-only 2cb5d88b..HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' 'apps/*/api/**' 'apps/*/domain/**'` prints nothing. The module state of the site (`holder.book` in games/replayable-analyses.setup.ts, the request map in training/training-sources.setup.ts:47) lives in one browser tab | PASS |

## Blocking findings

- A01, D01 — a game analysed before the change loses its unanswered blunders that sit in the book, and no longer shows the better move of the answered ones, where behaviour 15 of grade-my-moves says it keeps them.
- R02, R03 — when the opponent plays the engine's best move, `searchmoves` names it twice, Stockfish prints a second line at cp 0, and the move reads 50 points. In the Opera Game the move that allows mate in two is graded *great*. The test's scripted engine does not print that line.

## Non-blocking findings

- A03 — a compared move of the opponent reads `best` with no loss although the new search of the other moves found one 4.7 points better.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- Does behaviour 17 of grade-my-moves hold on a slow phone? The base stopped each search at 300 or 1000 ms, and HEAD stops on nodes only. Recomputing the 32 analyses from their node counts gives x1.35 at 200,000 nodes a second and x1.96 at 100,000. This is a model, not a measure, and no phone was timed.
- Behaviour 15 of grade-my-moves and leave-the-book pull apart on an old game: is a blunder that is now a book move worth replaying? If not, the spec has to say so, because its text keeps the blunder.
- `BLUNDERS_PAY_LESS_FROM_DAY` is 2026-12-27. The spec asks to set it again if the merge comes later.
- No spec names these visible changes of the fix commits: the names deck shows no side, the title is gone from the start of a deck game, and the sentences of the coach are shorter. Did the operator ask for them?
- `scripts/browser/iphone-run.ts` changed its retries and logs. No test runs it, and no simulator run was made here.

## Verdict: FAIL
