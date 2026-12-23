# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: 7ba669aff99e07fef6ee4a29e5e0a81087a5cf61
- Run at: 2026-12-23T11:30:38Z
- Round: 1
- Reviewed: b1211e6be3b062c6fcc93ee507cd383bb762d0ea
- Touched workspaces: @borso-app/pragma (`site` only here, its `api` is reviewed apart)

This report reads `git diff 7ba669af...b1211e6b -- apps/pragma/site` and the spec. It walks the claims the spec gained or changed since the base. It also checks each finding of [the 06:25 report](./technical-validation-2026-12-23-0625.md).

18 use cases routed to /visual-validation; out of scope for this report. Each has a D row that says so.

Paths are relative to `apps/pragma/site/src/`, and `organisms/`, `molecules/` and `atoms/` stand for their folder under `components/`.

"Red probe" means one place of the source was changed, the named tests were run, and the file was restored. Red means a test failed, so the test holds the claim. Green means every test still passed, so none does.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Names | No name carries a clamp or an ellipsis | molecules/ReadableText.tsx:19 | `'two-lines': 'line-clamp-2'`, the one file that matches `truncate\|line-clamp\|text-ellipsis` outside the tests | PASS |
| A02 | Names | A page title is smaller on the phone past 40 characters, and the size of a text past 120 | atoms/PageTitle.tsx:12, lib/title-size.utils.ts | `long: 'text-heading sm:text-display'`, `longest: 'text-meta sm:text-heading'` | PASS |
| A03 | Names | A word longer than its line breaks inside itself | styles/tokens.css:238 | `overflow-wrap: break-word;` on `body` | PASS |
| A04 | Names | An e-mail address breaks only before "@" or after a dot, a hyphen or an underscore | lib/email-breaks.utils.ts:7, organisms/ConcertRegistrationsCard.tsx:61, 122 and 188 | `const SEGMENT_PATTERN = /@?[^@._-]*[._-]*/g;`, drawn with `<wbr />` | PASS |
| A05 | Names | A closed select shows its chosen option whole, over a native select | atoms/Select.tsx:51 and 55 | `<span aria-hidden="true" data-chosen-option className="min-w-0 leading-tight break-words">`. No other file of the site holds a `<select` | PASS |
| A06 | Names, one-line fields | A one-line field may hide the end of its value, but "an e-mail address is not in that case (behaviour 40)" | organisms/ContactDetailsForm.tsx:65, organisms/ConcertSignUpSheet.tsx:107 | Both are one-line `type="email"` inputs. **Failing case:** Account, Profil at 375 x 667 with `programmation.des.concerts.et.residences@lacaveamusique.example.com`. Measured in Chromium: 541 px of text in 283. The field shows "dences@lacaveamusique.example.com". Non-blocking, because the sentence points at behaviour 40, which is the bar sheet, and the member can move the caret | FAIL (non-blocking) |
| A07 | 1 and 34 | A free text of a row shows two lines, and the viewer opens it whole | molecules/ReadableText.tsx:44 | `'m-0 wrap-anywhere'`, with no `whitespace-*` class. **Failing case:** an improvement whose details are `1. Ouvre`, a line break, `2. Tape`. Measured in Chromium at 375 x 667: the row reads "1. Ouvre 2. Tape" on one line, `white-space: normal`, 20 px high, with no button to open it. The base drew it with `whitespace-pre-wrap`, so on two lines (inferred from the class). The same change hits an inspiration (molecules/InspirationCard.tsx:33), a sketch clip (organisms/SketchClipSheet.tsx:49) and a take comment (organisms/TakeSheet.tsx:255). All four carried `whitespace-pre-wrap` at the base. A text that fits once flattened never offers the viewer, so its line breaks can be read nowhere but in the edit form, and a take comment has none | FAIL (blocking) |
| A08 | 3 | The player is never under 120 px, and the install banner is not drawn on Liens | organisms/SongLinksPanel.tsx:52, organisms/AppShell.tsx:87 | `min-h-30 flex-1`, `{isPlayerAlone ? null : <InstallOffer />}` | PASS |
| A09 | 3 | The phone shows Modifier as an icon, with its name as accessible name | organisms/SongDetailHeader.tsx:53 | `labelDisplay="wide-only"` around `{t('common.edit')}` | PASS |
| A10 | 5 and 10 | A row of the song page names date and venue, a row of a session leaves both out, and comments are counted when there are any | organisms/TakeList.tsx:59, organisms/take-list.core.ts:114, SongTakes.tsx:57, SessionTakes.tsx:77 | `...(isSessionNamed ? sessionFacts : [])`, `commentCount > 0 ? row.take.commentCount : null`, `page="song"`, `page="session"` | PASS |
| A11 | 6 | On Notes the free notes take the height left and scroll inside | routes/catalog/song-edit-page.core.ts:19, molecules/SongNotesFields.tsx:64 | `SECTIONS_FILLING_THE_SCREEN` holds `'notes'`, and the field is `min-h-0 flex-1` | PASS |
| A12 | 7 | The heading of the entry's line-up stays pinned | molecules/InlineLineupEditor.tsx:50 | `sticky top-0 z-10 flex min-h-11` | PASS |
| A13 | 8 | "141 amis attendus", "141 friends expected", with the singular | organisms/SessionDetail.tsx:199, i18n/fr.json, i18n/en.json | `friendsExpectedFact_one": "{{count}} ami attendu"` and `_other": "{{count}} amis attendus"`, the same pair in English | PASS |
| A14 | 9 | The row for a new setlist stays pinned over the list | organisms/AttachSetlistDialog.tsx:60 | The row is in `subheader={`, the setlists are a `ul` in the body | PASS |
| A15 | 12 | The message takes the height left and scrolls inside its field | organisms/ConcertPublicPagePanel.tsx:109, organisms/SessionDetail.tsx:130 | `min-h-11 flex-auto`, `isFriendsListAlone \|\| (isConcert && view === 'public')` | PASS |
| A16 | 18 | The heads of the members stay pinned | organisms/SetlistLineupGrid.tsx:45 | `sticky top-(--page-header-height,0px) z-10` | PASS |
| A17 | 20 | A long title wraps on as many lines as it needs | organisms/VoteProposalRow.tsx:46, organisms/VoteClosePanel.tsx:149 | `min-w-0 flex-1 break-words text-ink` | PASS |
| A18 | 21 | The date of the next concert drops its year when it is less than a year ahead | lib/formatters.utils.ts:22, routes/home/HomePage.tsx:226 | `date.getTime() - nowEpochMs < MS_PER_YEAR` | PASS |
| A19 | 33 | The song starts under the header, the takes scroll alone and keep a row, the notes give way under 720 px | organisms/PracticeHeader.tsx:36, routes/sessions/PracticeModePage.tsx:234, organisms/PracticeCurrentSong.tsx:51 and 59 | `ref={reserveRoomForPageHeader}`, `min-h-15 overflow-y-auto`, `fit="one-line-when-short"` on both notes, and 45rem is 720 px | PASS |
| A20 | 35 | Both scenes pick a chart in the select, in the colours of the stage | organisms/ChordChartSwitcher.tsx:57, routes/catalog/SongScenePage.tsx:99, routes/setlists/SetlistScenePage.tsx:214 | `tone={tone}` on `OneLineChoice`, `tone="stage"` on both pages | PASS |
| A21 | 36 | The page is still and each column scrolls its bars under its heading | organisms/BarsKanban.tsx:50, routes/bars/BarsPage.tsx:209 | The `h3` is outside the `ul` that has `overflow-y-auto`, and `data-fits-screen` is set on the kanban | PASS |
| A22 | 37 | The curve, its button and the totals are pinned | organisms/SetlistOrderList.tsx:115 | `<PinnedControls area={pinnedArea}>` holds the three | PASS |
| A23 | 38 | The ticket fits, a long venue or prize is smaller, the message shows what fits, two lines beside a poster | routes/concerts/ConcertsLandingPage.tsx:48, organisms/ConcertTicket.tsx:49 and 129 | `h-svh`, `LONG_VENUE_CLASS_BY_SIZE`, `poster: 'two-lines'`, `date: 'room-left'` | PASS |
| A24 | 39 | One line in the header counts the missing calendars and opens a list | organisms/FreeSlotsPanel.tsx:47 | `t('freeSlots.excluded.count', { count: exclusions.length })`, inside `PinnedControls` | PASS |
| A25 | 40 | The e-mail wraps, each field has its row, Enter saves, a non-address is refused | organisms/BarForm.tsx:275, molecules/WrappingEmailField.tsx | `event.currentTarget.form?.requestSubmit()`, `setCustomValidity(readEmailRefusal(address))`. In Chromium at 375 a 68-character address shows whole on two lines, broken before "@" | PASS |
| A26 | 41 | The mastery table never slides sideways | organisms/MasteryMatrix.tsx:206 | `w-full table-fixed`, and its `overflow-x-auto` wrapper is gone | PASS |
| A27 | 42 | The placeholder is `https://…/basic.ics` | organisms/CalendarFeedForm.tsx:135 | `placeholder="https://…/basic.ics"` | PASS |
| A28 | 43 | The text field of a sheet gives way, once, in `tokens.css` | styles/tokens.css:215 to 227 | `[data-sheet-body]:has(textarea:not([rows='1']))`, then `flex-shrink: 0` on what stands beside it. The two capped fields lost their own scroll class | PASS |

## Findings of the 06:25 report

| # | Row there | Fixed by | Verdict |
|---|---|---|---|
| R01 | D18, blocking | `916757e99` routes/home/HomePage.test.tsx:171, `expect(facts.textContent).not.toMatch(/20\d\d/)`. Red probe: the date written with its year turns the test red | PASS |
| R02 | A03, non-blocking | `2fd20b82a` changed the spec to "up to six per row", which is what 06:25 measured: six logos on one row. The code did not move | PASS |
| R03 | B04, non-blocking | `916757e99` lib/formatters.utils.ts:18. The band's season is gone. `formatUpcomingDate` compares with 365 days, which is no rule of the band, so `.utils.ts` is right | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 152 changed `.ts` and `.tsx` files of the site | exit 0, no output | PASS |
| B02 | Types | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B03 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nP '\bany\b\|\bas (?!const\b\|unknown\b)[A-Z{]'` on the same files | Hits are English words, `expect.any(Function)` and one import alias. No assertion | PASS |
| B04 | Standards checklist, every `reviewer` bullet | the whole site diff read against it. The files were not each read in full, only the changed parts and the helpers they call | No finding beyond A07, which is a behaviour | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 7ba669aff99e07fef6ee4a29e5e0a81087a5cf61 --coverage --reporter=verbose --maxWorkers=1`. 135 files, 1086 tests, coverage 100. It names `screens-fit.test.tsx`, `Select.test.tsx`, `WrappingEmailField.test.tsx` and `title-size.utils.test.ts` | 0 | PASS |
| C02 | @borso-app/pragma | e2e: not run. The changed `api/` files are reviewed apart, and the site changes no `domain/` file | - | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh 7ba669aff99e07fef6ee4a29e5e0a81087a5cf61` with the eight gated files of the site. Score 100: 265 killed, 2 timed out, 0 survived | 0 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` under `apps/pragma` has a sibling test (`find` loop, no miss) | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Names: no clamp or ellipsis, and a clamp refused in any other file (behaviour 1) | "cuts no name in any component", screens-fit.test.tsx:65. `expect(listComponentsMatching(CUTTING_PATTERN)).toEqual(FILES_CUTTING_A_LONG_TEXT)` | PASS |
| D02 | Names: a page title past 40 characters is smaller on the phone | "writes a title past 40 characters whole and smaller on the phone", molecules/PageHeader.test.tsx:52. `classList.contains('text-heading')).toBe(true)` | PASS |
| D03 | Names: a page title past 120 characters has the size of a text | (none found on a title). lib/title-size.utils.test.ts holds the name `longest`, and nothing holds the size it draws. **Failing case:** `longest: 'text-display'` in atoms/PageTitle.tsx draws a 121-character title at full size. Red probe green, 21 of 21 | FAIL (blocking) |
| D04 | Names: a long word breaks inside itself | "breaks a word longer than its line on every page", screens-fit.test.tsx:344. `toContain('overflow-wrap: break-word;')` | PASS |
| D05 | Names: where an e-mail address may break | "breaks before the at sign, and after a dot, a hyphen or an underscore", lib/email-breaks.utils.test.ts. The confirmation is held by organisms/ConcertRegistrationsCard.test.tsx:122 | PASS |
| D06 | Names: the registrations and the draw use those breaks | (none found). **Failing case:** `{registration.email}` or `{winner.email}` in place of `<EmailAddress>` lets the address break inside a word, and every test passes. Two red probes green, 9 of 9 each | FAIL (blocking) |
| D07 | Names: a closed select shows its option whole, over a native one | "writes the chosen name whole beside a native select, wrapped and never cut", atoms/Select.test.tsx:14. `not.toMatch(/truncate\|line-clamp\|nowrap/)` | PASS |
| D08 | 3. No install banner on Liens | "draws no install offer over the player of a song, and draws it on its other tabs", organisms/AppShell.test.tsx:91. `queryByRole('complementary', …)).toBeNull()`. Red probe red | PASS |
| D09 | 3. The player never under 120 px | organisms/SongLinksPanel.test.tsx:32. `closest('.min-h-30')).not.toBeNull()` | PASS |
| D10 | 3. Modifier is an icon on the phone | (none found). **Failing case:** without `labelDisplay` the phone shows the worded button again. Red probe green, 34 of 34 | FAIL (blocking) |
| D11 | 3. Six logos per row | layout | routed to /visual-validation |
| D12 | 5. The row counts comments only when there are some | "counts the comments of a take only when it has some", organisms/take-list.core.test.ts:108. `commentCount).toBe(shown)` | PASS |
| D13 | 5. The row on the song page says date and venue | organisms/TakeList.test.tsx:27 gives `page="song"` by hand. No test reads a row on the song page. **Failing case:** SongTakes.tsx:57 passes `page="session"`, and the song page no longer says when or where a take was made. Red probe green, 18 of 18 | FAIL (blocking) |
| D14 | 10. The row on a session leaves out venue and date | organisms/TakeList.test.tsx:46 gives `page="session"` by hand. **Failing case:** SessionTakes.tsx:77 passes `page="song"`, and each row repeats the title of its page. Red probe green, 23 of 23. The same holds in practice mode (PracticeModePage.tsx:237), 9 of 9 | FAIL (blocking) |
| D15 | 6. The free notes take the height left and scroll | "gives the free notes the height that is left, and scrolls them inside their field", screens-fit.test.tsx:179, and `isSectionFillingScreen('notes')).toBe(true)` in song-edit-page.core.test.ts:26 | PASS |
| D16 | 7. The heading of the line-up stays pinned | "pins the heading of the lineup, so the members alone scroll", organisms/SetlistEntrySheet.test.tsx:141. `contains('sticky')).toBe(true)` | PASS |
| D17 | 8. The line under the title, with its singular | "says %i friends are expected, in words that name them", routes/sessions/SessionDetailPage.test.tsx:269, for 1 and 141. **structural** for the French: the same key, `friendsExpectedFact_one` and `_other` in fr.json | PASS |
| D18 | 9. The row for a new setlist is pinned | routes/sessions/SessionDetailPage.test.tsx:175. `getByText('New setlist for this session').closest('[data-sheet-body]')).toBeNull()` | PASS |
| D19 | 12. The message takes the height left | "gives the message the height that is left, and scrolls it inside its field", organisms/ConcertPublicPagePanel.test.tsx:192, and "fits the public page tab in the screen", SessionDetailPage.test.tsx:256 | PASS |
| D20 | 12. The form fits with the banner, Enregistrer in reach | layout | routed to /visual-validation |
| D21 | 18. The heads stay pinned | "keeps the heads of the members pinned over their columns while the songs scroll", organisms/SetlistLineupGrid.test.tsx:102 | PASS |
| D22 | 20. A long title wraps on as many lines as it needs | "wraps a long title in both tabs, …", organisms/VoteClosePanel.test.tsx:49. `contains('break-words')).toBe(true)` | PASS |
| D23 | 21. The date without its year | R01, and "leaves the year out for a date less than a year ahead", lib/formatters.utils.test.ts | PASS |
| D24 | 33. The song starts under the header | "keeps room under its fixed header", routes/sessions/PracticeModePage.test.tsx:120. Red probe red | PASS |
| D25 | 33. The takes scroll alone and keep a row | "fits the screen, and scrolls its takes alone", PracticeModePage.test.tsx:126, `toHaveLength(1)`, and `contains('min-h-15')` at :135 | PASS |
| D26 | 33. The note shows two lines, one on a short screen | "gives up a line of each note on a short screen", PracticeModePage.test.tsx:135. Red probe red | PASS |
| D27 | 33. The transition note does the same | (none found). The title says "each note", and only the song's note is set up. **Failing case:** the transition note drawn in a bare `p` shows a note of 1,830 characters whole. Red probe green, 25 of 25 | FAIL (blocking) |
| D28 | 33. "Ensuite" never covers anything | layout | routed to /visual-validation |
| D29 | 34. Setlist notes and Ma partie, transitions, inspirations, improvements, take comments, gear rows and channels stop at two lines and open whole | "keeps $row on two lines, and opens it whole", screens-fit.test.tsx:286, four rows. SetlistEntryRow.test.tsx:111, ImprovementsPage.test.tsx:108, TakeSheet.test.tsx:137. `contains('line-clamp-2')).toBe(true)` | PASS |
| D30 | 34. The note of a sketch clip does the same | (none found). **Failing case:** the note in a bare `p` in SketchClipSheet.tsx shows whole and the sheet scrolls. Red probe green, 20 of 20 | FAIL (blocking) |
| D31 | 34. The model on the card of a gear item, and the models of the items connected to it | (none found). StageItemCard.test.tsx covers the note only. **Failing case:** either one in a bare `p` in StageItemCard.tsx:83 or :145 shows a 1,830-character model whole. Two red probes green, 46 of 46 each | FAIL (blocking) |
| D32 | 34. A tap elsewhere on the row opens the row | SetlistEntryRow.test.tsx:111 for the setlist, `toContain('after:inset-0')`. On the transition, gear and channel rows no unit test holds it, and a hit test needs a browser | routed to /visual-validation |
| D33 | 35. The select on the stage, in its colours | "offers a select in place of pills that do not fit on one line, on %s", organisms/ChordChartSwitcher.test.tsx:79. Red probe red | PASS |
| D34 | 36. The page is still, each column scrolls its bars | "scrolls the bars of each kanban column, and nothing around them", screens-fit.test.tsx:349, and BarsPage.test.tsx:91. Red probe red | PASS |
| D35 | 36. The board fits 1280 x 720 | layout | routed to /visual-validation |
| D36 | 37. Curve, button and totals pinned | "pins the energy curve in the header, so the rows alone scroll", routes/setlists/SetlistOrderPage.test.tsx:108. Red probe red | PASS |
| D37 | 38. A long venue or prize is smaller | "writes a venue and a prize past 40 characters smaller", routes/concerts/ConcertsLandingPage.test.tsx:151 | PASS |
| D38 | 38. The message shows what fits and opens whole | "shows the lines of a long message that fit, on a page that stays still, and opens it whole", ConcertsLandingPage.test.tsx:163 | PASS |
| D39 | 38. Two lines beside a poster | (none found). **Failing case:** `poster: 'room-left'` in ConcertTicket.tsx:129 drops the two-line limit. Red probe green, 24 of 24 | FAIL (blocking) |
| D40 | 38. The ticket fits the screen | layout | routed to /visual-validation |
| D41 | 39. A count in the header opens the list of who and why | "lists the free slots under a fixed header, with the missing calendars counted in it", routes/sessions/FindSlotPage.test.tsx:76 | PASS |
| D42 | 39. The slots alone scroll | browser scroll | routed to /visual-validation |
| D43 | 40. The address wraps in the bar sheet | BarsPage.test.tsx:109. `tagName).toBe('TEXTAREA')`. Red probe red | PASS |
| D44 | 40. Enter saves, a non-address is refused | "saves on Enter, and on no other key" and "refuses what is not an address, as an e-mail field does", molecules/WrappingEmailField.test.tsx. Red probe red | PASS |
| D45 | 40. Phone and e-mail each take a row | layout | routed to /visual-validation |
| D46 | 41. The table never slides sideways | "shares the width of the phone between the members", organisms/MasteryMatrix.test.tsx:78 | PASS |
| D47 | 41. Six members show whole at 375 px | layout | routed to /visual-validation |
| D48 | 42. The placeholder is `https://…/basic.ics` | (none found). **Failing case:** the long Google address comes back and is cut. Red probe green, 16 of 16 | FAIL (blocking) |
| D49 | 42. The placeholder fits the field | layout | routed to /visual-validation |
| D50 | 43. The field of a sheet gives way, what stands beside it holds | "lets the text field of a sheet give way, and holds every field beside it", screens-fit.test.tsx:312. `flexShrink).toBe('0')` on the neighbour | PASS |
| D51 | 43. No sheet scrolls with thirty lines, new task and transition included | browser scroll | routed to /visual-validation |
| D52 | 44. Every screen fits with names of 60 characters | layout | routed to /visual-validation |
| D53 | 3. The player takes the room left | layout | routed to /visual-validation |
| D54 | 6. The Notes tab of the edit form does not scroll | browser scroll | routed to /visual-validation |
| D55 | 7 and 18. The pinned headings hold while the list moves | browser scroll | routed to /visual-validation |
| D56 | 9. The setlists alone scroll in the sheet | browser scroll | routed to /visual-validation |
| D57 | 20. The buttons take their own line on the phone | layout | routed to /visual-validation |
| D58 | 37. Only the rows of the order scroll | browser scroll | routed to /visual-validation |
| D59 | 34. A line break the member typed still separates two lines | (none found). This is A07: `ReadableText` has no test with a line break in its text | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | No database write in the reviewed files | Check-then-write | `git diff --stat` on `apps/pragma/site` lists no `.service.ts`, `.repository.ts` or `.controller.ts`. The services the diff touches are in `api/`, reviewed apart | PASS |
| E02 | No module state added | Per-process state | The one new module-level collection is the constant `SECTIONS_FILLING_THE_SCREEN: ReadonlySet<SongEditSection>` at routes/catalog/song-edit-page.core.ts:19 | PASS |

## Blocking findings

- A07 and D59 — improvements, inspirations, sketch clips and take comments lose their line breaks. `whitespace-pre-line` on the clamped `p` of `ReadableText`, as its viewer already has, closes both with one test.
- D03 — no test holds the size of a page title past 120 characters.
- D06 — no test holds the breaks of an e-mail address in the registrations and the draw.
- D10 — no test holds Modifier as an icon on the phone.
- D13 — no test holds that a take on the song page says its date and venue.
- D14 — no test holds that a take on a session or in practice mode leaves them out.
- D27 — no test holds the two lines of the transition note in practice mode.
- D30 — no test holds the two lines of a sketch clip's note.
- D31 — no test holds the two lines of the gear models on the item card.
- D39 — no test holds the two lines of the message beside a poster.
- D48 — no test holds the short calendar placeholder.

The code is right today on every one of these but A07. Each D row needs one assertion.

## Non-blocking findings

- A06 — the e-mail fields of Account, Profil and of the public sign-up hide the end of a long address.

## Notes

- A06: does the rule on e-mail fields cover every field, or the bar sheet alone? The sentence reads both ways, so the spec should say which.
- The spec does not name one layout change of the diff. The catalog at 1024 px and up now has as many columns as fit at 22 rem each, in place of two, then three (organisms/CatalogList.tsx:12).
- `Select` writes nothing when its value matches no option, and atoms/Select.test.tsx says so on purpose. A native select showed its first option there. Can a bar keep a referent who left the band? If so its field now looks empty.
- The A07 and A06 measures ran on this commit's site, served by its own Vite against the local API, in Chromium at 375 x 667. The details text was rewritten in the answer of the API, and nothing was saved.
- "shows the missing session notice for a practice" in routes/sessions/SessionGearPage.test.tsx failed once in a probe run and passed on the next run with the same change. It passed in C01.

## Verdict: FAIL
