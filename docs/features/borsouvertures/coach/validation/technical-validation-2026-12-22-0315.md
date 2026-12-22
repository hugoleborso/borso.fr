# Technical validation — A coach that makes me better at chess, one short session at a time

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 841c3e1d842e38917251f8ce644ef8c83f768a2a
- Run at: 2026-12-22T04:13:00Z
- Round: 1
- Reviewed: 889126fb4ad357eb45542b76da76beee99563816
- Touched workspaces: `@borso-app/borsouvertures`

4 use cases routed to /visual-validation; out of scope for this report. They are the 44 px tabs, the celebrations without motion, the freedom of the screen during an analysis, and the mark readable at 16 px.

The branch moved past the reviewed commit while this review ran (looks, board gestures). Nothing after `889126fb4` was read.
The coordinator asked for the report before the mutation run ended. C04 says what finished.
Probes named below were temporary test files that called the shipped functions. They are deleted.
Paths are relative to `apps/borsouvertures/`, and `src/` means `site/src/`.
Out of scope in the spec, so no row: anti-tilt, push notifications, synced games, sign-up, leagues, variants.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 1 | The app opens on Coach | src/navigation/app-screen.core.ts:21 | `INITIAL_SCREEN: AppScreen = { kind: 'coach' }` | PASS |
| A02 | Behaviour 1 | The main button starts what the coach just proposed | src/coach/coach-start.core.ts:11 | `if (nextMission !== null) return buildSkillScreen(nextMission.skill)` runs before `action.kind === 'games'`. Failing case (probed): the coach says "Look at where they turn" about an opening (`training-ahead`, action `games`) and the tactics mission is open. The main button opens a tactics session. The games sit behind a second link in `CoachHero` | FAIL (blocking) |
| A03 | Behaviours 2, 3 | A card is recalled only when every step is right, and a missed one returns once | src/training/training-machine.utils.ts:131,137 | `run.queue.push({ card, isReturn: true })`, `missedStep === null ? 'recalled' : 'missed'` | PASS |
| A04 | Behaviour 3 | Due cards come before unseen ones | src/training/session-selection.core.ts:89 | `return [ ...dueCards.map(({ card }) => card), ...` | PASS |
| A05 | Behaviours 4 to 11 | Each skill has a source of cards | src/training/training-sources.setup.ts:32 | `SOURCE_REQUEST_BY_SKILL: Record<Skill, TrainingSourceRequest>` holds nine sources. The content holds 55 endgames, 44 strategy cards, 26 position types and 107 words | PASS |
| A06 | Behaviour 6 | The full book is used, common openings first | src/training/openings/opening-cards.core.ts:18,20 | `LOWEST_RATING = 800`, `LOWEST_RATING_OUTSIDE_MAIN_OPENINGS = 1150`. Probed at rating 1200: 40 of the 50 candidates are main openings | PASS |
| A07 | Import pace decision | One request at a time, 4 s apart | src/games/game-import.setup.ts:24 | `GAP_BETWEEN_REQUESTS_MILLISECONDS = 4000`, one queue for both sites | PASS |
| A08 | Behaviour 13 | Newest week first, bullet after the others inside a week | src/games/analysis-order.core.ts | `right.week - left.week \|\| left.rank - right.rank \|\| right.endedAt - left.endedAt` | PASS |
| A09 | Blunder decision | 15 points or more, from 20% or more | src/games/blunder.core.ts:6 | `BLUNDER_DROP = 15`, `LOST_BELOW_PERCENT = 20` | PASS |
| A10 | Bullet decision | Bullet counts, and a move under 10 s makes no card | src/games/blunder-cards.core.ts | `HURRIED_UNDER_SECONDS` is 10, read by `isPlayedInAHurry` | PASS |
| A11 | Game performance decision | Average opponent rating plus 400 × (wins − losses) ÷ games | src/ratings/opening-performance.core.ts:8 | `VIRTUAL_DRAWS = 4` and `/ (games.length + VIRTUAL_DRAWS)`. Failing case (probed): 6 wins and 2 losses, everyone rated 1300. The app shows 1433 (+133). The spec gives 1500 (+200). The gap verdict moves too: 5 wins and 3 losses give an edge of 67, where the spec gives 100, the threshold that speaks | FAIL (blocking) |
| A12 | Training rating decision | Start 1200, K 40 for 20 answers then 20, first answer of a card per day | src/ratings/training-rating.core.ts:11 | `STARTING_RATING = 1200`, `EARLY_ANSWERS = 20`, `EARLY_STEP = 40`, `SETTLED_STEP = 20` | PASS |
| A13 | Gap decision | A gap of 100 with 8 games and 8 answers speaks | src/ratings/rating-gap.core.ts:6 | `GAP_THAT_SPEAKS = 100`, `FEWEST_GAMES_FOR_A_GAP = 8`, `FEWEST_ANSWERS_FOR_A_GAP = 8` | PASS |
| A14 | Behaviour 17, "Which design?" | The settings offer several looks and several coach characters, and the device keeps the choice | src/components/organisms/TopBar.tsx:65, src/coach/coach-character.hook.ts:4 | The sheet holds board style, language, strength, evaluation bar and sound. `useCoachCharacterId` does `return DEFAULT_COACH_CHARACTER_ID`. The planned `src/theme/looks.utils.ts` does not exist, and no `data-look`, `lookId` or `coachCharacterId` is stored. Failing case: open the settings to pick Grenadine. No such choice exists | FAIL (blocking) |
| A15 | "Which design?" | La Veillée is the default, and the red, black and white poster is dropped | src/styles/tokens.css:10 | `--color-page: #ffffff`, `--color-ink: #111111`, `--color-accent: #d52b1e`. Failing case: a first visit shows the dropped poster | FAIL (blocking) |
| A16 | Behaviour 20, logo decision | The tab and the icon show the pawn of the default look, the top bar the pawn of the look in use | site/public/favicon.svg, src/components/atoms/BrandMark.tsx | `fill="#d52b1e"`, `#ffffff`, `#111111`. The mark is new, but it is a black pawn in a red poster square, one for every look. Failing case: the installed icon shows neither La Veillée nor its pawn | FAIL (blocking) |
| A17 | Clock decision | Rapid and blitz only | src/coach/clock.core.ts:6 | `new Set(['blitz', 'rapid'])` | PASS |
| A18 | Behaviour 19 | The goal, a finished mission and a new level each get one short celebration | src/coach/celebration.core.ts:83 | `selectCelebration` returns one celebration, the level first. Failing case (probed): one session finishes the tactics mission and reaches level 2. The result is `{"kind":"level-gained","level":2}` and the mission is never celebrated | FAIL (blocking) |
| A19 | Flame decision | A daily goal in points, which the three missions reach together | src/ratings/daily-goal.core.ts:5, src/coach/mission.core.ts:11 | `DAILY_POINTS_GOAL = 100`. The three smallest missions pay 50 + 56 + 56 = 162 points when all is right | PASS |
| A20 | Flame decision, ADR-0107 criterion | The points of a past day never change, and flame and points are equal on two signed-in devices | src/ratings/points.core.ts:38, src/ratings/card-ratings.core.ts | `(cardRating ?? skillRating)`, and a blunder has a rating only when its game is on this device under the current name. Failing case (probed): 4 blunders recalled on 2026-03-19, from games played at 1400. With the games the day pays 111 and the flame is 1. The same log on a laptop without them pays 80 and the flame is 0. Changing the player name does the same on one device | FAIL (blocking) |
| A21 | Analytics | Five product events | src/training/training-machine.utils.ts:67,290, src/coach/session-progress.setup.ts:59, src/games/game-import.setup.ts:108, src/games/game-analysis.setup.ts:18 | `training_session_started`, `training_session_completed`, `mission_completed`, `games_imported`, `game_analysed` | PASS |
| A22 | Zero-defect | `GameImportFailedError` carries site and status | src/games/game-site.adapter.ts:18 | `readonly tags: { site: GameSite; status: string }` | PASS |
| A23 | ADR-0107 | Answers are review events with new card kinds, with no table | domain/review-event.core.ts:13,26 | `CardKind = 'move' \| 'name' \| 'trap' \| TrainingCardKind`. The diff holds no `api/` file | PASS |
| A24 | ADR-0108 | The browser reads the sites and games stay on the device | src/games/played-game-store.adapter.ts | `databaseName: 'borsouvertures-games'` in IndexedDB | PASS |
| A25 | Written content decision | Stockfish checks every strategy answer that is a move | scripts/check-training.setup.ts | `pnpm run check:training`: `221 moves checked at depth 18, 0 refused` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 355 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | `grep -nP '\bany\b'` and a grep of ` as ` | Only prose in test titles, a test id and `'any maskable'`. No disable comment in the changed files | PASS |
| B03 | "a definition in a `VOCABULARY.md` … still true" | read in full | `The free-licensed figure the reader picks to speak for the coach.` at VOCABULARY.md:112. Nothing lets him pick (A14); Introduced: this branch; Fix size: one line, or none once A14 is fixed | FAIL (non-blocking) |
| B04 | "a definition in a `VOCABULARY.md` … still true" | read in full | Two entries for one term. VOCABULARY.md:467 still says `holding at least one review`, which is false now, and :472 is titled `## Streak (replaces the current entry)`; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B05 | "a size in the page's flow is built on `svh`, never `dvh`" | read in full | `min-h-dvh` at src/components/organisms/TrainerShell.tsx:20; Introduced: pre-existing (same class at the base); Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 841c3e1d842e38917251f8ce644ef8c83f768a2a --coverage --reporter=verbose` | 0, 1729 passing tests listed, 100% coverage. It ran the feature's files, such as `src/coach/mission.core.test.ts` and `src/games/game-importer.utils.test.ts` | PASS |
| C02 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:e2e --changed 841c3e1d842e38917251f8ce644ef8c83f768a2a --reporter=verbose` | 0, 5 files, 28 tests, `review-events.controller.test.ts` included | PASS |
| C03 | @borso-app/borsouvertures | `pnpm run typecheck` | No error printed. The exit code was not captured, because the output went through `tail` | PASS |
| C04 | @borso-app/borsouvertures | `scripts/mutate-changed.sh <base> apps/borsouvertures/<folder>`, folder by folder | Completed and clean: `domain`, `review`, `state`, `navigation`, `observability`, `components`, `opponent`. Completed with survivors: `ratings`, `coach`, `lib`, listed under Notes. Example: `coach-day.hook.ts:33`, the whole condition replaced by `false`, passes every test | FAIL (blocking) |
| C05 | @borso-app/borsouvertures | the same for `games`, `openings-lookup`, `training`, `scripts` and the remaining folders | `games` was stopped at about 1,051 of 1,360 mutants, with 17 unnamed survivors. The others did not start | UNVERIFIABLE |
| C06 | @borso-app/borsouvertures | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. Opens on Coach | `opens on Coach with one sentence…` at src/routes/OpeningTrainerPage.test.tsx:43: `getAttribute('aria-current')).toBe('page')` | PASS |
| D02 | 1. One sentence | **structural:** `composeCoachAdvice` returns one advice and `CoachHero` draws one `<p>` with `t(advice.textKey, advice.values)`. The title of D01's test names the sentence, but no assertion reads it | PASS |
| D03 | 1. Three missions with their progress | same test, line 52: `getAllByRole('listitem')).toHaveLength(3)`, and `counts each card answered today once, up to the target` in src/coach/mission.core.test.ts: `doneCount: 1, isDone: false` | PASS |
| D04 | 1. The main button starts what the coach proposed | src/coach/coach-start.core.test.ts:21 asserts the opposite for `games`: `selectStartScreen({ kind: 'games' }, [DONE, OPEN])).toEqual(VISION)`. See A02 | FAIL (blocking) |
| D05 | 1. Otherwise the first unfinished mission | `opens the next mission otherwise` at src/coach/coach-start.core.test.ts:19: `{ kind: 'none' } … toEqual(VISION)` | PASS |
| D06 | 2. Moves, a choice or squares | src/training/training-machine.utils.test.ts:407 (`playMove('a1b1')).toBe('accepted')`), :262 (choice), :443 (`foundSquares: ['c3', 'a3']`) | PASS |
| D07 | 2. Recalled only when every step is right | `asks the why after the right plan is shown, and stays missed` at src/training/training-machine.utils.test.ts:262: `cardOutcome: 'missed'` | PASS |
| D08 | 2. The right answer and its explanation show | `shows the right answer after a miss…` in src/routes/OpeningTrainerPage.training.test.tsx: `toContain('One piece, two targets.')` | PASS |
| D09 | 3. A missed card returns once in the session | `brings a missed card back once…` at src/training/training-machine.utils.test.ts:129: `isReturn: true, askNumber: 4`, then `phase: 'completed'` | PASS |
| D10 | 3. Again on its day, due before unseen | `puts the due cards first…` at src/training/session-selection.core.test.ts:32 | PASS |
| D11 | 4. Problems near the rating | `draws the unseen cards among the five times as many nearest…` at src/training/session-selection.core.test.ts:67: `expect(drawn).toEqual(nearest)` | PASS |
| D12 | 4. By themes | `takes the most played puzzle of each theme in turn…` in scripts/puzzles/puzzle-selection.core.test.ts, and scripts/puzzles/shipped-puzzles.audit.test.ts: `[...shippedThemes].toSorted()).toEqual(themes)` | PASS |
| D13 | 5. Endgame problems | `asks White to find the solution of an endgame problem…` at src/training/puzzles/puzzle-cards.core.test.ts:47 | PASS |
| D14 | 5. Basic positions with the rule | `asks one answer among the written choices and ends on the rule` at src/training/content/endgame-lesson-cards.core.test.ts:30: `Keep the opposition.` | PASS |
| D15 | 6. Pick the name among four | `asks every named position once…` in src/training/openings/opening-cards.core.test.ts:210: `new Set(listWrongNames(card)).size !== 3` is empty | PASS |
| D16 | 6. Full book, common first | same file :213 `toHaveLength(2313)`, and `teaches the main openings first…` at :221: `['Italian Game', 800]` | PASS |
| D17 | 6. Shares its card with today's name cards | same file :214: `parseCardId(cardId)?.kind !== 'name'` is empty | PASS |
| D18 | 7. The type among four, then the plans | `asks one card for each position, then gives the idea and the plans` at src/training/content/pattern-cards.core.test.ts:56 | PASS |
| D19 | 8. The plan, then why | `asks the plan, then why, and explains after the second answer` at src/training/content/strategy-cards.core.test.ts:42 | PASS |
| D20 | 8. The why is asked after a wrong plan | src/training/training-machine.utils.test.ts:262: `phase: 'asking', stepIndex: 1` | PASS |
| D21 | 9. A word or its definition, four choices | src/training/content/word-cards.core.test.ts:37 and :70 | PASS |
| D22 | 9. A board when the word can be drawn | same file :102: `toEqual([null, null])` | PASS |
| D23 | 10. Name, tap and colour of a square | src/training/vision/square-cards.core.test.ts:67, :38, :120 | PASS |
| D24 | 10. Knight routes | `asks the fewest moves of a knight…` at src/training/vision/knight-route-cards.core.test.ts:80: `step.answerId).toBe(String(moveCount))` | PASS |
| D25 | 10. Find a move after moves not shown | `asks a checking move that chess.js can play` at src/training/vision/blindfold-cards.core.test.ts:127: `expect(checks).not.toContain(false)` | PASS |
| D26 | 11. Three counts, then the move | `asks the three counts, then the move` at src/training/reflex/reflex-cards.core.test.ts:47 | PASS |
| D27 | 12. Newest first, month by month, with progress | src/games/game-importer.utils.test.ts:105: `'2026/12 of reader', '2026/11 of reader', '2026/10 of reader'` | PASS |
| D28 | 12. Stop and resume | same file :329: `status: 'stopped', … canResume: true` | PASS |
| D29 | 12. A later visit reads only what is new | same file :141: `toEqual(['months of reader', '2026/12 of reader'])` | PASS |
| D30 | 13. Marks the blunders | src/games/game-analyser.utils.test.ts:96: `playedUci: 'g8f6', bestUci: 'g7g6'` | PASS |
| D31 | 13. Order of the cadences | src/games/analysis-order.core.test.ts:12: `toEqual(ordered)` | PASS |
| D32 | 13. The count, and each position opens | `walks through the moves, jumps to a blunder…` at src/components/organisms/GamePage.test.tsx:92, and `1 to replay` in src/components/organisms/GamesScreen.test.tsx:174 | PASS |
| D33 | 14. The position before, the best move to find | src/games/blunder-cards.core.test.ts:16: `solutionUci: ['g7g6']` | PASS |
| D34 | 14. A move about as good is accepted | same test: `acceptedFirstMovesUci: ['g7g6', 'd8e7']`, and src/training/training-machine.utils.test.ts:407 | PASS |
| D35 | 15. A training rating per skill | src/ratings/training-rating.core.test.ts:113: `{ rating: 1216, answerCount: 2 }` | PASS |
| D36 | 15. A game rating per opening | src/ratings/opening-performance.core.test.ts:43 pins 1532 for 5 wins against 1310. The spec's formula gives 1710. See A11 | FAIL (blocking) |
| D37 | 15. All openings, one opening, last 20 games | same file :111: `expect(recent).toMatchObject({ games: 20, …` out of 24 | PASS |
| D38 | 16. A large gap brings an advice or a congratulation | `reads the gap %s` in src/coach/coach-advice.core.test.ts, and `names the opening that does worse…` at src/coach/coach-day.core.test.ts:134. The screen's own condition is untested, see C04 | PASS |
| D39 | 17. Looks and characters apply and are kept | (none found) | FAIL (blocking) |
| D40 | 17. The board themes stay a separate choice | `lets the user change the board style` in src/components/organisms/TopBar.test.tsx | PASS |
| D41 | 18. The coach names a time problem with its figure | `gives the figure of the clock signal %s` in src/coach/coach-advice.core.test.ts: `values: { figure: 6, total: 50 }` | PASS |
| D42 | 18. Otherwise nothing | src/coach/clock.core.test.ts:46 and :70: `toEqual([])` | PASS |
| D43 | 19. Points and combo | src/training/training-machine.utils.test.ts:150: `gainedPoints: 20, points: 30, combo: 2` | PASS |
| D44 | 19. The flame needs the goal | src/review/streak.core.test.ts:45 | PASS |
| D45 | 19. Coach and the summary show the points | src/routes/OpeningTrainerPage.training.test.tsx: `getByText('5/100 points')`, and `readTodayPercent()).toBe('56')` in OpeningTrainerPage.coach.test.tsx | PASS |
| D46 | 19. The goal gets one celebration | src/training/training-machine.utils.test.ts:232: `phase: 'goal-reached'` | PASS |
| D47 | 19. A mission and a level each get one | src/coach/celebration.core.test.ts:75 pins a single level celebration while two missions finish. See A18 | FAIL (blocking) |
| D48 | 19. Points only from right answers and replayed games | src/ratings/points.core.test.ts:44, and src/games/replayed-games.core.test.ts:28 | PASS |
| D49 | Decision: a past day never changes | src/ratings/points.core.test.ts:76 covers later answers only. No test removes a game. See A20 | FAIL (blocking) |
| D50 | 20. The new mark | **structural:** site/index.html:9 links `/favicon.svg`, and `TopBar` draws `BrandMark`. Which pawn it shows is A16 | PASS |
| D51 | Edge: no game, missions use the other skills | src/coach/mission.core.test.ts:74 | PASS |
| D52 | Edge: no game, an invitation to import | src/routes/OpeningTrainerPage.stats.test.tsx: `getByRole('button', { name: 'Add my games' })` on Progress | PASS |
| D53 | Edge: under 5 games, unknown with the count | src/ratings/opening-performance.core.test.ts:28: `games: 4, performance: null` | PASS |
| D54 | Edge: under 5 answers, provisional | Progress is covered by src/ratings/progress-wording.core.test.ts:66. Train is not: src/components/molecules/TrainingSkillTile.tsx draws the bare `{rating}`. Failing case: after 4 answers in Words, the Train tile shows a plain number. OpeningTrainerPage.coach.test.tsx:133 pins it with `/^Words\s*\d+$/` | FAIL (blocking) |
| D55 | Edge: a synced blunder whose game is absent is skipped | `reads the blunders of the known games` in src/ratings/card-ratings.core.test.ts:36. **structural** for the cards: `listBlunderCards` maps over `games` | PASS |
| D56 | Edge: offline, every drill works | **structural:** vite.config.ts precaches `'training/puzzles/*.json'`, and the written content is bundled by `import.meta.glob` at src/training/content/content-sources.setup.ts:17 | PASS |
| D57 | Edge: offline, import says it needs the network | src/games/game-site.adapter.test.ts:97, and `The import needs the network` in GamesScreen.test.tsx | PASS |
| D58 | Edge: no clock data | src/coach/clock.core.test.ts, `is silent on blunders with no clock` | PASS |
| D59 | Edge: a variant | src/games/chesscom.core.test.ts:156: `rules: 'chess960'` is left out | PASS |
| D60 | Edge: a game under 10 moves | src/coach/clock.core.test.ts:192 leaves it out of the slow start. Nothing leaves it out of an opening's rating | UNVERIFIABLE |
| D61 | Error: unknown player, the screen says so | src/components/organisms/GamesScreen.test.tsx: `Chess.com does not know this name.` | PASS |
| D62 | Error: unknown player, the field stays | **structural:** the same `GameImportForm` is drawn with `playerName={playerNames[site]}` whatever the status | PASS |
| D63 | Error: 403 and 429 stop and keep what is read | src/games/game-importer.utils.test.ts:149: `status: 'refused', gameCount: 2, canResume: true` | PASS |
| D64 | Error: says when to retry | GamesScreen.test.tsx: `Try again in an hour.` | PASS |
| D65 | Error: never retries by itself | **structural:** `readSite` returns the failure and loops on nothing. src/games/game-importer.utils.test.ts:440 pins a one-hour wait before the next visit may read. See Notes | PASS |
| D66 | Error: Stockfish cannot load, retry button | src/components/organisms/GamePage.test.tsx:64: `Try the analysis again` | PASS |
| D67 | Error: the store cannot open | src/routes/OpeningTrainerPage.unavailable-store.test.tsx:32: `This browser cannot store your progress.` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Server writes | Does the diff touch one? | No `api/` file is in the diff. The existing batch push is held by its key and by `stores a batch pushed twice at once from two sessions once…` in api/src/review-events/review-events.controller.test.ts, which passed in C02 | PASS |
| E02 | `storeReplayedGames` (src/coach/replayed-games.setup.ts:16) | Check-then-write | `selectGamesFullyReplayed` reads the local log, then `appendReviewEvent({ id: buildUuid(), … })` writes. Nothing claims the game. Failing case: the phone, offline on Monday, recalls the last blunder of a game and stores `game:X`. The laptop, not synced yet, does the same on Tuesday. After the sync the game pays 60 points instead of 30 (both steps probed). No test merges two devices | FAIL (blocking) |
| E03 | `storeSessionAnswer` (src/coach/session-progress.setup.ts) | Check-then-write | An append with no precondition. A card pays once a day at replay, held by `pays the first answer of a card per day…` at src/ratings/points.core.test.ts:44 | PASS |
| E04 | `putStoredGames`, `putStoredAnalyses` (IndexedDB) | Check-then-write | Rows are put under their own `id`, so a second write replaces the first | PASS |
| E05 | Module-level state | Per-process state | `pendingRequestBySkill`, `pendingRequestBySkills`, `session.progress` and the import queue live in one browser tab, not in a Lambda | PASS |

## Blocking findings

- A02, D04: the main button ignores the coach's games advice and starts the next mission.
- A11, D36: the game rating divides by games + 4, where the spec divides by games.
- A14, D39: no look and no coach character can be picked.
- A15: the app still wears the red, black and white poster, not La Veillée.
- A16: the icon and the top bar show the poster's pawn, not the pawn of the look.
- A18, D47: a session that finishes a mission and gains a level celebrates only the level.
- A20, D49: the points of a past day, and so the flame, depend on the games stored on the device.
- C04: mutants survive in `ratings`, `coach` and `lib`.
- D54: Train shows a rating under 5 answers without saying it is provisional.
- E02: a replayed game can pay twice across two devices.

## Non-blocking findings

- B03: "Coach character" says the reader picks it.
- B04: "Streak" has two entries, and the first one is false.
- B05: `min-h-dvh` in the page flow, already there before this branch.

## Notes

- C05, UNVERIFIABLE: the mutation run was cut twice, by a container restart and then by the coordinator's request. The CI run has to be read for `games`, `openings-lookup`, `training` and `scripts`.
- D60, UNVERIFIABLE: the spec says a game under 10 moves is kept out of "what it cannot feed" and does not say what that is. Probed: five won games of one move each give an opening +222. Should such a game count in an opening's rating?
- C04, survivors by place: `coach-day.core.ts:97`, `coach-day.hook.ts:33`, `:35` and `:56`, `motion.core.ts:24`, `opening-progress.core.ts:97`, `opening-progress.hook.ts:16`, `opening-record.core.ts:31` and `:36`. I did not check whether some are equivalent mutants.
- `pwa-maskable-512x512.png` ships and `DESIGN.md` describes it, but `vite.config.ts` still gives `pwa-512x512.png` the purpose `any maskable`. Is the maskable file meant to be used?
- An hour after a refusal, opening Coach or Games reads the site again without a click. Does "never retries by itself" allow that?
- The 4 s gap holds inside one tab. Should two open tabs share it?
- The automatic Chess.com refresh reads the current month, plus the previous one during its first two days. After a longer absence, should the screen say that older games need the import button?
- Several rules are written twice: `SKILLS` (`session-selection.core.ts`, `card-skill.core.ts`), `readOpeningIndexRequest` (`games/`, `ratings/`), and three seeded-order helpers under `training/`. No reviewer bullet covers it.
- The spec counts ten skills in *Why* and the code has nine. Is the tenth the opening decks?

## Verdict: FAIL
