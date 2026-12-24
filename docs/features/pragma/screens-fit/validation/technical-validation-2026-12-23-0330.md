# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T03:44:09+00:00
- Round: 1
- Reviewed: 531661ff25f92b0051a4c8171234a68ff4f65b5d
- Touched workspaces: @borso-app/pragma (`site` only, `domain` has no change)

12 use cases routed to /visual-validation; out of scope for this report.

The brief limits this report to `apps/pragma/site` and `apps/pragma/domain`. No row grades the wide events, the lint rules, the other apps, `common.offlineHint` or the offline and saving files. Paths below are relative to `apps/pragma/site/src/`. Files come from the diff.

"Red probe" means one line of the source was changed, the test files that render it were run, and the line was restored. A probe that stays green shows that those tests do not hold the claim.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | A full sheet marked `data-text-viewer` holds one text and its close button | components/molecules/TextViewerSheet.tsx:13, components/molecules/Sheet.tsx:61 | `<Sheet title={name} label={name} size="full" isTextViewer onClose={onClose}>` and `data-text-viewer={isTextViewer ? true : undefined}` | PASS |
| A02 | 2 | One filter button on Catalog, Improvements and Add songs, wrapped chips kept on a wide screen | routes/catalog/CatalogPage.tsx:126 and 138, routes/improvements/ImprovementsPage.tsx:141 and 154, components/organisms/AddSongsSearchBar.tsx:50 | `<FilterMenu` in the three files, `className="flex flex-wrap gap-2 max-sm:hidden"` | PASS |
| A03 | 3 | Five song tabs, title, listen buttons and tabs pinned | routes/catalog/song-view-tab.core.ts:5, components/organisms/SongDetailHeader.tsx:27 and 54 | `['info', 'notes', 'chords', 'takes', 'links'] as const` and `<div className="flex flex-col gap-2">{children}</div>` inside `<PageHeader>` | PASS |
| A04 | 3 | One player at a time, chosen by a `SegmentedChoice` | components/organisms/SongLinksPanel.tsx:34 and 42 | `<SegmentedChoice` over `names.map(...)`, then one `<SongEmbed key={shownLink.url}` | PASS |
| A05 | 4 | A preview at the chosen transposition, the whole chart in the viewer | components/organisms/SongChartPreviews.tsx:106 to 120, components/organisms/ChordChartViewer.tsx:221 | `<ChordChartViewer source={chordProText} semitones={semitones} compact isPreview />` and `if (isPreview) return <div className="@container overflow-hidden">` | PASS |
| A06 | 5 | Player in the `subheader`, comment form in the footer, comments in the body | components/organisms/TakeSheet.tsx:122 and 183 | `subheader={` holds the `<audio>`, `footer={` holds the `<form>` | PASS |
| A07 | 5 | The comment form works as a footer | components/organisms/TakeSheet.tsx:198, components/atoms/AutoGrowTextarea.tsx:50 | `className="max-h-24"` lands on a box whose own classes are `'resize-none overflow-hidden'`. **Failing case:** type a comment of ten lines in the take sheet. The box stops at 96 px and hides 166 px of its 260 px of text, and a wheel up leaves it on the last lines. Measured in Chromium at 375 x 667 on a textarea with the same height, overflow and padding: `scrollTop` 166 before the wheel and 166 after, against 0 with `overflow: auto`. A comment may hold 4096 characters. Before this branch the box had no maximum height. The cure is `overflow-y-auto` beside `max-h-24`. | FAIL (blocking) |
| A08 | 5 | The song page and the session page open the same sheet | components/organisms/SongTakes.tsx:65, components/organisms/SessionTakes.tsx | `<TakeSheet key={selectedTake.id} take={selectedTake}` | PASS |
| A09 | 6 | Title and artist on one row, links and Deezer track in Liens, charts in Accords | components/molecules/SongNameFields.tsx:22, components/organisms/SongEditForm.tsx:158, routes/catalog/song-edit-page.core.ts:6 | `<div className="grid grid-cols-2 gap-3">`, `const linksPanel = (` holding `<SongExternalMetadataPanel ... deezerTrackId={deezerTrackIdValue}`, sections `'identity', 'links', 'music', 'chords', 'notes', 'lineup'` | PASS |
| A10 | 6 | One chart at a time, preview in the viewer | components/organisms/SongChartFields.tsx:53, components/organisms/SongChordPreview.tsx:30 | `<ChordChartSwitcher` and `<TextViewerSheet name={t('catalog.previewTitle')}` | PASS |
| A11 | 7 | The setlist entry sheet shows the same preview | components/organisms/SetlistEntrySheet.tsx:256 | `previewClassName="h-52"` | PASS |
| A12 | 8 | Stacked session tabs, audience link and Edit as icon buttons | components/molecules/SessionViewTabs.tsx:40, components/molecules/ConcertHeaderActions.tsx:21 and 27 | `layout="stacked"`, `<IconButtonLink`, `<IconButton variant="secondary" icon="edit" label={t('common.edit')}` | PASS |
| A13 | 9 | Setlists are one `ul`, the open-setlist strip shows on this tab only | components/organisms/SessionSetlistPreviews.tsx:54, routes/sessions/session-page.core.ts:180 | `<ul` and `if (input.view !== 'setlist') return { ...NO_PILLS, practicePath };` | PASS |
| A14 | 10 | Headings gone and kept as accessible names, add button pinned, one `ul` of takes | components/organisms/SessionTasks.tsx:40, components/organisms/SessionTakes.tsx:70 | `<PinnedControls area={pinnedArea}>`, `label={t('sessions.whoDoesWhat')}`, `<ul aria-label={t('sessions.takesTitle')}` | PASS |
| A15 | 11 | No venue card, friends in two columns | components/organisms/ConcertFriendsCard.tsx:68 | `<div className="grid grid-cols-2 gap-x-4 gap-y-2">`, `ConcertReadView.tsx` is deleted | PASS |
| A16 | 12 | Affiche (poster, QR code, page link) or Lot et message | components/organisms/ConcertPublicPagePanel.tsx:171, 180, 185 and 234 | `<div hidden={part !== 'poster'}>`, `href="/"`, `<div hidden={part !== 'announcement'}>` | PASS |
| A17 | 13 | Search and draw on one pinned row, the winner on one pinned line above | components/organisms/ConcertRegistrationsCard.tsx:105 to 147 | `<PinnedControls area={pinnedArea}>` holds `role="status"`, then the search and the draw button | PASS |
| A18 | 13, Goal | The winner line keeps every datum | components/organisms/ConcertRegistrationsCard.tsx:108 | `className="m-0 truncate ..."`. **Failing case:** at 375 px, draw Maximilien, Anne-Charlotte and Jean-Baptiste. The line needs 374 px in 327, so the third name is cut and nothing opens it. Measured in Chromium with the classes of the line and a fallback font. The spec asks for one line, so the author chooses what gives. | FAIL (non-blocking) |
| A19 | 14 | Venue and capacity on one row, members in two columns, tabs hidden, Save and Cancel pinned | components/organisms/ConcertEditForm.tsx:63, 109 and 142, components/organisms/SessionDetail.tsx:263 | `grid grid-cols-3 gap-3`, `grid grid-cols-2 gap-x-4 gap-y-2`, `<BottomActions>`, `{isEditingConcert ? undefined : (` | PASS |
| A20 | 14 | No second bottom strip covers Save and Cancel | routes/sessions/practice-mode.core.ts, routes/sessions/session-page.core.ts:180 | `input.kind === PRACTICE_KIND &&`, so a concert on its details holds no pill | PASS |
| A21 | 15 | Three tabs on a phone, holder tiles pinned, wrapped view buttons, a selected item shows its card | components/organisms/GearStageBoard.tsx:230 to 253, components/organisms/ConcertStage.tsx:117 | `<PinnedControls area={props.pinnedArea}>{controls}</PinnedControls>`, `...(isStageAlone ? [stageTab] : [])`, `flex flex-wrap gap-1.5` | PASS |
| A22 | 16 | Vote, Classement, Tours, for a concert and for a setlist | components/organisms/VotingRoundPanel.tsx:60 to 63 and 146, routes/setlists/SetlistAudiencePage.tsx | `{panelByPart[part]}` and `<VotingRoundPanel sessionId={concertSessionId} pinnedArea={pinnedArea} />` | PASS |
| A23 | 17 | Countdown and suggest button pinned, two sentences gone | routes/vote/VotePage.tsx:64 to 90 | `<VoteCountdown` and `{t('audience.suggestTitle')}` inside `<header data-page-header`. `audience.tapToVote` and `audience.suggestHint` are deleted from `fr.json` | PASS |
| A24 | 18 | Setlist view tabs pinned | routes/setlists/SetlistEditorPage.tsx:162 | `<SetlistViewTabs value={viewChoice.view} onChange={selectView} />` inside `<PageHeader>` | PASS |
| A25 | 19 | Target in Résultats, tabs, budget and mode pinned, the card alone in swipe mode | routes/setlists/SetlistVotePage.tsx:98, 205 and 251 | `const isCardAlone = isBallotVisible && isDeck;`, `{isTallyVisible ? ( <TargetSongCountField`, `<VoteCatalog songs={songList} {...ballot} />` | PASS |
| A26 | 20 | Two counted tabs, over-target line on both | components/organisms/VoteClosePanel.tsx:81 to 96 | `t('voting.closeKept', { count: keptSongIds.length })`, `t('voting.closeLeftOut', { count: leftOutSongs.length })` | PASS |
| A27 | 21 | Next-session card and tabs pinned | routes/home/HomePage.tsx:185, 210 and 233 | `<NextSessionCard` and `<SectionTabs` are children of `<PageHeader` | PASS |
| A28 | 22 | Groupe and Liens tabs, pinned with the add button | routes/band/BandPage.tsx:49 to 60 | `{ value: 'menu', ... }, { value: 'links', ... }` and `<div ref={setPinnedArea} />` | PASS |
| A29 | 23 | One member at a time, a wrapping row of avatars with counts | components/molecules/MemberTaskPicker.tsx | `className="mt-2 flex flex-wrap gap-1"`, `min-h-11 min-w-11`, `{group.openCount}` | PASS |
| A30 | 24 | Headings that repeat a tab are gone | i18n/fr.json diff | `-    "masteryMatrixTitle": "Matrice de maîtrise",` and no `h2` left in components/organisms/AccountSettings.tsx | PASS |
| A31 | 25 | Password in a sheet, three sign-in choices | components/organisms/PasswordChangeAction.tsx:30, components/organisms/SignInSettings.tsx | `quick: PasskeysCard, connect: AssistantInstallList, connected: AssistantGrantList` | PASS |
| A32 | 26 | The calendar address opens in a sheet | components/organisms/CalendarFeedForm.tsx:211 | `<Sheet` | PASS |
| A33 | 27 | Three tabs under one save, place search first with a skip | components/organisms/BarForm.tsx:108, components/molecules/BarPlaceSheet.tsx | `tabs={BAR_FORM_PARTS.map(`, `<Button icon="edit" variant="secondary" onClick={onTypeName}>` | PASS |
| A34 | 27 | A refused save lands on the tab at fault | components/organisms/BarForm.tsx:85, 155 and 245 | `onSubmitInvalid: () => setPart('bar')`. The Contact and Notes rules are only maximum lengths, and an unreadable email is caught by `onInvalidCapture={() => setPart('contact')}` | PASS |
| A35 | 28 | Shared rows in the task and member sheets, tighter streak sheet | components/organisms/TaskForm.tsx:172, components/organisms/MemberEditForm.tsx:157, components/organisms/StreakSheet.tsx:29 | `grid grid-cols-2 gap-3`, `grid grid-cols-[1fr_auto] gap-3`, `flex flex-col gap-2`. The label is `"Couleur"` | PASS |
| A36 | 29 | Two steps, editing opens on Passage, picker button in the `subheader` | components/organisms/InspirationForm.tsx:62, components/organisms/InspirationPickerSheet.tsx:32 | `useState<InspirationFormStep>(isNew ? 'song' : 'passage')`, `subheader={` | PASS |
| A37 | 30 | The sketch page loses padding | routes/compos/SketchPage.tsx:61 | `px-4 sm:px-9 pt-2 sm:pt-7 pb-20` | PASS |
| A38 | 31 | Unneeded texts gone, chip "Tous", shorter labels | components/molecules/InstrumentToggleGroup.tsx:57, i18n/fr.json diff | `"chartInstrumentsAll": "Tous"`, `"chordsTextLabel": "Accords et paroles"`, `"{{bar}}, {{phone}} et {{email}} se remplissent tout seuls."` | PASS |
| A39 | 32 | The French table is shipped word for word, two keys deleted | i18n/fr.json, i18n/en.json:793 | A script compared each row of the table with `fr.json`: all equal, `common.offlineHint` left out. English: `"Setlist not attached. Check the connection and try again."` | PASS |
| A40 | Choice 17 | Both scenes carry `data-text-viewer` | routes/catalog/SongScenePage.tsx:106, routes/setlists/SetlistScenePage.tsx:241 | `data-text-viewer` | PASS |
| A41 | Choice 18 | The sketch timeline is left as it is | routes/compos/SketchPage.tsx:61 | The padding above is the only change of this page | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 178 changed `.ts` and `.tsx` files of `apps/pragma/site` | exit 0, no output | PASS |
| B02 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B03 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP '\bany\b'` and `grep -nP '\bas (?!const\b\|unknown\b)[A-Z{]'` on the same files | One `any`, the English word in a comment (components/organisms/BarForm.tsx:51). The `as` hits are import renames | PASS |
| B04 | 08 styling: "a size in the page's flow is built on `svh`, never `dvh`" | read in full | `min-h-dvh has-[[data-fits-screen]]:h-dvh flex` at components/organisms/AppShell.tsx:47. The song, song edit and swipe vote screens now take their height from it. Introduced: this branch (`min-h-dvh` is pre-existing). Fix size: one line | FAIL (non-blocking) |
| B05 | Dead text | search of each key in the site sources | `catalog.commentsTitle` and `takes.title` are read by no file. At the base, `SongNotesCard.tsx:26` and `SongTakes.tsx:54` read them. Introduced: this branch. Fix size: one line in each locale file | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --coverage --reporter=verbose --maxWorkers=2`. It names the feature's files, such as `band-page.core.test.ts`, `InspirationPickerSheet.test.tsx` and `SetlistEditorPage.test.tsx` | 0 | PASS |
| C02 | @borso-app/pragma | e2e: not run: no api/ or domain/ file changed in this report's scope. The API changes of the branch have their own report | - | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 95a0b8cc788213457d6e43ba4cf61ee678ee83bc apps/pragma/site/src`. Score 98.98 under the threshold of 100, with 4 mutants surviving and 6 not covered. `routes/sessions/session-page.core.ts`: `isSessionPillRowEmpty` (215 and 216) has no test at all, and `input.firstSetlistId !== null` (177) can become `true`. `components/molecules/media-query-matching.hook.ts`: the event name `'change'` (20 and 22), the unsubscribe (21) and `isMatchingOnServer` (43 and 44). The 14 other files score 100 | 1 | FAIL (blocking) |
| C04 | @borso-app/pragma | Every `*.utils.ts` under `apps/pragma` has a sibling `*.utils.test.ts` (`find` loop, no miss) | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. The viewer holds one text and its close button | "opens the whole text in a viewer that is the only thing that scrolls, and closes it", components/molecules/TextPreview.test.tsx:13. `expect(text.closest('[data-text-viewer]')).not.toBeNull()` and `getAllByRole('button')).toHaveLength(1)` | PASS |
| D02 | 1. Only that text scrolls | browser scroll | routed to /visual-validation |
| D03 | 2. One button names the filter and opens every filter | "names the current filter on one button, and lists every filter behind it", components/molecules/FilterMenu.test.tsx:18. `expect(button.textContent).toBe('Open (5)')` | PASS |
| D04 | 2. Catalog, Improvements with counts, Add songs | routes/catalog/CatalogPage.test.tsx:57, `getByRole('button', { name: 'Filter: Rehearsed' })`. routes/improvements/ImprovementsPage.test.tsx:129, `{ name: 'Filter: Open (2)' }`. components/organisms/SetlistSongPicker.test.tsx:159, `{ name: /^Filter: / }` | PASS |
| D05 | 2. No filter row slides, chips wrap on a wide screen | layout at a width | routed to /visual-validation |
| D06 | 3. Five tabs | "opens on the Info tab and moves between its five tabs", routes/catalog/SongDetailPage.test.tsx:329. `toEqual(['Info', 'Notes', 'Chords', 'Takes (1)', 'Links'])` | PASS |
| D07 | 3. Notes open the viewer | "keeps the comments in their own tab, first lines on the page and whole in the viewer", SongDetailPage.test.tsx:241. `closest('[data-text-viewer]')).not.toBeNull()` | PASS |
| D08 | 3. One player, chosen by provider | "shows one player at a time, chosen by provider", components/organisms/SongLinksPanel.test.tsx:24. `expect(document.querySelectorAll('iframe')).toHaveLength(1)` | PASS |
| D09 | 3. Title, listen buttons and tabs pinned | "pins the listen buttons and the tabs with the title", SongDetailPage.test.tsx:272. `within(header).getAllByRole('tab')).toHaveLength(5)` | PASS |
| D10 | 3. Old `?tab=` values keep working | "reads a tab named in the address, even when a take is selected", routes/catalog/song-view-tab.core.test.ts:11. `expect(readSongPageTab('chords', true)).toBe('chords')` | PASS |
| D11 | 4. The whole chart at the chosen transposition, in the viewer only | "opens the whole chart at the chosen transposition, and only there lets it slide", SongDetailPage.test.tsx:251. `viewer.querySelector('[data-chord="A#"]')).not.toBeNull()` | PASS |
| D12 | 4. The preview takes the room left | layout | routed to /visual-validation |
| D13 | 5. `&take=<id>` opens the sheet | "opens the take the address selects in its sheet, over the Takes tab", SongDetailPage.test.tsx:355. `findByRole('dialog', { name: 'Take' })` | PASS |
| D14 | 5. Player above, form below, comments alone in the body | "scrolls the comments alone, with the player above them and the form below", components/organisms/TakeSheet.test.tsx:124. `expect(body?.contains(screen.getByRole('textbox'))).toBe(false)` | PASS |
| D15 | 5. A take of a session opens in that sheet | (none found). Red probe: `SessionTakes` renders no `TakeSheet` at all, and `SessionDetailPage`, `PracticeModePage`, `TakeSheet` and `TakeList` tests stay green, 30 of 30 | FAIL (blocking) |
| D16 | 6. Each link is one row with its delete button and no player | "lists each link on one row in its own tab, with a delete button and no player", components/organisms/SongEditForm.test.tsx:164. `expect(document.querySelector('iframe')).toBeNull()` | PASS |
| D17 | 6. The Deezer track is in Liens | (none found). The one test naming the field, SongEditForm.test.tsx:229, asserts its absence from Accords. Red probe: `deezerTrackId={null}` in the Liens panel, 18 of 18 green | FAIL (blocking) |
| D18 | 6. One chart at a time | "adds a chart, picks two instruments, moves it up and saves the charts in that order", SongEditForm.test.tsx:232. `expect(screen.getAllByRole('region')).toHaveLength(1)` | PASS |
| D19 | 6. A button opens the preview in the viewer | "turns pasted chords above lyrics into a preview in the viewer, with no ChordPro typed", SongEditForm.test.tsx:201. `viewer.querySelector('[data-text-viewer]')?.textContent).toContain('Hello there')` | PASS |
| D20 | 6. One save covers every tab | "keeps an unsaved value across tabs and saves the lineup with the rest of the song", SongEditForm.test.tsx:176. `toMatchObject({ title: 'Slow Burn', artist: 'The Embers', ...` | PASS |
| D21 | 6. Old `?section=` values keep working | "reads a section named in the address", routes/catalog/song-edit-page.core.test.ts:10. `expect(readSongEditSection('music')).toBe('music')` | PASS |
| D22 | 6. Title and artist share a row, the chord field has a fixed height and scrolls | layout | routed to /visual-validation |
| D23 | 7. The entry sheet opens its chart in the viewer | "opens the Chords tab on the chart for the instrument the entry lineup gives the member", components/organisms/SetlistEntrySheet.test.tsx:113. `closest('[data-text-viewer]')).not.toBeNull()` | PASS |
| D24 | 8. Six tabs with their short labels | "shows one part of the session at a time, chosen from tabs in its fixed header", routes/sessions/SessionDetailPage.test.tsx:135. `toEqual(['Setlist', 'Tasks', 'Takes', 'Details', 'Public', 'Signed up'])` | PASS |
| D25 | 8. Audience vote and Edit keep their names | SessionDetailPage.test.tsx:105, `findByRole('link', { name: 'Audience vote' })`, and :201, `findByRole('button', { name: 'Edit' })` | PASS |
| D26 | 8. The strip never slides | layout | routed to /visual-validation |
| D27 | 9. Setlists are one list | "draws its setlists as the rows of one list", SessionDetailPage.test.tsx:171. `within(list).getByText('Encores')` | PASS |
| D28 | 9. The strip shows on the Setlist tab only | "offers no setlist action away from the Setlist tab", routes/sessions/session-page.core.test.ts:327. `toMatchObject({ setlistPath: null, isAddSetlistShown: false, isAddAnotherSetlistShown: false })` | PASS |
| D29 | 10. The heading text stays as the name of the task list | (none found). Red probe: the list is named "x", 27 of 27 green | FAIL (blocking) |
| D30 | 10. The takes are one named `ul` | (none found). Red probe: the `aria-label` is removed, 47 of 47 green. No test looks for "Takes recorded at this session" | FAIL (blocking) |
| D31 | 10. The add button is pinned | SessionDetailPage.test.tsx:135. `within(header).findByRole('button', { name: 'Add a task' })` | PASS |
| D32 | 11. The venue shows in the title only | "names the venue in its title only, not again on the details", SessionDetailPage.test.tsx:179. `getAllByText('Le Petit Bain')).toHaveLength(1)` | PASS |
| D33 | 11. Friends in two columns | "lays the members out on two columns, so the card and the gear fit one screen", components/organisms/ConcertFriendsCard.test.tsx:81. `expect(grid?.contains(screen.getByText('Arn'))).toBe(true)` | PASS |
| D34 | 12. Poster or prize and message, never both | "shows the poster or the prize and message, never both, and keeps what was typed", components/organisms/ConcertPublicPagePanel.test.tsx:82. `expect(remove.closest('[hidden]')).not.toBeNull()` | PASS |
| D35 | 12. Affiche holds the link to the page | (none found). Red probe: `href="/wrong"`, 25 of 25 green | FAIL (blocking) |
| D36 | 13. Search, draw and winner pinned, the list apart | "pins the search, the draw button and the winner in the area it is given, the list apart", components/organisms/ConcertRegistrationsCard.test.tsx:89. `within(area).queryByRole('list', { name: 'Signed-up people' })).toBeNull()` | PASS |
| D37 | 13. One row, and the winner on one line | layout | routed to /visual-validation |
| D38 | 14. Tabs hidden while the form is open | "opens the details when Edit is tapped", SessionDetailPage.test.tsx:201. `expect(screen.queryByRole('tab')).toBeNull()` | PASS |
| D39 | 14. Rows, columns and the pinned Save and Cancel | layout | routed to /visual-validation |
| D40 | 15. Three tabs on a phone, the list apart from the stage | "gives the stage its own tab on a phone, so the list never sits under it", routes/sessions/SessionGearPage.test.tsx:357. `queryAllByRole('button', { name: /^Show / })).toEqual([])` | PASS |
| D41 | 15. A selected item shows its card, and the whole list comes back | "opens the card of an item, walks to what it is connected to, and comes back", SessionGearPage.test.tsx:411. `expect(readShownRows()).toHaveLength(3)` | PASS |
| D42 | 15. Wrapped view buttons, pinned tiles, the room the stage takes | layout | routed to /visual-validation |
| D43 | 16. Vote, standings and rounds one at a time | "shows the vote, the standings or the rounds one at a time, from three tabs", components/organisms/VotingRoundPanel.test.tsx:130. `toEqual(['Vote', 'Standings', 'Rounds'])` | PASS |
| D44 | 16. The same panel for a setlist | **structural:** routes/setlists/SetlistAudiencePage.tsx renders the same component, `<VotingRoundPanel sessionId={concertSessionId} pinnedArea={pinnedArea} />` | PASS |
| D45 | 17. Countdown pinned over the songs | "counts the round down in its fixed header, so the songs alone scroll", routes/vote/VotePage.test.tsx:183. `header?.querySelector('[role=timer]')).not.toBeNull()` | PASS |
| D46 | 18. View tabs pinned with the title | "pins the view tabs with the title, so the list slides under them", routes/setlists/SetlistEditorPage.test.tsx:94. `within(header).getByRole('tab', { name: 'Lineup' }).getAttribute('aria-selected')` | PASS |
| D47 | 19. Tabs, budget and mode pinned, no target on the vote | "pins the tabs, the points left and the mode over the list, without the target", routes/setlists/SetlistVotePage.test.tsx:77. `queryByLabelText('How many songs?')).toBeNull()` | PASS |
| D48 | 19. The target sits above the ranking | "sets the number of songs above the ranking it cuts", SetlistVotePage.test.tsx:84. `within(header).getByLabelText('How many songs?')` | PASS |
| D49 | 19. Swipe mode shows the card alone | "shows the card alone in swipe mode", SetlistVotePage.test.tsx:91. `expect(screen.queryByRole('listitem')).toBeNull()` | PASS |
| D50 | 19. Songs already scored stay in Liste | SetlistVotePage.test.tsx:77. Its set-up awaits "Take Five", the song scored 3. Red probe: scored songs filtered out of the list, 4 tests red | PASS |
| D51 | 20. Two counted tabs, confirm and warning on both | "splits kept and left-out songs in two counted tabs, with confirm and the warning on both", components/organisms/VoteClosePanel.test.tsx:16. `getAllByRole('list')).toHaveLength(1)` and `getByText(tooMany)` on each tab | PASS |
| D52 | 21. Card and tabs in the header, the list outside | "keeps the next session and the tabs in the header, so the list alone scrolls", routes/home/HomePage.test.tsx:198. `expect(header.contains(list)).toBe(false)` | PASS |
| D53 | 22. The menu or the links | "shows the menu or the band links, chosen from two tabs in its fixed header", routes/band/BandPage.test.tsx:56. `queryByRole('navigation', { name: 'The band' })).toBeNull()` | PASS |
| D54 | 23. One member at a time, unassigned included | "shows one member at a time on Everyone, picked from the pinned row", routes/band/TasksPage.test.tsx:86. `getByRole('radio', { name: /^Unclaimed/ })` | PASS |
| D55 | 23. Each avatar carries its open count | (none found). `/^Bo/` accepts a name without a number, and `band-tasks.core.test.ts` checks the count and not its display. Red probe: the count removed from `MemberTaskPicker`, 27 of 27 green | FAIL (blocking) |
| D56 | 23. 44 px wide, the row wraps | layout | routed to /visual-validation |
| D57 | 24. No heading repeats its tab | "repeats no tab as a heading of its section", routes/account/AccountPage.test.tsx:89, `queryByRole('heading', { name: label })).toBeNull()`. routes/members/MembersPage.test.tsx:96, `{ name: /mastery/i })).toBeNull()` | PASS |
| D58 | 24. Mastery and Alertes fit, install banner included | layout | routed to /visual-validation |
| D59 | 25. The password form opens in a sheet | "opens the password form in a sheet, off the profile until asked", AccountPage.test.tsx:71. `document.querySelector('input[type=password]')).toBeNull()` | PASS |
| D60 | 25. Connecter shows the assistants to connect | "shows the assistants to connect or the connected ones, one list at a time", AccountPage.test.tsx:79. `toEqual(['Connect an assistant'])` | PASS |
| D61 | 25. Connectés shows the assistants with access, and Révoquer | (none found). The test above only asserts that the other list is gone. Red probe: Connectés renders nothing, 14 of 14 green | FAIL (blocking) |
| D62 | 25. Connexion rapide shows the passkeys | (none found). `PasskeysCard.test.tsx` renders the card alone. Red probe: Connexion rapide renders nothing, 14 of 14 green | FAIL (blocking) |
| D63 | 26. The address opens in a sheet, the calendars stay | "opens the address in a sheet, the calendars and the add button staying on the page", components/organisms/CalendarFeedForm.test.tsx:93. `expect(sheet.contains(list)).toBe(false)` | PASS |
| D64 | 27. Search first, skip, OpenStreetMap credit | "opens the bar form in a sheet from New bar, on the place search, then on the name once skipped", routes/bars/BarsPage.test.tsx:78. `getByRole('link', { name: /OpenStreetMap/ })` | PASS |
| D65 | 27. One save covers three tabs | "spreads the bar over three tabs that one save covers", BarsPage.test.tsx:91. `toMatchObject({ name: 'Le Klub', contactPhone: '0102', notes: 'Loud' })` | PASS |
| D66 | 28. Song and session on one row, first name and colour on one row, no "(hex)" | components/organisms/TaskForm.test.tsx:76, `row?.contains(screen.getByLabelText('Session'))).toBe(true)`. components/organisms/MemberEditForm.test.tsx:85, `row?.contains(readInputByLabel('Color'))).toBe(true)` | PASS |
| D67 | 28. The three sheets fit | layout | routed to /visual-validation |
| D68 | 29. Morceau or Passage, never both | "shows the song or the passage, never both, and comes back to the step a refusal is about", components/organisms/InspirationForm.test.tsx:154. `queryByRole('textbox', { name: 'Title' })).toBeNull()` | PASS |
| D69 | 29. Editing opens on Passage | (none found). InspirationsPage.test.tsx:97 opens the edit form and reads the link by label, which finds hidden fields too. Red probe: editing opens on Morceau, 14 of 14 green | FAIL (blocking) |
| D70 | 29. The picker button is out of the scrolling part | "keeps the new inspiration button out of the part of the sheet that scrolls", components/organisms/InspirationPickerSheet.test.tsx:10. `button.closest('[data-sheet-body]')).toBeNull()` | PASS |
| D71 | 30. The sketch page no longer scrolls down | layout | routed to /visual-validation |
| D72 | 31. The named texts are gone | "no longer carries the sentences no screen needs", i18n/screen-copy.core.test.ts. `expect(Object.keys(texts ?? {})).not.toContain(key)` | PASS |
| D73 | 31. The chip "Tous" is pressed when no instrument is chosen | "presses the chip for everyone while no instrument is picked, and clears the picks from it", components/molecules/InstrumentToggleGroup.test.tsx:95. `readEveryoneChip()?.getAttribute('aria-pressed')).toBe('true')` | PASS |
| D74 | 32. No text over 80 characters, in both locales | "holds no text over 80 characters in %s", i18n/screen-copy.core.test.ts. `expect(selectLongCopy(change, [...])).toEqual([])` | PASS |
| D75 | Choice 17. The scene charts are marked as viewers | (none found). Red probe: `data-text-viewer` removed from both scenes, 36 of 36 green | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No database write in scope | Check-then-write | `grep -E '(service\|repository\|controller)\.ts$'` on the changed files of `apps/pragma/site` and `apps/pragma/domain` prints nothing | PASS |
| E02 | Module state: `const subscribeByQuery = new Map<string, Subscribe>();` at components/molecules/media-query-matching.hook.ts:14, and `readMatchByQuery` at :15 | Per-process state | Browser-only memo of functions keyed by query text. It holds no rule of the application, and both maps predate the branch | PASS |

## Blocking findings

- A07: a long comment in the take sheet is cut at 96 px and cannot be scrolled back.
- C03: the mutation gate exits 1, with 4 surviving and 6 uncovered mutants in `session-page.core.ts` and `media-query-matching.hook.ts`.
- D15: no test opens a take from the session page.
- D17: no test finds the Deezer track in the Liens tab of the song form.
- D29: no test holds the accessible name of the session task list.
- D30: no test holds the one named list of session takes.
- D35: no test holds the link to the public page in Affiche.
- D55: no test sees the open count on an avatar.
- D61: no test sees the connected assistants under Connectés.
- D62: no test sees the passkeys under Connexion rapide.
- D69: no test holds that editing an inspiration opens on Passage.
- D75: no test holds the viewer mark on the two scenes.

## Non-blocking findings

- A18: three long first names do not fit the winner line at 375 px, and the third cannot be read.
- B04: `AppShell` sizes the fitted pages on `dvh`, where the styling standard asks for `svh`.
- B05: `catalog.commentsTitle` and `takes.title` are read by no file any more.

## Notes

- A18: on a phone the winner emails are kept for screen readers only. If two winners share a first name, should the line tell them apart?
- The edit tab "Commentaires" of a song is now "Notes". The spec does not name this change, so the spec is incomplete there.
- `SignInSettings` shows two choices, not three, on a browser without passkeys. Behaviour 25 does not name that case.
- Before any round was opened, the audience vote panel shows no tabs (VotingRoundPanel.test.tsx:157). Behaviour 16 does not name that case.
- Practice mode, listed as out of scope, now opens its takes in the new sheet, because the component it used was replaced.
- The browser measures of A07 and A18 were made on a bare element with the same box styles, not on the running page.

## Verdict: FAIL
