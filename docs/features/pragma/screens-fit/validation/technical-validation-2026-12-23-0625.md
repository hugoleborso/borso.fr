# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 531661ff25f92b0051a4c8171234a68ff4f65b5d
- Run at: 2026-12-23T06:45:44Z
- Round: 2
- Reviewed: 7ba669aff99e07fef6ee4a29e5e0a81087a5cf61
- Touched workspaces: @borso-app/pragma (`site` only)

This round reads `git diff 531661ff..7ba669af -- apps/pragma`, 74 files from commits `154c5dbda` and `7ba669aff`, and the findings of [the round-1 report](./technical-validation-2026-12-23-0330.md).

The fix commits carry new scope. The spec changed in behaviours 3, 4, 6, 11, 13, 15, 20, 21 and 28 to answer the visual review. Categories A and D walk those new claims only.

10 new use cases routed to /visual-validation; out of scope for this report.

No commit message dismisses a round-1 finding, so no dismissal row exists. Paths are relative to `apps/pragma/site/src/`, and `organisms/` and `molecules/` stand for their folder under `components/`.

"Red probe" means one line of the source was changed, the named test file was run, and the line was restored. Red means a test failed, so the test holds the claim.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 3 | The lineup of Info scrolls alone when it does not fit | molecules/SongLineupChips.tsx, routes/catalog/song-view-tab.core.ts:10 | `min-h-11 list-none flex-wrap gap-1.5 overflow-y-auto overscroll-contain`, and `'info'` added to `TABS_FILLING_THE_SCREEN` | PASS |
| A02 | 3 | Past three listen buttons, the phone shows logos | molecules/ListenRow.tsx:16 and 27 | `links.length > MOST_LINKS_NAMED_ON_A_PHONE ? PHONE_HIDDEN_LABEL_CLASS : ''` with the constant at 3 | PASS |
| A03 | 3 | Those logos are on one row | molecules/ListenRow.tsx:29 | `flex list-none flex-wrap gap-2 p-0`. **Failing case:** a song that draws seven listen buttons or more, at 375 x 667. Measured in Chromium on this commit with a mocked API: 6 buttons take 1 row, 7 and 9 take 2, 17 take 3, and the pinned header grows from 251 to 295, then 339 px. The API accepts 16 links (`SONG_LINKS_MAX = 16`, api/src/songs/songs.schema.ts:116). Non-blocking because the page still measured 667 in 667 on Info, Accords and Liens in every case, and every button stays in reach | FAIL (non-blocking) |
| A04 | 3 | A select replaces the providers that do not fit on one line | organisms/SongLinksPanel.tsx:38, molecules/OneLineChoice.tsx:31 | `<OneLineChoice label={t('catalog.linksTitle')}` and `const isCut = useIsContentCut(line, isCutSideways);` | PASS |
| A05 | 4 | A select replaces the chart pills that do not fit on one line | organisms/ChordChartSwitcher.tsx:64 | `<OneLineChoice label={label} options={tabs} value={value} onChange={pick} {...layout}>`. The `stage` tone keeps its strip, as product choice 17 asks | PASS |
| A06 | 6 | In Liens of the edit form, the links are the only thing that scrolls | organisms/SongExternalLinks.tsx:28, routes/catalog/song-edit-page.core.ts:25 | `min-h-0 list-none flex-col overflow-y-auto overscroll-contain` and `return section === 'chords' \|\| section === 'links';` | PASS |
| A07 | 11 | The members are the one list that scrolls, the gear stays in reach | organisms/ConcertFriendsCard.tsx, organisms/ConcertGearCard.tsx:27, organisms/SessionDetail.tsx:252 | `m-0 grid min-h-0 list-none grid-cols-2 ... overflow-y-auto`, `block shrink-0 rounded-lg`, `data-fits-screen={isFriendsListAlone ? true : undefined}` | PASS |
| A08 | 13 | No winner name is cut | organisms/ConcertRegistrationsCard.tsx:108 | `m-0 break-words rounded-md bg-accent-soft px-2 py-2 sm:px-3` | PASS |
| A09 | 15 | The two rows of buttons on the stage never meet | organisms/ConcertStage.tsx:70, 101 and 117, organisms/GearStageBoard.tsx:64 | The stage is `flex h-full flex-1 flex-col justify-between`, each row is `relative` and no longer `absolute`, and `min-h-fit` keeps the stage as high as both rows | PASS |
| A10 | 15 | A note over two lines is cut and opens whole in the viewer | organisms/StageItemCard.tsx:53, molecules/ReadableText.tsx:23 | `<ReadableText name={label} text={text} className="text-meta" />` and `line-clamp-2` | PASS |
| A11 | 20 | A long title wraps on two lines | organisms/VoteProposalRow.tsx, organisms/VoteClosePanel.tsx:149 | `min-w-0 flex-1 line-clamp-2 text-ink` and `flex-1 min-w-0 line-clamp-2 text-ink-soft` | PASS |
| A12 | 20 | The buttons of a kept row take a line of their own on the phone | organisms/VoteProposalRow.tsx:34 | `flex flex-wrap items-center justify-end gap-x-2` over a title block of `basis-56` | PASS |
| A13 | 21 | The next concert reads whole, without the year in the season under way | routes/home/HomePage.tsx:226, lib/formatters.utils.ts:18 to 33, organisms/NextSessionCard.tsx:68 | `formatSeasonDate(nextConcert.date, nowEpochMs, i18n.language)`, `SEASON_FIRST_MONTH_INDEX = 8`, `min-w-0 wrap-anywhere` | PASS |
| A14 | 28 | The assignees are the one list of the task sheet that scrolls | organisms/TaskForm.tsx:107 and 126 to 134, molecules/sheet.variants.ts:24 | `data-fits-sheet className="flex min-h-0 flex-col gap-2 *:shrink-0"` and a `ul` with `overflow-y-auto` | PASS |
| A15 | 28 | The flame block of the streak sheet is its `subheader` | organisms/StreakSheet.tsx:32 | `subheader={` holds both `FlameHero`, `FlameWeek` and `JokersCard`, the member `ul` is the body | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A07 | `154c5dbda` organisms/TakeSheet.tsx:199, `className="max-h-24 overflow-y-auto"`. Test at organisms/TakeSheet.test.tsx:136, red probe red | PASS |
| R02 | C03 | `154c5dbda` tests in routes/sessions/session-page.core.test.ts and molecules/media-query-matching.hook.test.tsx. Both files now score 100, see C03 below | PASS |
| R03 | D15 | `154c5dbda` "opens a tapped take in its sheet, over the list, and closes it", routes/sessions/SessionDetailPage.test.tsx:236. `getByRole('dialog', { name: 'Take' })`. Red probe red | PASS |
| R04 | D17 | `154c5dbda` "shows the Deezer track in the Links tab and in no other", organisms/SongEditForm.test.tsx:184. `toContain(DEEZER_TRACK_ID)`. Red probe red | PASS |
| R05 | D29 | `154c5dbda` "names its task list by what the removed heading said", SessionDetailPage.test.tsx:216. `findByRole('list', { name: 'Who does what' })`. Red probe red | PASS |
| R06 | D30 | `154c5dbda` "draws its takes as one named list, each item a song with its takes", SessionDetailPage.test.tsx:223. `expect(songItems).toHaveLength(2)`. Red probe red | PASS |
| R07 | D35 | `154c5dbda` "links to the public page beside the poster only", organisms/ConcertPublicPagePanel.test.tsx:95. `getAttribute('href')).toBe('/')`. Red probe red | PASS |
| R08 | D55 | `154c5dbda` "writes on each avatar how many tasks its member still has open", routes/band/TasksPage.test.tsx:103. `findByRole('radio', { name: 'Bo 2' })`. Red probe red | PASS |
| R09 | D61 | `154c5dbda` "lists the assistants with access under Connected, and revokes one", routes/account/AccountPage.test.tsx:108. `findByText('Claude Code')`, then the `DELETE` call. Red probe red | PASS |
| R10 | D62 | `154c5dbda` "opens Sign-in on the passkeys, under Quick sign-in", AccountPage.test.tsx:118. `findByText('iPhone')`. Red probe red | PASS |
| R11 | D69 | `154c5dbda` "opens Edit on the passage, with the song one tap away", routes/inspirations/InspirationsPage.test.tsx:107. `queryByRole('textbox', { name: 'Title' })).toBeNull()`. Red probe red | PASS |
| R12 | D75 | `154c5dbda` "marks the part of the scene that scrolls as the viewer of its chart", routes/catalog/SongScenePage.test.tsx:122 and routes/setlists/SetlistScenePage.test.tsx:299. `matches('[data-text-viewer]')).toBe(true)`. Red probe red on both | PASS |

The three non-blocking findings are fixed too. A18: the winner line wraps, and its test at organisms/ConcertRegistrationsCard.test.tsx:101 turns red with `truncate`. B04: organisms/AppShell.tsx:47 reads `min-h-svh has-[[data-fits-screen]]:h-svh`. B05: `catalog.commentsTitle` and `takes.title` are gone from both locale files.

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 72 changed `.ts` and `.tsx` files | exit 0, no output | PASS |
| B02 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B03 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\b\|unknown\b)[A-Z{]'` on the same files | The hits for `any` are English words in test titles and `expect.any(String)`. No assertion | PASS |
| B04 | 02 purity: "the choice between `.core.ts` and `.utils.ts`, because the question is whether the name is one the band or the race would recognise" | read in full | `const hasStarted = date.getMonth() >= SEASON_FIRST_MONTH_INDEX;` at lib/formatters.utils.ts:21. The band's season, September to August, is a rule of the band, and the standard keeps `.utils.ts` for "a cross-cutting helper with no domain meaning". `VOCABULARY.md` has no entry for "season". Introduced: this branch. Fix size: one file, plus one import and one vocabulary entry | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 531661ff25f92b0051a4c8171234a68ff4f65b5d --coverage --reporter=verbose --maxWorkers=2`. 104 files, 729 tests, coverage 100. It names the new files, such as `cut-content.utils.test.ts`, `ListenRow.test.tsx`, `ConcertStage.test.tsx` and `VoteTally.test.tsx` | 0 | PASS |
| C02 | @borso-app/pragma | e2e: not run: no api/ or domain/ file changed | - | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 531661ff25f92b0051a4c8171234a68ff4f65b5d apps/pragma`. Score 100, 311 killed, 0 survived, 0 not covered. The seven files are `cut-content.hook.ts`, `cut-content.utils.ts`, `media-query-matching.hook.ts`, `formatters.utils.ts`, `song-edit-page.core.ts`, `song-view-tab.core.ts` and `session-page.core.ts` | 0 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` under `apps/pragma` has a sibling `*.utils.test.ts` (`find` loop, no miss) | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 3. The lineup scrolls alone when it does not fit | browser scroll | routed to /visual-validation |
| D02 | 3. Past three listen buttons, logos on the phone, still named | "keeps one row of logos on a phone past three, each still named to a screen reader", molecules/ListenRow.test.tsx:26. `toEqual([true, true, true, true])`. Red probe red | PASS |
| D03 | 3. The logos hold on one row | layout, measured in A03 | routed to /visual-validation |
| D04 | 3. A select when the provider names do not fit | "picks the link in a select when the providers do not fit on one line", organisms/SongLinksPanel.test.tsx:39. `getByRole('combobox', { name: 'External links' })`, then `iframe` title contains `deezer` | PASS |
| D05 | 4. A select when the chart pills do not fit | "offers a select in place of pills that do not fit on one line", organisms/ChordChartSwitcher.test.tsx:78. `toEqual(['Chords', 'Guitare'])` | PASS |
| D06 | 6. The links are the only thing that scrolls | browser scroll | routed to /visual-validation |
| D07 | 11. The members are the list that scrolls | "scrolls the members alone when the band outgrows the screen", organisms/ConcertFriendsCard.test.tsx:94. `list.classList.contains('overflow-y-auto')).toBe(true)` | PASS |
| D08 | 11. The gear stays in reach | layout | routed to /visual-validation |
| D09 | 13. No winner name is cut | "wraps the winner line instead of cutting a long first name", organisms/ConcertRegistrationsCard.test.tsx:101. `winnerLine.classList.contains('break-words')).toBe(true)`. Red probe red | PASS |
| D10 | 13. Two lines at most, three for very long names | layout | routed to /visual-validation |
| D11 | 15. The two rows of buttons never meet | "stacks its two rows of buttons in one column, so they never meet on a low stage", organisms/ConcertStage.test.tsx:11. `row.classList.contains('absolute'))).toBe(false)`. Red probe red | PASS |
| D12 | 15. A cut note opens whole in the viewer | "opens a note cut at two lines whole in the text viewer", organisms/StageItemCard.test.tsx:48. `getAllByText('The venue runs them.')).toHaveLength(2)`. Red probe red. molecules/ReadableText.test.tsx:25 holds the viewer mark | PASS |
| D13 | 15. The cut falls after two lines | layout | routed to /visual-validation |
| D14 | 20. A long title wraps, the buttons may take their own line | "wraps a long title in both tabs, gives the buttons a line of their own, and lets nothing slide under the tabs", organisms/VoteClosePanel.test.tsx:49. `kept.closest('li')?.classList.contains('flex-wrap')).toBe(true)`. Red probe red | PASS |
| D15 | 20. The buttons sit under the title at 375 px | layout | routed to /visual-validation |
| D16 | 21. The next concert is not cut | routes/home/HomePage.test.tsx:170. `expect(facts.classList.contains('truncate')).toBe(false)` | PASS |
| D17 | 21. The season runs from September to August | "leaves the year out for a date of the season under way, from September to August", lib/formatters.utils.test.ts:35. `formatSeasonDate('2027-08-30T12:00:00Z', IN_DECEMBER, 'fr')).toBe('lun. 30 août')` | PASS |
| D18 | 21. Home writes the next concert without its year in the season under way | (none found). The formatter is tested alone, and no test reads the date on the card. **Failing case:** HomePage.tsx:226 writes the date with its year, as it did before this branch, and every test passes. Red probe: `formatSeasonDate(...)` replaced by `new Date(nextConcert.date).toDateString()`, which prints the year, 14 of 14 green in HomePage.test.tsx | FAIL (blocking) |
| D19 | 28. The assignees scroll, never the fields | "scrolls the members alone when a large band does not fit, never the fields", organisms/TaskForm.test.tsx:68. `list.contains(screen.getByLabelText('Song'))).toBe(false)` | PASS |
| D20 | 28. The task sheet fits with a large band | layout | routed to /visual-validation |
| D21 | 28. The flames stay in place while the members scroll | "keeps the flames in place while the members alone scroll", organisms/StreakSheet.test.tsx:143. `body?.contains(getListAt(sheet, 0))).toBe(false)`. Red probe red | PASS |
| D22 | 28. The members scroll once they do not fit | browser scroll | routed to /visual-validation |
| D23 | 3 and 6. Info and the edit form's Liens take the room left | "gives the room left to every tab but the takes, whose list the page scrolls", routes/catalog/song-view-tab.core.test.ts:35, and song-edit-page.core.test.ts:26, `isSectionFillingScreen('links')).toBe(true)` | PASS |
| D24 | 11. The details page is sized on the screen | layout | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No database write in the diff | Check-then-write | No changed file of `apps/pragma` ends in `.service.ts`, `.repository.ts` or `.controller.ts`; all 74 are under `site/src` | PASS |
| E02 | No module state added | Per-process state | The one `new Set` the diff touches at module level is the constant `TABS_FILLING_THE_SCREEN: ReadonlySet<SongPageTab>` at routes/catalog/song-view-tab.core.ts:10 | PASS |

## Blocking findings

- D18: no test holds that the home page writes the next concert without its year. The code is right today, and one assertion on the card closes the row.

## Non-blocking findings

- A03: seven listen buttons or more take two or three rows on the phone, where the spec says one.
- B04: the band's season is a domain rule in a `.utils.ts` file, with no vocabulary entry.

## Notes

- A03 was measured on this commit's site served by its own Vite, in Chromium at 375 x 667, with every `/api` answer mocked. The song had a short title and four members.
- The scroll classes of the lineup (A01) and of the edit form's links (A06), and the mark that sizes the concert details on the screen (A07), are held by no unit test. Red probes on the three stay green. They are browser behaviour, so the next visual pass must check them.
- The spec does not name four text changes of the diff, so it is incomplete there: the shorter search placeholders of Inscrits and Add songs, the shorter concert moods of a bar, and the shorter install banner. They answer visual findings D8, D9, D10 and I13.
- The label "Accords et paroles" of behaviour 31 is now read by screen readers only on the phone (organisms/SongChartCard.tsx:216). Is that what the spec wants?

## Verdict: FAIL
