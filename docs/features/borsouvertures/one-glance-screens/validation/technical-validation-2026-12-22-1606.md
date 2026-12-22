# Technical validation — Every board screen fits in one glance

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/intelligent-clarke-sdhghf
- Base: 51cd90114c3d8c807742a9ebe86cce829a753ee9
- Run at: 2026-12-22T16:13:04+00:00
- Round: 1
- Reviewed: 176f3aff9298e7b9f805d5b5f502a3c6706da8b0
- Touched workspaces: @borso-app/borsouvertures

Paths are relative to `apps/borsouvertures/site/src/` unless they start at the root. The base is the SHA the 12:47 report reviewed, so A and D hold a row for each behaviour this diff amends or touches: 6, 8, 10, 11, 14, 17, 18, 20 and 22. The others were validated at the base and no file that carries them changed here.

The range holds two merges. `8001d23fa` brings `main` (#554: hooks, knowledge, dantotsus), which is not reviewed as part of this feature; the mutation run still graded its four gated files. `0a0723e67` brings `claude/name-every-opening`, which has its own spec and reports. Its merge resolution is new code, so rows A08 to A12 and D08 to D12 check it against [that spec](../../name-every-opening/spec/spec.md).

10 use cases routed to /visual-validation; out of scope for this report. They are the D rows marked so.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | none | spec amended after the last report; files taken from the diff | `docs/features/borsouvertures/one-glance-screens/spec/spec.md` | Behaviours 6, 14, 18 and 22, and one evidence line | PASS |
| A02 | 6 | A board screen is as high as the screen, and reads the height between the insets | components/atoms/BoardStage.tsx:11; styles/tokens.css:3-11 | `h-svh overflow-clip [container-type:size]`, padded by the four insets, and `@container (max-height: 45rem)`, which reads the box inside that padding | PASS |
| A03 | 11 | The sheet opens over the board screen | components/atoms/Modal.tsx:33, 58 | `return createPortal(<dialog ref={openAsModalDialog} …>, document.body)` | PASS |
| A04 | 14 | The link to the site is in the header, as the site's name | components/molecules/GameHeader.tsx:36 | `<ExternalLink href={game.url} label={t(SITE_KEY_BY_SITE[game.site])} />`. `games.page.site-link` is gone from both catalogues | PASS |
| A05 | 17, 18 | A warning band is on the coach and takes its own room above the scene | components/organisms/CoachScreen.tsx:53; components/molecules/CoachScene.tsx:54 | `band={<Banner />}`, then `<div className="relative z-1 w-full max-w-xl mx-auto px-4">{band}</div>` in the flow. The paused sync band stays at components/organisms/TrainerShell.tsx:62 | PASS |
| A06 | 18 | The coach reads the height between the insets too | components/organisms/TrainerShell.tsx:20-21 | `[@media(min-height:45rem)]:has-[[data-coach-scene]]:[container-type:size]` on the element that carries the insets. Under 45rem the media half of `short` already applies | PASS |
| A07 | 22 | At most 720 px between the insets, a question with a prompt and answers keeps the disc alone, and the words are still heard | components/atoms/TrainingTurnLine.tsx:20; components/organisms/TrainingAskedCard.tsx:120 | `true: 'short:sr-only'` with `isDiscEnoughWhenShort={step.kind === 'choice'}`; 45rem is 720 px. `ChoiceStep.prompt` is a non-null `TextRef`, so each choice has a prompt | PASS |
| A08 | name-every-opening 1, 2 | Games, ratings and the coach read one index of all the names | games/game-openings.setup.ts:23; ratings/opening-index.setup.ts:6-9 | `buildOpeningIndex([...openings, ...untrainedOpenings])`, and `true: readFullIndexRequest` | PASS |
| A09 | name-every-opening 3, 4 | A name already right stays, and every first move has one | openings-lookup/opening-lookup.core.ts:27-34 | `isMoreExact = known === undefined \|\| line.name.length > known.lineName.length`. D08 and D09 hold it on the shipped data | PASS |
| A10 | name-every-opening 5 | The names are part of the installed app | built `sw.js` | A `vite build` emits `untrained-openings-BURLC3Xb.js`, and `sw.js` names it in its precache list | PASS |
| A11 | name-every-opening 6 | A separate download, and the trained names when it fails | games/game-openings.setup.ts:8-16 | `await import('@/openings/untrained-openings.json')`; on failure `reportTaggedError(error, { source: 'untrained-openings' })` and `return []` | PASS |
| A12 | name-every-opening 7 | The panel writes the whole name, uncut | components/atoms/GameOpeningName.tsx:14-18; components/organisms/GamePage.tsx:221 | `{name ?? t('games.row.no-opening')}` with no `truncate` and no `line-clamp` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 50 changed .ts and .tsx files>` | exit 0, no output. `pnpm --filter @borso-app/borsouvertures run typecheck` exits 0 | PASS |
| B02 | No type assertion, no `any` | `grep -nP` over the same files | Five hits: four in test titles or strings, and `expect.any(Error)` at games/game-openings.setup.test.ts:16 | PASS |
| B03 | Standard 05, *The atom*: "no component children, and no domain knowledge", and the blueprint the file names, `atom-plain`: "knows no domain type" | read in full | `game: PlayedGame;` and `use(readOpeningIndexRequest())` at components/atoms/GameOpeningName.tsx:8, 14, under `// @FollowsBlueprint atom-plain`. The atom takes a domain record and loads the index of openings. Introduced: this branch (`0a0723e67`, which replaced the molecule `GameSourceRow`); Fix size: one file and its call site | FAIL (non-blocking) |
| B04 | Documents match the code | read in full | `The \`short\` variant tightens Coach under 740 px of height` at apps/borsouvertures/DESIGN.md:37. The variant is now 45rem, 720 px, measured between the insets (styles/tokens.css:3-11), and it also tightens board screens. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist, the other `reviewer` bullets | the changed source files and `VOCABULARY.md` read in full | No finding. Sizes in the flow use `svh`; the only `dvh` is on the `Modal` sheet. *Opening index* and *Replayed line* match the code | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/borsouvertures | `pnpm --filter @borso-app/borsouvertures exec vitest run --project core --changed 51cd90114c3d8c807742a9ebe86cce829a753ee9 --coverage --reporter=verbose` | 0, 51 files and 350 tests, among them Modal, GamePage, TopBar, tokens, opening-lookup.core and game-openings.setup. Coverage 100 % | PASS |
| C02 | @borso-app/borsouvertures | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/borsouvertures and tooling | `scripts/mutate-changed.sh 51cd90114c3d8c807742a9ebe86cce829a753ee9` | 0. Score 100.00 in both runs, 243 and 112 killed, 0 survived | PASS |
| C04 | @borso-app/borsouvertures | Every `*.utils.ts` has a sibling test | A `find` over the workspace lists none without one | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6. Nothing scrolls at the seven sizes, insets included | layout | routed to /visual-validation |
| D02 | 6. Nothing scrolls at 375×647, 375×762, 402×812 and 440×894, with the top inset at 0 and counted | layout | routed to /visual-validation |
| D03 | 8. The board keeps its width rule and the panel at least 15rem | layout | routed to /visual-validation |
| D04 | 10. All answers visible, each at least 44 px high, in the compact list | layout | routed to /visual-validation |
| D05 | 11. A sheet takes nothing from the surface that opens it | `'is drawn outside the surface that opens it, so it takes none of its colours'` at components/atoms/Modal.test.tsx:41; `expect(screen.getByRole('region', { name: 'Verdict' }).textContent).toBe('')` at line 49 | PASS |
| D06 | 14. The link to the site is kept, as the site's name | `'asks for the analysis of the game, shows it running, stops it and retries it'` in components/organisms/GamePage.test.tsx; `getByRole('link', { name: 'Chess.com' }).getAttribute('href')).toBe(` at line 76 | PASS |
| D07 | 14. The name of the site and the opponent fit in the header, and a long opening name leaves the panel whole | layout | routed to /visual-validation |
| D08 | name-every-opening 1, 3 | `'names the game %s a %s'` and `'leaves every name the trained openings give'` at openings-lookup/opening-lookup.core.test.ts:117, 135; `.toBe(openingName)` at line 126 and `expect(renamed).toEqual([])` at line 141 | PASS |
| D09 | name-every-opening 4 | `'names a game from any first move'` at opening-lookup.core.test.ts:144; `expect(unnamed).toEqual([])` | PASS |
| D10 | name-every-opening 2. A row per opening | `'names the opening of a game imported while the screen is open'` in ratings/opening-progress.hook.test.tsx; `toEqual(['Zukertort Opening'])` at line 41 | PASS |
| D11 | name-every-opening 6. The file cannot load | `'still names the trained openings when the other names cannot load, and reports it'` at games/game-openings.setup.test.ts:12; `expect(openingByPositionKey.size).toBe(2313)` and `toHaveBeenCalledExactlyOnceWith(expect.any(Error), { source: 'untrained-openings' })` | PASS |
| D12 | name-every-opening 7. The whole name on the page of a game | `'writes the whole name of an opening the app does not train'` in components/organisms/GamePage.test.tsx; `queryByText('Grünfeld Defense: Exchange Variation')).not.toBeNull()` at line 134 | PASS |
| D13 | 17. The band that says progress is not kept is on the coach and the summary, not on a board screen | `'says progress will not be kept, reports the failed operation, and still reviews'` in routes/OpeningTrainerPage.unavailable-store.test.tsx; `toBe('This browser cannot keep your progress.')` at line 60, `queryByText(/cannot keep your progress/)).toBeNull()` at line 73, `getByText` at line 79 | PASS |
| D14 | 18. Coach and train do not scroll at 375×667, *C'est parti !* whole | layout | routed to /visual-validation |
| D15 | 18. A band is wholly readable and moves nothing off the screen | layout | routed to /visual-validation |
| D16 | 18. The same at the four heights of an installed iPhone app | layout | routed to /visual-validation |
| D17 | 20, 23. The bands are short and say nothing twice | `'says the session expired after a 401 and opens the sign-in form in the settings sheet'` in components/organisms/TopBar.test.tsx; `toBe('Session expired.Sign in')` at line 205 | PASS |
| D18 | 22. The disc stands alone up to 720 px between the insets, the words come back above | layout | routed to /visual-validation |
| D19 | 22. A screen reader still hears the words | **structural:** `short:sr-only` at components/atoms/TrainingTurnLine.tsx:20 clips the words and keeps them in the accessibility tree. The built CSS has the rule under `@media(max-height:45rem)` and `@container (max-height:45rem)`, with no `display:none` | PASS |
| D20 | Long prompts take the height of their text and meet neither the board nor the answers | layout | routed to /visual-validation |
| D21 | A class that names a removed token fails a gate | `'reads none that nothing defines'` at styles/tokens.test.ts:81; `expect(reads.filter(({ name }) => !known.has(name))).toEqual([])`. Red probe: putting `h-(--progress-height)` back in `GameProgressBar` fails it | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none on the server | Does the diff write to a database or keep server state? | `git diff <base>...HEAD --stat -- '*.service.ts' '*.repository.ts' '*.controller.ts' apps/borsouvertures/api apps/borsouvertures/domain` prints nothing. The one module-level state, `indexRequest` at games/game-openings.setup.ts:6, is a browser cache of a shipped file | PASS |

## Blocking findings

None.

## Non-blocking findings

- B03 — `GameOpeningName` sits in `atoms/` and claims `atom-plain`, yet takes a `PlayedGame` and loads the openings.
- B04 — `DESIGN.md:37` still says the `short` variant starts under 740 px of height.

## Notes

- The layout claims are the heart of this diff and no test here can fail on them. This PASS says nothing about D01 to D04, D07, D14 to D16, D18 and D20.
- Commit `3ed7c5e36` dismisses finding E02 of the 12:47 report because "the app is installed and runs in one window". The second half of its reason, that two windows cost only a find of the day, matches `keepReturnFind` (state/appState.ts:100). The first half is about how the operator uses the app, and nothing in the repository shows it.
- The spec does not name the shorter band texts (`sync-paused`, `session-expired`, `progress-not-kept`). Behaviour 23 covers them only by its general rule, so the spec is incomplete there.
- The red probe was reverted, the build went to the scratchpad, and `git status --short` was empty before this report was written.

## Verdict: PASS
