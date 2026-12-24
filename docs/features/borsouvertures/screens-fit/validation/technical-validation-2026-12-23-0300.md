# Technical validation — Every Borsouvertures screen fits, and says less

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design
- Branch: claude/serene-ptolemy-trx06m
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T03:22:07+00:00
- Round: 1
- Reviewed: 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10
- Touched workspaces: @borso-app/borsouvertures, and the repository's `scripts/hooks/checks/screen-fits.core.ts` for behaviour 16

17 claims routed to /visual-validation; they carry a D row and no verdict here. The files come from the diff. The wide events under `apps/borsouvertures/api` belong to another report, as the brief says: their tests, lint and mutation runs are counted in B and C because the commands cover them, and their design is not reviewed. Paths are relative to `apps/borsouvertures/site/src/` unless they start with `apps/`, `scripts/` or `docs/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | Progress has four tabs, *Level* last, and opens on *Openings* | components/organisms/ProgressScreen.tsx:19-24 | `'openings', 'skills', 'memory', 'level'` and `useState<ProgressSection>('openings')` | PASS |
| A02 | 1 | The first row of the list is *All openings*, with the three figures and the caption | components/organisms/ProgressOpenings.tsx:127 | `<AllOpeningsRow progress={progress} hasGames={hasGames} />` as the first child of the `<ul>` | PASS |
| A03 | 1 | With no game, that row holds the invitation | components/organisms/ProgressOpenings.tsx:66-67 | `true: EdgeCaption, false: NoGames` | PASS |
| A04 | 1 | *Show all* stays at the end of the list | components/organisms/ProgressOpenings.tsx:134 | `{canShowMore ? ( <Button …` after the `Card` | PASS |
| A05 | 2 | *Level* holds the level, the points and the streak | components/organisms/ProgressScreen.tsx:71-72 | `<ProgressLevel total={total} level={level} streakDays={statistics.streakDays} />` | PASS |
| A06 | 3 | The skills list is alone, without its caption | components/organisms/ProgressSkills.tsx:13-14 | `<Card><ul className="flex flex-col">`, and the caption paragraph is removed | PASS |
| A07 | 4 | A drop-down of three measures over one list of decks, both captions gone | components/organisms/ProgressMemory.tsx:63-73 | `options={MEMORY_MEASURES.map(…)}`, `<ul aria-label={t(LABEL_KEY_BY_MEMORY_MEASURE[measure])}` | PASS |
| A08 | 5 | Decks splits into *Today* and *Decks*, and opens on *Today* | components/organisms/DecksScreen.tsx:39, 52-59 | `useState<DecksSection>('today')`; `NewCardsPerDaySelect` in *today*, `<ul>` of decks in *decks* | PASS |
| A09 | 6 | The lines are one list | components/organisms/DeckPage.tsx:147 | `<ul className="flex flex-col">` with one `<li key={line.name}>` per line | PASS |
| A10 | 7 | *Look*, *Pieces* and *General* hold the controls the spec names | components/organisms/SettingsSheet.tsx:52, 114, 118 | `<CoachPicker /> <BoardPicker />`, `<PiecePicker />`, `<GeneralSettings …/>` | PASS |
| A11 | 8 | Signing in replaces *General*, and the session-expired band opens it directly | components/organisms/SettingsSheet.tsx:99, 125; components/organisms/TopBar.tsx:39 | `{isSignInOpen ? <SignInScreen …/> : <GeneralSettings …/>}`, `setSettingsEntry('sign-in')` | PASS |
| A12 | 9 | A switch shows one site and one form | components/organisms/GamesScreen.tsx:194-201 | `<SiteImport key={importedSite} site={importedSite} games={games} />` | PASS |
| A13 | 10 | The welcome is one short line above the same switch and form | components/organisms/GamesScreen.tsx:186 | `<p className="text-lg leading-snug">{t('games.welcome')}</p>` | PASS |
| A14 | 11 | The sheet of moves is one list and keeps its headings | components/molecules/ExplorerMovesSheet.tsx:46 | `<ul aria-label={title}…>`, `{openedLevel === null ? null : <GroupTitle level={openedLevel} />}` | PASS |
| A15 | 12 | The digests open in a sheet marked `data-text-viewer` | components/organisms/CreditsScreen.tsx:90; components/atoms/Modal.tsx:44 | `isTextViewer`, `data-text-viewer={isTextViewer ? '' : undefined}` | PASS |
| A16 | 13 | The five artwork credits are one list | components/organisms/CreditsScreen.tsx:145 | `<ul aria-label={t('looks.credits.section')}` | PASS |
| A17 | 14 | The gaps tighten through `short:`, at 720 px high or less | components/organisms/CreditsScreen.tsx:109; styles/tokens.css:3 | `gap-4 short:gap-2 short:[&_section]:gap-2`; `@media (max-height: 45rem)` | PASS |
| A18 | 15 | Two tabs once a card is missed, none otherwise, and *Done* and *Again* on both | components/molecules/TrainingSummary.tsx:159, 202 | `{hasMissed ? (…) : (resultFigures)}`, with `<ActionBar>` outside the panels | PASS |
| A19 | 16 | The scan counts the full height of a list that draws only its visible rows | scripts/hooks/checks/screen-fits.core.ts:26 | `Number(row.getAttribute('aria-setsize')) > list.children.length` then `return list.getBoundingClientRect()[axis.length]` | PASS |
| A20 | 17 | Each text reads as the table writes it, in both languages | i18n/en.json, i18n/fr.json | A script compared the 73 rows of the table with both catalogues: 0 difference | PASS |
| A21 | 17 | Every figure and placeholder is kept | i18n/en.json, i18n/fr.json | A script compared the placeholders of the 71 English and 73 French changed texts with the base: 0 difference | PASS |
| A22 | 17 | The three captions are deleted | i18n/en.json, i18n/fr.json | `progress.skills.caption`, `stats.retention.caption` and `stats.accuracy.caption` are the only keys gone, in both | PASS |
| A23 | 17 | `DESIGN.md` describes the sheet, the credits and the fold rule | apps/borsouvertures/DESIGN.md:35, 36, 133, 137 | "opens a bottom sheet (`Modal`) with three tabs, and none of them scrolls" | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed .ts and .tsx of the app, and screen-fits.core>` | exit 0, nothing printed | PASS |
| B02 | No `any`, no assertion beyond `as const` and `as unknown` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\|unknown)\w'` on the changed files | Matches are English words in test titles and messages, one `import * as schema`, and one `expect.any(Number)` | PASS |
| B03 | Types | `pnpm --filter @borso-app/borsouvertures run typecheck` | no error printed | PASS |
| B04 | Standards checklist, `docs/standards/05-frontend-architecture.md`: "no new page subtitle, field hint or button label explains the interface", and the variant, preview and boolean bullets | The changed site source files read against the `reviewer` bullets | The new visible texts are tab names, a row title, a button and a close label. `isTextViewer` is the only new boolean on `Modal` | PASS |
| B05 | CLAUDE.md, visible text "in each locale" | Meaning of the new keys compared across locales | `"site": "Site à importer"` at i18n/fr.json:766 says "site to import", where i18n/en.json:766 says "Site to import from". A French screen reader announces the switch as importing a site. Introduced: this branch. Fix size: one line | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --coverage --reporter=verbose` | 1, then 0 | PASS on the second run, 40 files and 295 tests, coverage 100 %. The first run had one timeout, see Notes |
| C02 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures run test:e2e --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --reporter=verbose` | 0 | PASS, 7 files and 34 tests |
| C03 | repository scripts | `pnpm exec vitest run scripts/hooks/checks/screen-fits.core.test.ts --reporter=verbose` | 0 | PASS, 10 tests |
| C04 | @borso-app/borsouvertures | `scripts/mutate-changed.sh 95a0b8cc788213457d6e43ba4cf61ee678ee83bc apps/borsouvertures` | 0 | PASS, 414 mutants, 0 survived, 4 timed out |
| C05 | @borso-app/borsouvertures | Every `*.utils.ts` has a sibling test (`find`, test helpers left out) | 0 missing | PASS |

The feature's own test files ran in C01: `TrainingSummary.test.tsx`, `TopBar.test.tsx`, `GamesScreen.test.tsx`, `DeckGame.test.tsx`, `OpenExplorer.test.tsx`, `memory-measure.core.test.ts`, `explorer.core.test.ts`, `i18n-parity.core.test.ts`, `coach-wording.core.test.ts` and the `OpeningTrainerPage.*.test.tsx` files.

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. Four tabs, in order, opened on *Openings* | "opens Progress from the tab bar, with the level, the points and the streak" at routes/OpeningTrainerPage.stats.test.tsx:46; `getAllByRole('tab').map(…)).toEqual(['Openings', 'Skills', 'Memory', 'Level'])` | PASS |
| D02 | 1. First row *All openings*, with its figures and caption | "gives the points of the harder cards…" at routes/OpeningTrainerPage.coach.test.tsx:151; line 192 `toMatch(/^All openings.*Last 20 games.*In games, \+50 means…/)` | PASS |
| D03 | 1. *Show all* stays at the end of the list | (none found). Failing case: a reader with 64 games over more than five openings. With `canShowMore` forced to `false` in `ProgressOpenings.tsx`, he sees five openings and no button for the others, and the 461 tests of `site/src/routes`, `site/src/components` and `site/src/ratings` still pass | FAIL (blocking) |
| D04 | 1. With no game, the first row holds the invitation | routes/OpeningTrainerPage.stats.test.tsx:64 `within(everyOpening).getByRole('button', { name: 'Add my games' })` | PASS |
| D05 | 1. Only the list scrolls, and nothing scrolls with no game | routed to /visual-validation | routed |
| D06 | 2. *Level* shows the level, the points to the next one, the points in all and the streak | routes/OpeningTrainerPage.stats.test.tsx:66-71; `getByText('50 points to the next level')`, `readCount('Points in all')).toBe('10')`, `readCount('Streak')).toBe('0 days')` | PASS |
| D07 | 2. Nothing scrolls | routed to /visual-validation | routed |
| D08 | 3. The list of skills is alone, without a caption | **structural:** the component returns only `<Card><ul>` (components/organisms/ProgressSkills.tsx:13-14) and the caption key no longer exists | PASS |
| D09 | 4. One list shows the chosen measure, out of three | "shows one measure of memory at a time…" at routes/OpeningTrainerPage.stats.test.tsx:74; lines 83 and 97 `queryByText('100% · due reviews recalled: 1/1')).toBeNull()`, `queryByText('This week')).toBeNull()` | PASS |
| D10 | 4. Both captions go | **structural:** both keys are deleted from the two catalogues, see A22 | PASS |
| D11 | 5. *Today* holds the counts, *Start* and *New cards per day*, without the deck list | "opens the decks on the daily review, alone…" at routes/OpeningTrainerPage.test.tsx:68; `queryByRole('heading', { name: 'Opening decks' })).toBeNull()`; line 85 finds the combobox before any tab is tapped | PASS |
| D12 | 5. The short line when nothing is left | routes/OpeningTrainerPage.test.tsx:244 `getByText('Nothing left for today. Open a deck to review it ahead.')` | PASS |
| D13 | 5. *Decks* holds one list | routes/OpeningTrainerPage.test.tsx:77-78 `decks.getByRole('list').children).toHaveLength(…)`, `queryByRole('button', { name: 'Start' })).toBeNull()` | PASS |
| D14 | 5. *Today* does not scroll, with or without a band | routed to /visual-validation | routed |
| D15 | 5. Only the deck list scrolls | routed to /visual-validation | routed |
| D16 | 6. The lines are one list | routes/OpeningTrainerPage.test.tsx:102 `lines.getAllByRole('listitem')).toHaveLength(lines.getAllByRole('button').length)` | PASS |
| D17 | 6. The lines look the same | routed to /visual-validation | routed |
| D18 | 7. Each tab holds its controls, with their names, and one tab shows at a time | "offers no style, and every board, set of pieces and coach" and "shows one section of the settings at a time…" at components/organisms/TopBar.test.tsx:85, 97; lines 91-109 | PASS |
| D19 | 7. No tab scrolls | routed to /visual-validation | routed |
| D20 | 8. *Sign in* replaces *General* | components/organisms/TopBar.test.tsx:110-113 `queryByRole('combobox', { name: 'Stockfish strength' })).toBeNull()` | PASS |
| D21 | 8. *Close* leads back to the tab | "closes the form without signing in" at components/organisms/TopBar.test.tsx:189; line 195 `getAttribute('aria-selected')).toBe('true')` | PASS |
| D22 | 8. The session-expired band opens this view directly | "says the session expired after a 401…" at components/organisms/TopBar.test.tsx:222; line 229 | PASS |
| D23 | 8. A refusal fits | routed to /visual-validation | routed |
| D24 | 9. A switch shows one site and one form | "welcomes, keeps the name once typed…" at components/organisms/GamesScreen.test.tsx:91; `queryByLabelText('Your name on Chess.com')).toBeNull()` after the switch | PASS |
| D25 | 9. An import goes on when the other site is shown | "goes on importing while the other site is shown" at components/organisms/GamesScreen.test.tsx:150; `expect(stopGameImport).not.toHaveBeenCalled()` | PASS |
| D26 | 9. The form fits idle, reading and after any failure | routed to /visual-validation | routed |
| D27 | 10. The welcome stands above the same form | components/organisms/GamesScreen.test.tsx:91; `getByText(/^Show me your games/)` | PASS |
| D28 | 11. The sheet is one list and keeps its headings | "shows the first three moves, and plays one of the whole list…" in components/organisms/OpenExplorer.test.tsx; `sheet.getByRole('list').children).toHaveLength(4)`; the group order by `listSheetRows` in explorer/explorer.core.test.ts | PASS |
| D29 | 11. The sheet looks the same | routed to /visual-validation | routed |
| D30 | 12. The digests open in a text viewer, and leave the page | "names its sources on Credits…" at routes/OpeningTrainerPage.test.tsx:160; line 177 `closest('[data-text-viewer]')).not.toBeNull()`, after `queryByText(digest)).toBeNull()` | PASS |
| D31 | 12. The page fits, with a band too | routed to /visual-validation | routed |
| D32 | 13. Five credits in one list | routes/OpeningTrainerPage.test.tsx:182 `artwork.getAllByRole('listitem')).toHaveLength(5)` | PASS |
| D33 | 13. Only that list scrolls | routed to /visual-validation | routed |
| D34 | 14. The page fits at 375 x 667 with a band | routed to /visual-validation | routed |
| D35 | 15. No tab when nothing is missed | "has no tab when nothing was missed" at components/molecules/TrainingSummary.test.tsx:44; `queryByRole('tablist')).toBeNull()` | PASS |
| D36 | 15. Opens on *Result*, with the missed cards alone under the second tab | "opens on the result, and keeps the missed cards alone…" at components/molecules/TrainingSummary.test.tsx:51; `getAllByRole('listitem')).toHaveLength(2)`, `queryByRole('progressbar')).toBeNull()` | PASS |
| D37 | 15. *Done* and *Again* on both tabs | **structural:** `<ActionBar>` stands outside both panels (components/molecules/TrainingSummary.tsx:202); the same test reads both buttons on the second tab | PASS |
| D38 | 15. *Result* does not scroll | routed to /visual-validation | routed |
| D39 | 15. Only the list of missed cards scrolls | routed to /visual-validation | routed |
| D40 | 15. The two buttons stay at the bottom | routed to /visual-validation | routed |
| D41 | 16. The scan counts the full height of a windowed list | "counts the full height of a list that draws only its visible rows" in scripts/hooks/checks/screen-fits.core.test.ts; `toEqual([])` for 2 rows drawn of 64 | PASS |
| D42 | 16. The scan is silent on the real Games list | routed to /visual-validation | routed |
| D43 | 17. Every wording is at most 80 characters by the gate's measure | "hold 80 characters at most in %s, the licence texts aside" in i18n/i18n-parity.core.test.ts; `expect(longKeys).toEqual([])` | PASS |
| D44 | 17. Each text reads as written | **structural:** constants of the catalogue, compared with the table in A20 | PASS |
| D45 | 17. The texts read well in place, on the first row and on a blunder | routed to /visual-validation | routed |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added by this feature | Database writes and module state | The added lines of `git diff <base>...HEAD -- apps/borsouvertures` hold no `insert(`, `update(`, `delete(`, `onConflict` or `transaction(`, and no module-level `let`, `Map` or `Set`. The new state is `useState`, such as `useState<GameSite>('chesscom')` in GamesScreen.tsx. The API services gain only `addWideEventFields` calls and named intermediate results | PASS |

## Blocking findings

- D03 — No test shows *Show all* at the end of the opening list. Removing the button leaves every site test green.

## Non-blocking findings

- B05 — The French name of the import switch says "site to import" instead of "site to import from".

## Notes

- C01: the first run failed on `scripts/puzzles/shipped-puzzles.audit.test.ts:75`, "counts the checks, the captures and the pieces in danger right", with a timeout at 30,000 ms. The load average was near 20 on 4 cores when measured minutes later. The same command then passed, that test taking 26,522 ms, and alone without coverage it took 3,728 ms. The file runs here because it imports the two catalogues. Is a margin that thin under coverage safe in CI?
- The line *No opening with that name.*, now a row of the opening list, has no test either. The probe of D03 removed it too and no test failed. The spec does not name it, so it is not a finding. One test with more than five openings and a search could hold both.
- A deck's back button opens the decks screen on *Today*, so a reader who browses several decks taps *Decks* again each time. The spec asks for *Today* on opening and does not say what a return shows. Is that wanted?
- The import section always opens on Chess.com, so a reader who comes back during a Lichess import must switch to see it. The spec does not say which site shows first.
- `i18n-parity.core.test.ts` writes again the 80 characters, the placeholder pattern and the `credits.` exemption that `scripts/pr/copy-length.core.ts` holds. Should one read the other?

## Verdict: FAIL
