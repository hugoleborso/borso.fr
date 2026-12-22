# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 02ed73d33930f5e55d70823266a20e104a928d8c
- Run at: 2026-12-22T12:15:35+00:00
- Round: 1
- Reviewed: ef37cb4e74c0a6aece00c988160954ad26378f88
- Touched workspaces: @borso-app/borsouvertures

The spec is in the short form. Category A has one row per numbered behaviour, and files come from the diff. Paths are relative to `apps/borsouvertures/site/src/` unless they start with `apps/` or `docs/`.

10 use cases routed to /visual-validation; out of scope for this report. They carry a D row that says so.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | One look, no style setting, the other looks' code, tokens and drawings gone | theme/looks.utils.ts, theme/look.hook.ts, theme/look-document.setup.ts (deleted) | A case-insensitive `grep` for `arcade`, `stickers`, `data-look`, `lookId` and `'look'` over the site, `vite.config.ts`, `DESIGN.md` and `VOCABULARY.md` hits two test files only. A script over `tokens.css` found no unused colour, shadow or animation token | PASS |
| A02 | 2 | A device that had stored another look keeps its board, its pieces and its other settings | state/persistedState.utils.ts:42 | `pieceSet: z.custom<PieceSetId>(isPieceSetId).catch(DEFAULT_PIECE_SET)`. Boards and pieces picked by name survive. Those that followed the look no longer exist | PASS |
| A03 | 2 | ... and keeps its coach | state/persistedState.utils.ts:43 | `coachCharacter: z.custom<CoachCharacterId>(isCoachCharacterId).catch(DEFAULT_COACH_CHARACTER_ID)`. Failing case: stored `{"lookId":"arcade","coachCharacter":"look"}` showed Bagarre (`fighter`) before this branch and now shows Braise (`flame`). The base wrote `'look'` even for an explicit pick: `chosen === LOOK_BY_ID[lookId].characterId ? 'look' : chosen`. So a reader in Arcade who tapped Bagarre loses it, although Bagarre is still offered. The same holds for `stickers` (`crown`) and `grenadine` (`grenadine`) | FAIL (blocking) |
| A04 | 3 | Every board, set of pieces and coach stays, and *Du style* becomes *La Veillée* | i18n/fr.json:942, 946 | `"board-veillee": "La Veillée"`, `"veillee": "La Veillée"` | PASS |
| A05 | 4 | Arrows take the colour of the chosen board, and no screen passes one | components/atoms/BoardView.tsx:123-127 | `arrowMoves.map((uci) => ({ ... color: theme.arrow }))`. The prop is `readonly string[]`, so a colour cannot be passed | PASS |
| A06 | 5 | The game page draws one arrow, the better move, and the text names the move he played | components/organisms/GamePage.tsx:145-147, 119-122 | `.filter(({ ply }) => ply === position).map(({ betterUci }) => betterUci)` and `t('games.page.blunder', { played, better })` | PASS |
| A07 | 6, 8 | A board screen is exactly as high as the screen, with a header, a board and a panel of at least 15rem | components/atoms/BoardStage.tsx:11, 21-22; styles/tokens.css:44 | `h-dvh overflow-clip`, `min(35rem..., var(--stage-width), var(--stage-height) - var(--spacing-stage-panel))`, `--spacing-stage-panel: 15rem` | PASS |
| A08 | 7 | Brand bar, tab bar and bands leave a board screen, which has a way out at its top left | components/organisms/TrainerShell.tsx:21; components/molecules/BoardStageHeader.tsx:15 | `has-[[data-board-stage]]:[&>:not(main)]:hidden` and `<IconButton label={exitLabel} ... />` first in the header. `TrainingHeader` has its own close button | PASS |
| A09 | 9 | The verdict takes the place of the question inside the panel | components/organisms/TrainingAskedCard.tsx:169-211; components/molecules/TrainingVerdict.tsx:28 | `inert={verdictOutcome !== null}` on the question, `absolute inset-0` on the verdict, both inside `data-board-stage-panel` | PASS |
| A10 | 10 | Every answer is visible and at least 44 px high | components/atoms/TrainingChoiceButton.tsx:10 | `w-full h-full min-h-11` | PASS |
| A11 | 11, 12 | The verdict shows the coach, the points, the answer and three lines. *Tout lire* appears for a longer text or a source, and the source is in the sheet | components/molecules/TrainingVerdict.tsx:79, 100, 128 | `const hasMoreToRead = isClipped \|\| sourceUrl !== null`, `line-clamp-3`, and the `ExternalLink` only inside `Modal` | PASS |
| A12 | 13 | The explorer shows three moves and *Tous les coups (n)*, a move tapped in the sheet closes it, and undo, restart and *Ajouter* stay | components/organisms/OpenExplorer.tsx:82-86, 153-161, 170, 182-203 | `setIsListOpen(false)` in `showMoves`, `listFirstCandidates(position).map(...)` | PASS |
| A13 | 13 | The panel shows the first three candidate moves | components/organisms/OpenExplorer.tsx:168-181 | `{notice === null ? (<div ...>{listFirstCandidates...}</div>) : (<Notice message={notice} />)}`. Failing case: play 1. e4 and tap *Ajouter*. The three replies leave the panel until another move is played or taken back. The arrows and *Tous les coups* still work | FAIL (non-blocking) |
| A14 | 14 | Move buttons, two blunder jumps, one line, state with progress, main action, site link, no list | components/organisms/GamePage.tsx:181-225 | `<StepRow ...>`, `<GameBlunders .../>`, `{t(stateKey)}`, `<GameProgressBar .../>`, `<GameSourceRow .../>`, `<Action .../>`. `GameBlunderRow.tsx` is deleted | PASS |
| A15 | 15 | A name card shows its four names while he looks for the answer | components/molecules/NameCardBody.tsx:57-60 | `false: AskedNames`, mapping `listNameChoices(reviewCard)` | PASS |
| A16 | 15 | After the answer, the idea takes their place | decks/card.core.ts:202; review/review-machine.utils.ts:288-291 | `idea: findIdea(deck, card.positionKey)` searches the card's own deck, and every name card is in `opening-names`, whose `ideas` is empty. Failing case: answer any shipped name card and no idea appears, only the name and the moves. Probe with the real `decks.json` and `buildReviewCard`: `name cards 25 with idea 0`. `isIdeaShown` is then false for all 25 | FAIL (blocking) |
| A17 | 16 | A running game is its own board screen, with *Quitter la partie* and no tabs | components/organisms/DeckPage.tsx:111-113; components/organisms/DeckGame.tsx:67-71 | `if (shownSection === 'play' && isDeckGameOn(game, deck.id)) return <DeckGame ... />` before the tabs. `exitLabel={t('opponent.leave')}` | PASS |
| A18 | 17 | The band about lost progress is on the coach and on the summaries only | components/organisms/CoachScreen.tsx:64; TrainingSession.tsx:88; ReviewSession.tsx:162 | The three `<Banner />` sites, none on a board screen | PASS |
| A19 | 18 | Coach and Train fit 375×667 | components/organisms/TrainScreen.tsx:45-47; components/molecules/CoachScene.tsx:43-59 | `min-h-[calc(100svh-...)]` and the `short:` variant. The measure itself is D22 | PASS |
| A20 | 19 | The lists scroll | components/organisms/DeckPage.tsx:114-163 | The deck page and the other list screens do not mount `BoardStage` | PASS |
| A21 | 20 | No prompt says to touch, to play or to look | i18n/fr.json:112, 151 | `"opponent-moving": "Regarde le coup"`. Failing case: in a deck review, while the opponent's move is played, the panel's lead line tells him to look. The branch rewrote both strings, from *Regardez le coup*, and kept the instruction | FAIL (non-blocking) |
| A22 | 20 | A screen reader hears a full sentence where the short one is ambiguous | components/atoms/SpokenText.tsx:8-13; i18n/fr.json:845 | `<span aria-hidden="true">` beside `<span className="sr-only">`; `"spoken-prompt": "Touche la case {{square}}"` | PASS |
| A23 | 21 | A prompt of at most three characters is drawn at display size | training/training-view.core.ts, `selectPromptSize` | `if (text.length <= LONGEST_DISPLAY_PROMPT) return 'display'` with `LONGEST_DISPLAY_PROMPT = 3` | PASS |
| A24 | 22 | The turn is said once, by a disc and *Aux Blancs* or *Aux Noirs* | components/atoms/TrainingTurnLine.tsx:20-23; apps/borsouvertures/content/training/endgames.json | *Trait aux Blancs* and *Trait aux Noirs* left every endgame prompt. `"white": "Aux Blancs"` at i18n/fr.json:493 | PASS |
| A25 | 23 | The twenty texts of the table | i18n/fr.json:371-388, 493, 705, 830-835, 844-894, 365 | Each row read against both catalogues. *Aux Blancs* replaces the problem prompt (`buildSolutionStep(puzzle, null)`), the square verdict is `explanation: null`, `selectTileRating` and `selectAnalysisOffer` return null | PASS |
| A26 | 23 | What a reflex question counts, and what *en danger* means, is in its verdict | i18n/fr.json:378, 384-385 | `"Chaque coup qui prend quelque chose compte, même un mauvais."`, `"On peut les prendre et rien ne les défend, ou une pièce moins chère peut les prendre."` | PASS |
| A27 | 24 | Only a right answer moves a mission | coach/mission.core.ts:125-135 | `event.outcome === 'recalled'` inside a `Set` of card ids | PASS |
| A28 | 24 | A card missed then found the same day counts once, when it is found | training/training-machine.utils.ts:145-146; review/review-machine.utils.ts, `answer` | `if (snapshot.isReturn) return { cardOutcome };` runs before `storeAnswer`, and the review machine has `if (isFirstAnswer) storeFirstAnswer(...)`. Failing case: miss `word:one`, find it when it returns in the same session. One event is stored, `missed`, and the mission stays at 0. Probe on the real machine and `projectMissions`: `"last":"recalled"`, one event `"outcome":"missed"`, `"doneCount":0`, expected 1. Before this branch the miss moved the mission, so a session with misses now ends with a mission he cannot finish in it | FAIL (blocking) |
| A29 | 24 | Points and flame do not change | coach/mission.core.ts | Only `countCardsRecalledToday` changed. No points or flame module is in the diff | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <137 changed files>` | exit 0, no output. `pnpm --filter @borso-app/borsouvertures run typecheck` also exits 0 | PASS |
| B02 | No type assertion, no `any` | `grep -nP '\bany\b'` and `as <Type>` over the changed files | Three hits, all prose in test titles or a doc comment | PASS |
| B03 | Standards checklist, 08: "a size in the page's flow is built on `svh`, never `dvh`" | read in full | `'flex flex-col items-center w-full h-dvh overflow-clip '` at components/atoms/BoardStage.tsx:11, and `100dvh` in `--stage-height` at line 18. `BoardStage` is in the flow, not a fixed overlay. The board width derives from it, so it follows Safari's toolbar where the panel limits the board. Introduced: this branch; Fix size: one file, or an exception written in the standard, since behaviour 6 asks for the exact screen height | FAIL (non-blocking) |
| B04 | Standards checklist, the other `reviewer` bullets | changed components, hooks, cores and `VOCABULARY.md` read | No other finding. The changed `VOCABULARY.md` entries match the code | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 02ed73d33930f5e55d70823266a20e104a928d8c --coverage --reporter=verbose` | 0, 87 files and 1029 tests, among them GamePage, OpenExplorer, IdeaPanel, DeckGame and mission.core | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures | `scripts/mutate-changed.sh 02ed73d33930f5e55d70823266a20e104a928d8c apps/borsouvertures` | 1. Score 99.95, threshold 100. One survivor at training/training-view.core.ts:150:7, `snapshot.stepOutcome === null` replaced by `false`. No test asks for the mark of a `squares` step that already has a found square and no outcome yet, such as `snap({ card: squaresCard, foundSquares: ['a3'] })`, which must be `null` | FAIL (blocking) |
| C04 | @borso-app/borsouvertures | Every `*.utils.ts` has a sibling test | A `find` over the workspace lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. No style is offered | `'offers no style, and every board, set of pieces and coach'` at components/organisms/TopBar.test.tsx:84; `expect(screen.queryByRole('group', { name: 'Look' })).toBeNull()` | PASS |
| D02 | 2. Another stored look keeps named board, pieces, coach and settings | `'keeps the board, the pieces, the coach and the settings of a device dressed in %s'` at state/persistedState.utils.test.ts:94; `toEqual(VALID_STATE)` | PASS |
| D03 | 2. The coach he had under another look is kept | `'gives a device that followed its look the board, the pieces and the coach of La Veillée'` at state/persistedState.utils.test.ts:101 asserts the opposite: `coachCharacter: 'flame'` for a device in Arcade | FAIL (blocking) |
| D04 | 3. Six boards, six sets, four coaches, *La Veillée* named twice | TopBar.test.tsx:90-93; `toEqual([6, 6, 4])`, `getAllByRole('radio', { name: 'Campfire' })).toHaveLength(2)` | PASS |
| D05 | 4. An arrow has the colour of the chosen board | `'walks through the moves, jumps to a blunder and opens its replay'` in components/organisms/GamePage.test.tsx:113-116; the polygon `fill` equals `getBoardAppearance('nord').theme.arrow` | PASS |
| D06 | 5. One arrow, the better move, and the text names his | GamePage.test.tsx:111-113; `getByText('You played 3... Nf6. Better: g6')`, `toEqual(['g7-g6'])` | PASS |
| D07 | 6. Nothing scrolls at the seven sizes, insets included | routed to /visual-validation | routed to /visual-validation |
| D08 | 7. The brand bar, tab bar and bands are gone from every board screen | routed to /visual-validation (a CSS `has-` rule hides them) | routed to /visual-validation |
| D09 | 7. Each board screen has a way out | OpenExplorer.test.tsx:77-78 (`'Back'` then `'train'`); DeckGame.test.tsx:244; routes/OpeningTrainerPage.test.tsx:116 and 122 (`'All lines'`, `'Leave the session'`); GamePage has the same `BoardStageHeader` | PASS |
| D10 | 8. Board width, the 15rem panel, one size for the session | routed to /visual-validation | routed to /visual-validation |
| D11 | 8. The panel is beside the board in landscape | routed to /visual-validation | routed to /visual-validation |
| D12 | 9. The verdict is in the panel and replaces the question | `'shows the right answer after a miss, stores it once and sums the session up'` in routes/OpeningTrainerPage.training.test.tsx:145-146; `closest('[data-board-stage-panel]')).not.toBeNull()`, `closest('[inert]')).not.toBeNull()` | PASS |
| D13 | 10. All answers visible, 44 px high | routed to /visual-validation | routed to /visual-validation |
| D14 | 11, 12. *Tout lire* opens the explanation and the source, and is absent otherwise | `'opens the whole explanation and its source in a sheet'`, OpeningTrainerPage.training.test.tsx:168; absence at line 147 | PASS |
| D15 | 11. The idea of a move opens in a sheet once cut | `'offers the whole idea only once its three lines cut it'`, components/molecules/IdeaPanel.test.tsx:26, 32 | PASS |
| D16 | 12. At most three lines of explanation | routed to /visual-validation | routed to /visual-validation |
| D17 | 13. Three moves, then the full list, and a tap plays and closes | `'shows the first three moves, and plays one of the whole list, which closes'`, components/organisms/OpenExplorer.test.tsx:62, 66, 68 | PASS |
| D18 | 13. Undo, restart and *Ajouter* | `'takes a move back and goes back to the start'` and `'adds a line to My lines...'`, routes/OpeningTrainerPage.explorer.test.tsx:74, 120 | PASS |
| D19 | 14. Steps, blunder jumps, state, progress, action, link | GamePage.test.tsx:71-72, 87-88, 97-125; `aria-valuenow')).toBe('25')`; `'from position %i, goes back to %s and on to %s'` in games/game-page.core.test.ts | PASS |
| D20 | 15. A name card shows its four names before the answer, and they leave after it | none on the screen. review/review-machine.utils.test.ts:636 checks the list of names and `isAnswerShown` alone. Red probe: swapping the two entries of `NAMES_BY_ANSWERED` (NameCardBody.tsx:58-59), which hides the names while he looks and shows the answer instead, left all 631 tests of routes, components, review and decks green | FAIL (blocking) |
| D21 | 15. The idea is shown after the answer of a name card | review/review-machine.utils.test.ts:624 gives the card an idea by hand (`{ ...NAME_CARD, idea: firstCard.idea }`), a state no shipped card reaches (A16) | FAIL (blocking) |
| D22 | 18. Coach and Train do not scroll at 375×667, and *C'est parti !* is visible | routed to /visual-validation | routed to /visual-validation |
| D23 | 16. A running game has no tabs, and *Quitter la partie* leaves it | components/organisms/DeckGame.test.tsx:242-244; `queryByRole('tab')).toBeNull()`, `querySelector('[data-board-stage]')).not.toBeNull()` | PASS |
| D24 | 17. The band on the coach, then on both summaries, and not beside the board | routes/OpeningTrainerPage.unavailable-store.test.tsx:59, 73, 79, 88, 91 | PASS |
| D25 | 19. The lists scroll | routed to /visual-validation | routed to /visual-validation |
| D26 | 20. A full sentence for a screen reader | `'speaks the long sentence of a prompt that has one'` in training/training-view.core.test.ts:348; OpeningTrainerPage.training.test.tsx:187-188 | PASS |
| D27 | 21. Three characters or fewer choose the display size | `'draws %s at the %s size'`, training/training-view.core.test.ts:361; `['a6', 'display']`, `['O-O', 'display']`, `['Fork', 'regular']` | PASS |
| D28 | 21. The display size as drawn | routed to /visual-validation | routed to /visual-validation |
| D29 | 22. The turn is said by one line | `'says only whose turn it is for a move with no question...'` and `'says whose turn it is beside a choice only when the position asks for it'`, training/training-view.core.test.ts:312, 328 | PASS |
| D30 | 22. The disc is drawn in the right colour | routed to /visual-validation | routed to /visual-validation |
| D31 | 23. The replaced texts | **structural:** static catalogue lines, listed in A25. `diffCatalogues` in i18n/i18n-parity.core.test.ts holds the two languages together | PASS |
| D32 | 23. No rating, and all games analysed, say nothing | ratings/progress-wording.core.test.ts:112 `toBeNull()`; games/game-list.core.test.ts:106 `toBeNull()` | PASS |
| D33 | 23. The square verdict says nothing | training/vision/square-cards.core.test.ts, `explanation: null` on the tap card and the name card | PASS |
| D34 | 24. A missed card does not move a mission | `'moves on a recalled card only, once when it was missed first'`, coach/mission.core.test.ts:203; `doneCount: 2` | PASS |
| D35 | 24. A card missed then found the same day counts when found | The same test hands `projectMissions` a `recalled` event after a `missed` one. No machine writes that pair within a session. OpeningTrainerPage.training.test.tsx:158 pins the contrary, one stored event after a miss then a find | FAIL (blocking) |
| D36 | 24. Points and flame unchanged | coach/coach-day.core.test.ts:79, 89, `goal` assertions unchanged by the diff | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep server state? | `git diff --name-status` lists no file under `api/` or `domain/`. The only stored state is the browser's own settings record | PASS |

## Blocking findings

- A03, D03 — A device in Arcade, Autocollants or Grenadine loses its coach to Braise, even when he picked that coach himself, and a test pins the loss. Map `coachCharacter: 'look'` through the stored `lookId`.
- A16, D21 — None of the 25 shipped name cards has an idea, so nothing takes the place of the four names. Either find an idea that exists for them, or change behaviour 15.
- A28, D35 — A card missed then found in the same session never moves its mission, because neither machine stores the second answer. A stored second event also reaches the scheduler, the ratings and the points, which behaviour 24 and *Out of scope* keep unchanged.
- C03 — One mutant survives at training/training-view.core.ts:150, and CI refuses a score under 100.
- D20 — No test shows a name card on the screen. Hiding the four names during the question keeps the suite green.

## Non-blocking findings

- A13 — The notice of *Ajouter* takes the place of the three candidate moves until the next move.
- A21 — *Regarde le coup* still tells him to look, in deck reviews and trap cards.
- B03 — `BoardStage` is sized on `dvh` in the page's flow, against standard 08.

## Notes

- `apps/borsouvertures/DESIGN.md` line 137 still says that a Wikipedia credit shows beside every excerpt, with a short link on a phone. `IdeaPanel` now shows the credit only in the sheet. Is the sheet enough for the CC BY-SA attribution? If so, the line needs the new rule.
- Behaviour 13 names *Tous les coups (n)* without a condition. The code hides it when the book knows three moves or fewer, which agrees with behaviour 11. The spec could say so.
- Behaviour 11 says a sheet covers the screen. `Modal`, unchanged here, stops at `88dvh`. Is that what he means?
- The probes ran in the validator's worktree and were removed or restored.

## Verdict: FAIL
