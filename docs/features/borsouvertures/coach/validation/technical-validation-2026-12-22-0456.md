# Technical validation — A coach that makes me better at chess, one short session at a time

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 841c3e1d842e38917251f8ce644ef8c83f768a2a
- Run at: 2026-12-22T05:32:13Z
- Round: 2
- Reviewed: ca2ad02d69a2897bc956a39291bf79f9254116bf
- Touched workspaces: `@borso-app/borsouvertures`, repository scripts (`scripts/mutate-changed.sh`, `.github/workflows/ci.yml`)

2 use cases routed to /visual-validation; out of scope for this report. They are how the four looks render on every screen, and the absence of a visible jump or flash when a piece moves on a phone.

This round reads `889126fb4ad357eb45542b76da76beee99563816..ca2ad02d6`. That range holds no merge commit.
The fix commits carry new scope: the looks, the piece sets, the logo and the board gestures (behaviours 17, 20 and 21), and the split of the mutation gate in CI. Categories A and D are walked for them.
The spec was amended after round 1 (nine skills, the performance formula, games under 10 moves, behaviours 17 and 21). The files for behaviour 21 are taken from the diff.
Paths are relative to `apps/borsouvertures/`, and `src/` means `site/src/`. Probes were temporary test files calling the shipped functions. They are deleted.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A02, D04: the main button ignores the games advice | `ca2ad02d6` src/coach/coach-start.core.ts:13 `if (action.kind === 'games') return { kind: 'games' };`, before the next mission. Test at src/coach/coach-start.core.test.ts:20 `selectStartScreen({ kind: 'games' }, [DONE, OPEN])).toEqual({ kind: 'games' })` | PASS |
| R02 | A11, D36: the game rating divides by games + 4 | Dismissed in `636946d57`: "adds four virtual draws on purpose [...] The spec now says so". The claim holds. The spec reads `400 × (wins − losses) ÷ (games + 4)` and src/ratings/opening-performance.core.ts:86 reads `/ (games.length + VIRTUAL_DRAWS)` with `VIRTUAL_DRAWS = 4` | PASS |
| R03 | A14, D39: no look and no coach can be picked | `20f09637b` src/components/organisms/TopBar.tsx draws `<LookPicker />`, `<CoachPicker />`, `<BoardPicker />` and `<PiecePicker />`. Tests in D01 to D04 | PASS |
| R04 | A15: the app wears the dropped poster | `20f09637b` src/theme/looks.utils.ts:18 `DEFAULT_LOOK_ID: LookId = 'veillee'`, site/index.html:2 `data-look="veillee"`. No `#d52b1e` is left in `site/`, `index.html` or `vite.config.ts` | PASS |
| R05 | A16: the icon and the top bar show the poster's pawn | `20f09637b` The favicon, the touch icon and the maskable icon draw the flame pawn on `#123a30` (files opened). src/components/atoms/BrandMark.tsx:6 draws `bg-(image:--image-pawn)`, which tokens.css sets once per look (lines 310, 1630, 1902, 2178) | PASS |
| R06 | A18, D47: a level hides the finished mission | `ca2ad02d6` src/coach/celebration.core.ts:92 returns a list. Test at src/coach/celebration.core.test.ts:78 expects the level, `{ kind: 'mission-done', count: 1 }` and the best day. src/routes/OpeningTrainerPage.coach.test.tsx:162 taps from one to the next | PASS |
| R07 | A20, D49: a past day depends on the games on the device | `ca2ad02d6` src/ratings/training-rating.core.ts:73 `if (findCardKind(cardId) === 'blunder') return standing.rating;`. Test at src/ratings/points.core.test.ts:60 compares the day with and without the games, 80 points both times | PASS |
| R08 | C04: mutants survive in `ratings`, `coach` and `lib` | `ca2ad02d6` clears `coach-day.hook.ts`, `motion.core.ts`, `opening-progress.hook.ts` and `opening-record.core.ts` (100% each). Two remain. src/ratings/opening-progress.core.ts:97 still survives: `countGames(right) + countGames(left)` passes every test. The file and its test did not change since round 1. src/coach/coach-day.core.ts:64 has a new survivor, `return ["Stryker was here"]` for a game with no analysis | FAIL (blocking) |
| R09 | D54: Train hides that a rating is provisional | `ca2ad02d6` src/ratings/progress-wording.core.ts:70 picks `train.rating.provisional`. The tile is read in src/routes/OpeningTrainerPage.coach.test.tsx:145 `/^Words\s*\d+ provisional$/` | PASS |
| R10 | E02: a replayed game pays twice across two devices | `ca2ad02d6` src/ratings/training-rating.core.ts:53 keys a `game` event on its card id alone. Tests at src/ratings/training-rating.core.test.ts:74 and src/ratings/points.core.test.ts:69, `total: 30` | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviours 17, 20, 21, edge cases, performance formula | spec amended after the plan; files taken from the diff | `git diff` of `spec.md` | `21. **Board.** On a phone, a tap or a drag plays a move at once` | PASS |
| A02 | Behaviour 17, "Which design?" | Four looks, La Veillée by default | src/theme/looks.utils.ts:18,20 | `LOOK_BY_ID: Record<LookId, Look>` holds `veillee`, `arcade`, `stickers`, `grenadine` | PASS |
| A03 | Behaviour 17 | A choice applies at once | src/state/appState.ts, `setLook` | `update({ lookId }); dressDocument(store.state);` | PASS |
| A04 | Behaviour 17 | The device keeps it | src/state/appState.ts:39, src/main.tsx:11 | `deviceStorage.setItem(STORAGE_KEY, stringifyPersistedState(store.state))`, then `dressDocumentInStoredLook();` at the next start | PASS |
| A05 | Behaviour 17 | Board and pieces are independent of the look, which brings its own by default | src/theme/piece-sets.utils.ts, src/state/persistedState.utils.ts | `` `/pieces/${pieceSet === 'look' ? lookId : pieceSet}/${pieceType}.svg` ``, `DEFAULT_BOARD_STYLE: BoardThemeId = 'look'` | PASS |
| A06 | "Which design?" | Each look brings its pawn, who is the coach | src/theme/looks.utils.ts, `selectCoachCharacterId` | `return stored === 'look' ? LOOK_BY_ID[lookId].characterId : stored;` | PASS |
| A07 | Behaviour 20 | Tab, installed icon and top bar show the new mark | site/index.html, vite.config.ts:57, src/components/atoms/BrandMark.tsx:6 | `purpose: 'maskable'` now names `pwa-maskable-512x512.png`, the question of round 1 | PASS |
| A08 | Behaviour 21 | It holds in every place the board appears | src/components/atoms/BoardView.tsx | It is the only file that draws `<Chessboard`, so every board has the same gestures | PASS |
| A09 | Behaviour 21 | A move played during an animation is never lost | src/components/atoms/board-interaction.utils.ts:176,186 | `if (isWaitingForOpponent(state.fen, movableSide)) { return queueMove(state, fromSquare, aimedSquare); }` runs before `selectLandingSquare`, and `queueMove` returns null when `!canPieceReach(...)`. Failing case (probed on `BoardView`): White, king e1 and rook h1, may castle. While Black's move is on its way, the reader drags the king onto h1. Black's move lands and `onMove` is never called. The same drag on his own turn plays `e1g1`, and a drag to g1 during Black's move is kept and plays. a1 fails the same way | FAIL (blocking) |
| A10 | Edge case, amended | A game under 10 moves feeds neither an opening's rating nor the clock advice | src/ratings/opening-performance.core.ts:102, src/coach/clock.core.ts:141 | `games.filter(hasEnoughMovesToCount)` | PASS |
| A11 | Offline edge case, on the new files | Every drill still works offline with the looks | vite.config.ts | Built here. `dist/sw.js` precaches the 4 pawns, the 48 pieces of the looks, the 9 fonts and the 3 problem files. The other piece sets are cached when first used | PASS |
| A12 | Flame decision | "The points of a past day never change", once two devices sync | src/ratings/training-rating.core.ts:53 | Probed: the laptop earned 110 points on Tuesday, 30 of them from a replayed game. The phone, offline, had finished the same game on Monday. After the sync Tuesday reads 80, under the goal of 100, and Monday reads 30. See Notes | UNVERIFIABLE |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 196 `.ts` and `.tsx` files changed since round 1 | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | Two greps on the same files | Only prose in test titles and in one Stryker comment | PASS |
| B03 | Standards checklist | The changed `coach`, `ratings`, `theme`, `state`, `review`, `training` and board files, the pickers and `VOCABULARY.md`, against each `reviewer` bullet | No new finding. Round-1 rows B03 (the coach is now pickable), B04 (one `Streak` entry, VOCABULARY.md:480) and B05 (`min-h-svh`, TrainerShell.tsx:20) are fixed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 889126fb4ad357eb45542b76da76beee99563816 --coverage --reporter=verbose` | 0, 90 files, 988 tests, 100% of statements and branches. It ran `BoardView.gestures.test.tsx`, `looks.utils.test.ts` and `celebration.core.test.ts` | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `pnpm run typecheck` | 0 | PASS |
| C04 | repository scripts | `pnpm exec vitest run scripts/mutate-changed.test.ts --reporter=verbose` | 0, 11 tests | PASS |
| C05 | @borso-app/borsouvertures | `scripts/mutate-changed.sh 889126fb4ad357eb45542b76da76beee99563816 apps/borsouvertures` | 1. Score 97.77 where 100 is required. 58 files, 71 survivors and 15 mutants no test covers. Places are under Notes. Example: `board-play.hook.ts:161`, `if (!isPlayed) returnHeldPiece()` becomes `if (false)`, and every test passes | FAIL (blocking) |
| C06 | @borso-app/borsouvertures | The same gate on the files round 1 did not finish and nobody changed since (`openings-lookup`, `training`, `scripts`) | Not run here. `games` is now clean for its changed files | UNVERIFIABLE |
| C07 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

New and amended claims only. The other rows of round 1 stand.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17. The settings offer several looks and several coaches | `lets the user change the look and the coach` at src/components/organisms/TopBar.test.tsx:73: `getByRole('radio', { name: 'Bagarre' })).toHaveProperty('checked', true)` | PASS |
| D02 | 17. A look applies at once | same test, line 77: `document.documentElement.dataset.look).toBe('arcade')` | PASS |
| D03 | 17. The device keeps the choice | src/state/persistedState.utils.test.ts:77: `parsePersistedState(raw)).toEqual(OTHER_VALID_STATE)`, with `lookId: 'grenadine'`. **structural** for the write: appState.ts:39 stores on every `update` | PASS |
| D04 | 17. Board and pieces are two separate choices | TopBar.test.tsx:55 (board) and :63 (pieces): `"url('/pieces/toy/wK.svg')"` | PASS |
| D05 | 17. The look brings its own board and pieces by default | `draws the pieces of the look until the reader picks a set` in src/theme/piece-sets.utils.test.ts: `buildPieceUrl('look', 'veillee', 'wN')).toBe('/pieces/veillee/wN.svg')`. The default board is `boardStyle: 'look'` in persistedState.utils.test.ts | PASS |
| D06 | 17. Each look brings its coach | `follows the look until the reader picks another pawn` at src/theme/looks.utils.test.ts:166 | PASS |
| D07 | 20. The mark | **structural:** site/index.html links `/favicon.svg`, and BrandMark.tsx:6 reads the token of the look | PASS |
| D08 | 21. A tap plays a move | `takes a trembling tap as a tap, to select and to unselect` at src/components/atoms/BoardView.gestures.test.tsx:166: `toEqual([['g1f3']])` | PASS |
| D09 | 21. A drag plays a move at once | `plays a drag too quick for the page to draw it` at :152: `toEqual([['g1f3']])` | PASS |
| D10 | 21. Without a jump | `leaves a dropped piece still once it has landed` at :269: `listAnimatedPieces()).toEqual([])` | PASS |
| D11 | 21. Without a lost piece | `carries the piece above the finger, and lets it go home when the system takes the touch` at :197, and `puts the piece back on an illegal square` at :222: `style.translate).toBe('')` | PASS |
| D12 | 21. A move played during an animation is never lost | `waits on the board, then plays once the answer has landed` at :232 covers a plain move. The castling test at :188 runs only on the reader's own turn, so nothing covers A09 | FAIL (blocking) |
| D13 | 19. A mission and a level each get one celebration | src/coach/celebration.core.test.ts:78 | PASS |
| D14 | Edge: under 10 moves, opening rating | `leaves out a game under 10 moves` at src/ratings/opening-performance.core.test.ts:124: `toEqual([['french', 5]])` | PASS |
| D15 | Edge: under 10 moves, clock advice | `leaves out the games under 10 moves` at src/coach/clock.core.test.ts:50 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Server writes | Does the round touch one? | The name list of the round holds no `api/` or `domain/` file | PASS |
| E02 | `storeReplayedGames` (src/coach/replayed-games.setup.ts) | Check-then-write | Two devices can still store `game:X` twice. The replay counts it once, by the key at training-rating.core.ts:53, held by the two-device test at training-rating.core.test.ts:74 | PASS |
| E03 | `board.held` (src/lib/board-motion.setup.ts), `store` (src/ratings/card-ratings.setup.ts) | Per-process state | Both live in one browser tab, not in a Lambda | PASS |

## Blocking findings

- A09, D12: castling by putting the king on its rook is lost when it is played during the opponent's move.
- C05: the mutation gate fails on the board, `training` and `coach` files, so CI will fail.
- R08: the round-1 survivor at `opening-progress.core.ts:97` is still there.

## Non-blocking findings

- None.

## Notes

- A12, UNVERIFIABLE: two rules of the spec meet here. A game pays once, and a past day never changes. Paying on the first event moves the points when an older event arrives late, and the flame can fall. Any card answered on two unsynced devices on one day has the same effect. Does "never change" cover a late sync, or only a new rating or formula? ADR-2026-12-22T0107 asks for equal figures on two devices, which holds.
- C06, UNVERIFIABLE: read the split mutation jobs of CI for those files.
- C05, places. `board-pointer.hook.ts` 39 mutants, `board-play.hook.ts` 16, `training-machine.utils.ts` 10 (45 to 47, 93, 213, 221, 262), `board-interaction.utils.ts` 5 (105, 223, 224, 256, 259), `board-pointer.utils.ts` 5 (81, 88, 127), `board-moves.utils.ts` 3 (49 to 51), `board-slides.utils.ts` 3 (51, 52), `training-line.utils.ts` 2 (13), `training-view.core.ts` 2 (131, 195), `coach-day.core.ts` 1 (64). Some look equivalent, such as the first value of `run` in the training machine. I did not sort them.
- `DESIGN.md:112` still says "No premove", while the board now queues a move played before the opponent has answered. `DESIGN.md:107` says a lifted piece grows 1.6 times, and `BoardView.tsx:38` says 1.7. Should both lines follow the code?
- The spec names the looks "Arcade de minuit" and "Planche d'autocollants". The French settings say "Arcade" and "Autocollants". Is the short name wanted?
- The body and `#root` keep `min-height: 100dvh` in `tokens.css`, while the shell moved to `svh`. Should they follow?

## Verdict: FAIL
