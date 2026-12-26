# Technical validation — Every screen fits in Safari on a small phone

- Spec: [`../../screens-fit-safari/spec/spec.md`](../../screens-fit-safari/spec/spec.md)
- Plan: none
- Branch: claude/lessons-from-pr-595
- Base: c265076f38d5cf99975e37e27890570bfd7ebf94
- Run at: 2026-12-26T19:25:00Z
- Round: 1
- Reviewed: 35fdc8d669f0de2df9ce1a29526d6c3d88cc7721
- Touched workspaces: @borso-app/pragma, @borso-app/borsouvertures, @borso-app/last-loop-lepin, @borso-app/skull-king, @borso-app/talos, borso-fr (one test file)

Scope: the code of PR 595 written after its last code review (`c265076f3`), up to `45d692e28`. It is the non-merge commits under `apps/`, judged as they stand at HEAD, and the hand resolutions of the merges `ff04440b5`, `52be12247` and `d7fe90e20`. The three other merges of the range resolved nothing by hand under `apps/`. Every other row of the spec stands in the earlier reports of the feature.

Borsouvertures changed twice. `d9adcd4ad` was undone by `b0f144c72`, so only `1fcbf4cad`, `fa465af99` and the merge resolution count.

7 use cases routed to /visual-validation; out of scope for this report. They are the altitudes left of the elevation curve, the two lines of the Wikipedia credits, the title beside the tabs of the games, the place of the opening name in a game, the 200 ms glide of the fold, the accent of the home title, and the height of the song page with source tracks.

The code does what the spec says, but for A12 and A13, which are harmless. The blocking rows are claims of the spec that no test holds. Each was shown by breaking the shipped line and watching the related core tests stay green. The broken file was restored each time.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Pragma | Scrolling the line-up folds the header to the title and the tabs, which come back at the top | apps/pragma/site/src/components/molecules/header-fold.core.ts:18 | `if (isFolded) return scrolledPx > 0;`. In Chromium on the local app the header goes from 233 to 109 px at 375x667, 375x540, 320x568 and 390x844, and back to 233 at the top | PASS |
| A02 | Pragma | A line-up too short to stay scrolled once folded never folds | apps/pragma/site/src/components/molecules/header-fold.core.ts:21 | `const isStillScrolledOnceFolded = scrollRoomPx > foldGivesPx + FOLD_AFTER_PX;`. The height it computes equals the height given (124 px). Wheel scrolls over line-ups of 10 to 24 songs, at three sizes, gave one fold and one unfold each, never a flicker | PASS |
| A03 | Pragma | A phone on its side, folded or not, keeps its header whole, and it leaves with the page | apps/pragma/site/src/styles/tokens.css:60, header-fold.adapter.ts:42 | `@media (width < 40rem) and (orientation: portrait)`. Folded at 375x667 then turned to 667x375, the header is 241 px, `position: absolute`, and at -200 px once the page scrolled 200 | PASS |
| A04 | Pragma | The count of songs missing from Spotify shows on "Morceaux" only | apps/pragma/site/src/routes/setlists/SetlistEditorPage.tsx:141 | `viewChoice.view === 'songs' ? spotifyPlaylist : null` | PASS |
| A05 | Pragma | On a phone a notice takes the place of the number of songs and of the button | apps/pragma/site/src/routes/setlists/SetlistEditorPage.tsx:175 | `<span className={notice === null ? undefined : 'max-sm:hidden'}>` and `isHiddenOnPhone={notice !== null}` | PASS |
| A06 | Pragma | The install offer waits while the phone is offline | apps/pragma/site/src/components/organisms/InstallOffer.tsx:54 | `{isOnline ? ( <InstallBanner` | PASS |
| A07 | Pragma | An unknown address leads home | apps/pragma/site/src/App.tsx:89 | `<Route path="*" element={<Navigate to="/app" replace />} />` | PASS |
| A08 | Pragma | The buttons over the stage are light on dark, the pressed ones dark on light | apps/pragma/site/src/components/atoms/chip.variants.ts:21 | `bg-stage-scrim text-stage-ink` and `aria-pressed:bg-stage-ink aria-pressed:text-stage-bg` | PASS |
| A09 | Pragma | A name past 48 characters is cut in a list, on a computer too, and stays whole in a title | apps/pragma/site/src/components/atoms/RecordName.tsx:43 | `namesInSentence.some(hasExtremeName) && extremeLinesClass[keptLines]`, with `title={name}` | PASS |
| A10 | Pragma | Under a banner on a low phone, a song with source tracks shows its back arrow beside a smaller cover, without the page name | apps/pragma/site/src/components/organisms/SongDetailHeader.tsx:42 | `isBackBesideCover={hasSourceTracks}` and `low-phone-with-strip:size-11` | PASS |
| A11 | Behaviour 3 | Nothing is cut: a long song name wraps in the rounds of the audience vote | apps/pragma/site/src/components/organisms/VotingRoundPanel.tsx:143 | `min-w-0 text-meta text-ink text-right break-words` | PASS |
| A12 | Pragma | "the back link, the number of songs and the vote come back once the list is at its top" | apps/pragma/site/src/routes/setlists/SetlistEditorPage.tsx:99 | At 375x667, scroll the line-up 100 px, then tap the tab "Lineup" already chosen. The header opens to 233 px over a list still at 100 px, and the next 4 px of scroll fold it again. `showView` calls `headerFold.unfold()` whatever tab was tapped | FAIL (non-blocking) |
| A13 | Pragma | A notice takes the place of the number of songs "for the 5 seconds it shows" | apps/pragma/site/src/lib/copy-text.hook.ts:4 | Copy the order on a phone: the notice is one of the two of this page and shows 2 s, `const COPY_FEEDBACK_MS = 2000;`. Only the Spotify one lasts 5 s. The constant is older than the branch, so the sentence of the spec is what is wrong | FAIL (non-blocking) |
| A14 | Skull King | In the results the ability cards stand beside the bonuses | apps/skull-king/site/src/components/organisms/ResultCard.tsx:98 | `placement={isMissed ? 'beforeTricksWhenShort' : 'besideBonuses'}` | PASS |
| A15 | Skull King | The six bonus cards are 44 px wide in place of 48 | apps/skull-king/site/src/components/atoms/CardTile.tsx:3 | `regular: 'w-12 short:w-11', small: 'w-11'`, and `isBesideAbilities` asks for `small` | PASS |
| A16 | Behaviour 5 | The shotgun form keeps its 8 px gaps on a taller phone | apps/last-loop-lepin/site/src/components/organisms/ShotgunForm.tsx:218 | `contents max-sm:*:aria-hidden:basis-1` | PASS |
| A17 | Last Loop Lépin | The altitudes stand on the left of the chart when there is room | apps/last-loop-lepin/site/src/components/organisms/ElevationProfile.tsx:105 | `left-[max(-2.125rem,calc((100%-100cqw)/2+2px))]` | PASS |
| A18 | Borsouvertures | The label of the evaluation bar is 11 px in place of 9 | apps/borsouvertures/site/src/styles/tokens.css:66 | `--text-evaluation: 0.6875rem;` | PASS |
| A19 | Borsouvertures | The Wikipedia text of the credits is shorter | apps/borsouvertures/site/src/i18n/fr.json:330 | "Certaines idées des cartes viennent de Wikipédia. Chacune mène à son article." | PASS |
| A20 | Borsouvertures | On the games, the title stands beside the tabs | apps/borsouvertures/site/src/components/organisms/GamesScreen.tsx:74 | `shorter:grid shorter:grid-cols-[auto_1fr] shorter:items-center` | PASS |
| A21 | Borsouvertures | In a game, the opening name and its line sit together, higher above the buttons | apps/borsouvertures/site/src/components/atoms/GameOpeningNote.tsx:35 | `relative flex flex-col items-start -mt-2` over `flex flex-col justify-end w-full min-h-9` | PASS |
| A22 | Behaviour 5 | Talos looks the same after its layout is renamed | apps/talos/site/src/components/molecules/QueryState.tsx:11 | `rowWhenShort: 'flex-col items-start short:flex-row …'`, also the default at line 22 | PASS |
| A23 | Merges | The hand resolutions keep both sides | `ff04440b5`, `52be12247`, `d7fe90e20` | Read with `--remerge-diff`. For example `shorter:gap-2 min-h-0 overflow-y-auto` keeps the tighter gap of the branch and the shell of main, and `SongsOffSpotifySheet` takes the `tracks` of main and the `isHiddenOnPhone` of the branch. No behaviour of either side is lost | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 142 `.ts` and `.tsx` files of the scope | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nw any`, `grep -nP '\bas (?!const\b\|unknown\b)'` on the same files | `any` only in test titles and `expect.any(String)`; no assertion | PASS |
| B03 | A file carrying `// @FollowsBlueprint <id>` copies it | read in full | `// @FollowsBlueprint hook-stateless-callback` at apps/pragma/site/src/components/molecules/header-fold.hook.ts:13, over `const [isFolded, setIsFolded] = useState(false);` at line 15. The blueprint is "for a hook that holds no state of its own". Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | Standards checklist: "a prop set has not grown a family of booleans where one variant string belongs" | read in full | `isOnStage`, `isOnTitleLine`, `isBesideCover` at apps/pragma/site/src/components/molecules/BackLink.tsx:11 name three places of one link that exclude each other. Introduced: this branch, which adds the third; Fix size: 3 call sites | FAIL (non-blocking) |
| B05 | Standards checklist: "a test name states the behaviour and the condition" | read in full | "gives the place of the summary to a notice on a phone, then gives it back" at apps/pragma/site/src/routes/setlists/setlist-spotify-export.test.tsx:219 ends on `toBe(true)` and never checks the giving back (see D05). "…cut to two lines that keep it whole in a title" at apps/pragma/site/src/components/organisms/SongSourceTracks.test.tsx:44 checks the title and no cut. Introduced: this branch; Fix size: one line each | FAIL (non-blocking) |
| B06 | The other `reviewer` bullets | read in full | No other finding. No `VOCABULARY.md` or `INVARIANTS.md` is changed by the reviewed commits | PASS |

## C. Tests pass

`main` was merged in above the base, so `--changed` also ran what the merges brought.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed c265076f38d5cf99975e37e27890570bfd7ebf94 --coverage --reporter=verbose` | 0, 684 files, 7209 tests, among them the `header-fold` tests and `screens-fit-safari.test.tsx` | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core`, because the merges add `@tanstack/react-db` and two more packages to its lockfile entry | 0, 684 files, 7209 tests | PASS |
| C03 | @borso-app/borsouvertures | same as C01 | 0, 273 files, 2976 tests, among them `shorter-screen.test.ts` | PASS |
| C04 | @borso-app/last-loop-lepin | same as C01 | 0, 24 files, 356 tests, among them `screens-fit-safari.test.tsx` | PASS |
| C05 | @borso-app/skull-king | same as C01 | 0, 8 files, 43 tests, among them `small-window.test.tsx` | PASS |
| C06 | @borso-app/talos | same as C01 | 0, 34 files, 306 tests, among them `short-screen.test.ts` | PASS |
| C07 | @borso-app/borso-fr | same as C01 | 0, 6 files, 55 tests, among them `shorter-screen.test.ts` | PASS |
| C08 | all | e2e | not run: no api/ or domain/ file changed by the reviewed commits | PASS |
| C09 | all | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing in the six workspaces | PASS |

## D. Test coverage of spec

"Broken line" names the change made to the shipped code. `vitest related --run --project core <file>` ran after each one.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Scrolling the line-up of a setlist folds the header of that page, and choosing another tab opens it | (none found) The hook is tested only on a page made for the test, `FoldingPage` at apps/pragma/site/src/components/molecules/header-fold.hook.test.tsx:9. Broken lines in `SetlistEditorPage.tsx`, one at a time: `isFoldedOnPhone` removed (180), `ref` removed (166), `LINEUP_LIST` naming nothing (47), `headerFold.unfold()` removed (99). 442 of 442 tests pass each time. With the last one, a member who scrolls the line-up and taps "Songs" loses the vote banner | FAIL (blocking) |
| D02 | The vote leaves with the fold and comes back | (none found) Broken line: `<FoldOnPhone isFolded={false}>` at `SetlistEditorPage.tsx:196`. 442 of 442 pass | FAIL (blocking) |
| D03 | The header folds past 8 px and opens at the top | `it('stays folded until the list is back at its top')` at header-fold.core.test.ts:13, `expect(shouldFoldHeader(true, { ...LONG_LIST, scrolledPx: 0 })).toBe(false)` at :15 | PASS |
| D04 | On a phone, a notice takes the place of the button of the songs missing from Spotify | (none found) The test at setlist-spotify-export.test.tsx:219 reads the number of songs only. Broken line: `isHiddenOnPhone` removed at `SetlistEditorPage.tsx:176`. 442 of 442 pass | FAIL (blocking) |
| D05 | …for the 5 seconds it shows, then the number of songs is back | (none found) Broken line: `PLAYLIST_OUTCOME_MS = 5000000` at `SetlistEditorPage.tsx:49`. 442 of 442 pass, and so does the test named "then gives it back" | FAIL (blocking) |
| D06 | A notice takes the place of the number of songs | setlist-spotify-export.test.tsx:228, `expect(summary.classList.contains('max-sm:hidden')).toBe(true)` | PASS |
| D07 | A line-up too short to stay scrolled never folds | `it('never folds over a list that would fit once the header gave its room')` at header-fold.core.test.ts:19, `scrollRoomPx: 70 })).toBe(false)` at :21 | PASS |
| D08 | A phone on its side keeps its header whole when it was folded | `it('changes nothing but the upright phone when it folds, …')` at PageHeader.test.tsx:96, `expect(listClassesOutsideUpright(true)).toEqual(listClassesOutsideUpright(false))` | PASS |
| D09 | A header that leaves with the page opens | `it('reads a list at its top under a header that leaves with the page')` at header-fold.adapter.test.ts:76, `toMatchObject({ scrolledPx: 0, scrollRoomPx: 600 })` | PASS |
| D10 | The count of missing songs shows on "Morceaux" only | setlist-spotify-export.test.tsx:171, `expect(screen.queryByRole('button', { name: '1 not on Spotify' })).toBeNull()` at :177 | PASS |
| D11 | The buttons over the stage are light on dark | ConcertStage.test.tsx:51, `expect(classList.contains('text-stage-ink')).toBe(true)` | PASS |
| D12 | The pressed buttons over the stage are dark on light | (none found) Broken line: the `aria-pressed:` and `data-selected:` classes of the `stage` tone removed at `chip.variants.ts:22`. 900 of 900 pass, and a pressed layer then looks like one that is not | FAIL (blocking) |
| D13 | A song with source tracks, under a banner on a low phone, has its back arrow beside its cover | (none found for the song page) `PageHeader.test.tsx:100` passes `isBackBesideCover` itself, and `SongDetailHeader.test.tsx:22` renders `sourceTracks: []`. Broken line: `isBackBesideCover={hasSourceTracks}` removed at `SongDetailHeader.tsx:42`. 466 of 466 pass | FAIL (blocking) |
| D14 | The install offer waits offline and comes back | `it('waits while the phone is offline, and comes back with the network')` at InstallOffer.test.tsx:121, `not.toContain(BANNER_TEXT)` then `toContain(BANNER_TEXT)` | PASS |
| D15 | An unknown address leads a member home, and a visitor to the sign-in | App.test.tsx:47, `expect(globalThis.location.pathname).toBe('/app')`, and App.test.tsx:63 | PASS |
| D16 | A name past 48 characters is cut in every list and on a computer | screens-fit-safari.test.tsx:190, `classList.contains(cut)).toBe(true)`, and :291, which lists every name written uncut and expects `NAMES_OUTSIDE_A_LIST_OF_RECORDS` | PASS |
| D17 | A sentence is judged by the names in it | screens-fit-safari.test.tsx:233, `expect(screen.getByTitle(wish).className).not.toContain('line-clamp')` | PASS |
| D18 | A long song name wraps in the rounds of the vote | VotingRoundPanel.test.tsx:227, `expect(classList.contains('break-words')).toBe(true)` | PASS |
| D19 | A player's result is whole beside an error, at 375x667 too | small-window.test.tsx:126, `expect(header + card + failureGap + failure + footer).toBeLessThanOrEqual(height)` at :157 | PASS |
| D20 | The six bonus cards hold on one line | small-window.test.tsx:312, `toBeLessThanOrEqual(room)` at :323 | PASS |
| D21 | The shotgun form keeps its 8 px | last-loop-lepin screens-fit-safari.test.tsx:127, `expect((between + basis - pulled) * SPACING_STEP_PX).toBe(8)` at :152 | PASS |
| D22 | The list of games shows two whole rows | shorter-screen.test.ts:66, `expect(TIGHTEST_LIST_TOP + 2 * row).toBeLessThanOrEqual(TAB_BAR_TOP)` | PASS |
| D23 | The evaluation label is 11 px or more | shorter-screen.test.ts:91, `filter(({ pixels }) => pixels < SMALLEST_TEXT)).toEqual([])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the scope write to a database or keep state on a server? | `grep -E '/api/\|/domain/\|service\|repository\|controller'` on the 142 files prints nothing, and `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` prints nothing | PASS |

## Blocking findings

- D01 — No test holds the fold on the setlist page: four ways of breaking it keep every test green.
- D02 — No test holds that the vote leaves with the fold.
- D04 — No test holds that a notice hides the button of the songs missing from Spotify.
- D05 — No test holds the 5 seconds, nor the return its test names.
- D12 — No test holds that a pressed button over the stage looks pressed.
- D13 — No test holds that the song page asks for the back arrow beside the cover.

## Non-blocking findings

- A12 — Tapping the "Lineup" tab already chosen opens the header in the middle of the list, until the next scroll.
- A13 — The notice of a copied order shows 2 s where the spec says 5.
- B03 — `useHeaderFold` holds state and is marked with the blueprint of hooks that hold none.
- B04 — `BackLink` has three booleans for one choice of place.
- B05 — Two test names promise what their test does not check.

## Notes

- The spec does not say that choosing another tab opens the folded header, nor what tapping the chosen tab does. The code does the first (`SetlistEditorPage.tsx:99`), and D01 and A12 rest on it. The spec is incomplete there.
- `BACK_LINE_CLASS` in `PageHeader.tsx:44` and `ON_TITLE_LINE_CLASS` in `BackLink.tsx:16` are the same string written twice. Should one import the other? No bullet covers it.
- The fold was read in Chromium only. Does the bounce of Safari at the top of the list, or its scroll during the 200 ms glide, behave the same? Nothing here shows it.

## Verdict: FAIL
