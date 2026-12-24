# Technical validation — Every Last Loop screen fits the screen it opens on

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (passed as `none`)
- Branch: claude/serene-ptolemy-trx06m
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T03:21:05+00:00
- Round: 1
- Reviewed: 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10
- Touched workspaces: @borso-app/last-loop-lepin (`site/` only; its `api/` changes belong to another feature and another report)

34 browser-only claims routed to /visual-validation; out of scope for this report. They are the fit at both sizes of behaviours 1 to 26, the calendar inside the screen (10), the two-line limit of the missing-fields note (27), the map heights (5, 6), the desktop columns (4, 5), the rendered size of the keypad keys (20) and the right edge of the settings at 375 px (25).

In the tables, `O/` is `apps/last-loop-lepin/site/src/components/organisms/`, `S/` is `apps/last-loop-lepin/site/src/`, and `T` is `S/screens-fit.test.tsx`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | The page is as high as the screen; footer gone; privacy link in the header, left of the language button | S/App.tsx:60, O/NavigationBar.tsx:149 | `flex h-dvh flex-col`; `<LegalTextLink document="privacy" look="header">` then `<LanguageToggle />`; `SiteFooter.tsx` deleted | PASS |
| A02 | 2 | Both legal texts open in a viewer with title, close button and text; opened above the form; closes to home from its address | S/components/molecules/TextViewer.tsx:44, S/routes/WaiverPage.tsx | `data-text-viewer`, `h-11 w-11` close button; `navigate(HOME_PATH)` | PASS |
| A03 | 2 | Wording word for word; version line and translation stay in the text | O/WaiverText.tsx, O/PrivacyText.tsx | `t('waiver.version', …)`, `t('waiver.translation')`; the catalogue diff touches no `privacy.*` or `waiver.*` body, only the dropped `eyebrow` keys | PASS |
| A04 | 3 | The picture of an unknown address shrinks | S/routes/NotFoundPage.tsx:22 | `min-h-0 max-w-full shrink` | PASS |
| A05 | 4 | "Shotgun" and "Tracé" tabs on a phone, side by side on desktop, one-line title without the logo | O/EditionAnnouncement.tsx:30 | `HOME_TABS = ['shotgun', 'course']`; `max-lg:hidden`; `whitespace-nowrap` on the `h1` | PASS |
| A06 | 5 | Third tab "Coureur", opened by a marker; the punch button stays under all three; `live-tab-*` ids stay | O/CourseCard.tsx:51, S/routes/SpectatorPage.tsx:222 | `pick(runnerSlug); setSelected('runner');`; the button sits after `CourseCard`; `ID_PREFIX = 'live'` | PASS |
| A07 | 5 | "Coureur" holds the card of the runner in focus | O/CourseCard.tsx:46 | `runner === undefined ? COURSE_VIEWS : COURSE_VIEWS_WITH_RUNNER`, but the page always passes an array. Failing case: a live edition with no ranked runner, tap "Coureur" → the panel is blank, with no message (probe run, `textContent` is `''`). Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| A08 | 6 | Banner on top, replay bar in the page, bottom navigation hidden | S/routes/ArchivedRacePage.tsx:107 | `data-hides-bottom-navigation`; `ReplayBar` is `shrink-0`, no longer `fixed` | PASS |
| A09 | 7 | Title and count stay; the cards are one list | S/routes/ArchivesPage.tsx:32 | `ul` with `overflow-y-auto` below the `header` | PASS |
| A10 | 8 | Smaller name, badge beside it, loop times scroll | O/RunnerProfileHeader.tsx:49, O/RunnerSplitsPanel.tsx:48 | `text-[22px]` then `{badge}`; `ol … overflow-y-auto` | PASS |
| A11 | 9 | The two titles of the sign-in panel go | O/SignInPanel.tsx:18 | `account: { heading: null, note: null, …}` | PASS |
| A12 | 10 | Tabs "Dossard" and "Mes infos", fields two per row, waiver on one row, "Compléter mes infos · 3", values survive a tab change | O/RegistrationFormTabs.tsx:65, O/RunnerProfileFields.tsx:25 | `t('shotgun.complete-details', { total: countGaps(gaps) })`; the form state lives above the tabs | PASS |
| A13 | 10, 14, *Product choices* | "The screen opens on 'Mes infos' while something is missing, and on 'Dossard' once complete, so the click at the opening stays one tap"; "A runner who filled the form earlier keeps one tap" | O/ShotgunForm.tsx:85, O/shotgun-card.core.ts:149, O/TeamJoinForm.tsx:52 | The opening tab is computed from defaults that always hold `hasAcceptedWaiver: false`, and the waiver counts as a gap, so `selectOpeningTab` never returns `'main'` on mount for a signed-in runner. Failing case: a signed-in runner with a complete saved profile opens `/shotgun` at the opening → "Mes infos" is selected, and "Dossard" shows "Compléter mes infos · 1". They tick the waiver, tap "Dossard", then tap the button. Same on `/e/7K2Q`, where `TeamJoinForm` passes a literal `false`. Both seen with a probe test (`aria-selected` of "Dossard" and of "Équipe" is `false`). Introduced: this branch | FAIL (blocking) |
| A14 | 11 | Signed out: card, choice, button, "Se connecter"; the panel replaces the card and has a back button | S/routes/ShotgunPage.tsx:93, O/SignInStep.tsx | `<Show when={isSigningIn}><SignInStep onBack=…>`; `common.action.back` | PASS |
| A15 | 11 | The back button returns to the screen left | S/routes/ShotgunPage.tsx:93 | `ShotgunForm` unmounts under the panel and holds its own state. Failing case: signed out, tap "Relais", type a team name, tap "Se connecter", tap "Retour" → "Solo" is selected and the team name is gone (probe run). Before this branch the panel sat under the form and nothing was lost. The spec does not name this case. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| A16 | 12 | After a click the card leaves; the receipts are one list; rank, time left and one button; `unclaimed-request` stays | O/UnclaimedRequestPanel.tsx:50 | `ul … overflow-y-auto` of `dl`s; `footer === 'sign-in'` / `'claim'` buttons | PASS |
| A17 | 12 | "the screen shows the reference" | O/UnclaimedRequestPanel.tsx:50 | Failing case: signed out, tap "Mon dossard" → the receipt lists format, status, rank and time left, no reference. None exists to show: `VOCABULARY.md` says the payment reference is drawn "at the claim of an unclaimed request, which has none". The spec line is what looks wrong. Fix size: one line of the spec | FAIL (non-blocking) |
| A18 | 13 | Already registered: only the status and its button | S/routes/ShotgunPage.tsx:114 | The card now renders inside `ShotgunForm`, which `isShotgunFormShown` withholds | PASS |
| A19 | 14 | Tabs "Équipe" and "Mes infos"; full team shows the roster and its message; `team-full` stays | S/routes/TeamJoinPage.tsx:57, :102 | `<SignInStep`; `testId="team-full"` under `canJoin && !canFillSeat`, after `{roster}` | PASS |
| A20 | 15 | Tabs "Inscription" and "Compte" with a registration; secondary links side by side | S/routes/AccountPage.tsx:19, O/RegistrationSummary.tsx | `ACCOUNT_TABS = ['registration', 'account']`; `grid auto-cols-fr grid-flow-col` | PASS |
| A21 | 16 | One-line heading; transfer and deadline on one line; team link and withdrawal side by side; "Virement" / "Règlement" tabs with a mark while unsigned | S/routes/PaymentPage.tsx:167, :192, O/PaymentInstructionsCard.tsx:44 | `isIncomplete: true`; `grid shrink-0 auto-cols-fr grid-flow-col`; `justify-between` row | PASS |
| A22 | 17 | One-line title, tighter rows, issuer note kept | O/ReceiptSheet.tsx:23 | `size="compact"`; the "Édition" row is removed | PASS |
| A23 | 18 | Roster scrolls alone, link under it | O/TeamRoster.tsx:35 | `ul … overflow-y-auto`, then `CopyRow` | PASS |
| A24 | 19 | No "Espace orga" bar; seven tabs and "Verrouiller" in 4 columns; first-tab rule kept | O/navigation-styles.ts:3, O/admin-tabs.core.ts:39 | `grid shrink-0 grid-cols-4 gap-1.5 lg:flex`; `edition?.status === 'setup' ? 'registrations' : 'punch'` | PASS |
| A25 | 20 | Place and mode on one row; tiles are the one list; keys at least 44 px; "Pointer" and "Annuler" fixed | O/PunchPanel.tsx:223, :267, O/BibKeypad.tsx:20 | `auto-cols-fr grid-flow-col`; `overflow-y-auto`; `min-h-11`; `shrink-0` bar | PASS |
| A26 | 21 | Switch "Coureurs · 26" / "Ajouter" | O/RunnerAdminPanel.tsx:44 | `useState<'list' \| 'add'>('list')` | PASS |
| A27 | 21 | The add form after a change of segment | O/RunnerAdminPanel.tsx:45 | `photoFile` outlives the unmounted file input. Failing case: "Ajouter", pick a photo, tap "Coureurs", tap "Ajouter" → the field reads as empty (probe run, `files.length` is 0) while the submit still uploads the first photo. The spec does not name this case. Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| A28 | 22 | "À valider", "DNF", "En course" with counts, one list at a time | O/DidNotFinishPanel.tsx:27 | `VIEWS = ['pending', 'out', 'in-race']`; `entriesByView[value].length` | PASS |
| A29 | 23 | Runners to correct are one list | O/CorrectionPanel.tsx:218 | `ul … overflow-y-auto` | PASS |
| A30 | 24 | Switch "Inscrits" / "Mot de passe"; counts above the list | O/RegistrationsPanel.tsx:49 | `useState<'list' \| 'password'>('list')`; the counts `p` precedes the `ul` | PASS |
| A31 | 25 | Four tabs, one save for all, mark on an invalid tab, lists scroll alone | O/RegistrationSettingsForm.tsx:95 | `isIncomplete: hasInvalidField(value, invalidFields)`; one `useForm` around the tabs | PASS |
| A32 | 26 | Switch between the two cards; loop length and GPX share a row; track in the GPX label; three buttons share a row; confirmations stay | O/SetupPanel.tsx:25, O/EditionFormFields.tsx:98, O/EditionEditForm.tsx:179 | `grid-cols-[104px_minmax(0,1fr)]`; `gpxLabel={t('admin.setup.gpx-current', …)}`; `globalThis.confirm` in `startRace` and `removeEdition` | PASS |
| A33 | 27 | Nine messages reworded, short names of missing fields | S/i18n/fr.json, S/i18n/en.json | All 18 strings compared with the table, identical; `"birth-date": "naissance"`, `"emergency-name": "contact d'urgence"` | PASS |
| A34 | 28 | Sixteen repeated texts go | S/i18n/fr.json, O/ShotgunCard.tsx:73, S/routes/PaymentPage.tsx:147, O/ReceiptSheet.tsx:23 | Fourteen lost their catalogue key; the seat line is under `<Show when={!isFull}>`; the `/paiement` heading has no eyebrow | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed site .ts and .tsx files>` | exit 0, no output | PASS |
| B02 | Assertions limited to `as const` and `as unknown`, no `any` | two greps over the changed files | no `any`; every `as` hit is English prose in a test title or a string | PASS |
| B03 | Standards checklist (08): "a size in the page's flow is built on `svh`, never `dvh`" | read in full | `flex h-dvh flex-col` at S/App.tsx:60. The root is neither an overlay nor a sheet. The page no longer scrolls, so the toolbar should not move under the thumb, hence non-blocking. T:324 pins the class. Introduced: this branch; Fix size: one line and its test | FAIL (non-blocking) |
| B04 | Standards checklist (05): "a route composes organisms and owns no layout primitive" | read in full | `<div className="grid shrink-0 auto-cols-fr grid-flow-col gap-2">` at S/routes/PaymentPage.tsx:192. The route also builds the whole waiver section inline. Introduced: the grid by this branch, the pattern pre-existing; Fix size: one file | FAIL (non-blocking) |
| B05 | Standards checklist (09): "a key's dotted path names the screen and the element" | read in full | `'admin.organiser-bar.lock'` at O/OrganiserSignOutButton.tsx:26, after this branch deleted `OrganiserBar.tsx`. Introduced: this branch; Fix size: one file and two catalogues | FAIL (non-blocking) |
| B06 | Standards checklist (01): "a boolean name is not negated" | read in full | `const isNotArchived =` at S/routes/ArchivedRacePage.tsx:198. Introduced: pre-existing; Fix size: one file | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin exec vitest run --project core --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --coverage --reporter=verbose` | 0; 24 files, 351 tests, 100 % coverage; `site/src/screens-fit.test.tsx` ran its 29 tests | PASS |
| C02 | @borso-app/last-loop-lepin | `scripts/mutate-changed.sh 95a0b8cc788213457d6e43ba4cf61ee678ee83bc apps/last-loop-lepin` | 0; 864 mutants killed, 0 survived | PASS |
| C03 | @borso-app/last-loop-lepin | every `*.utils.ts` has a sibling test | 31 files, none without | PASS |
| C04 | @borso-app/last-loop-lepin | `test:e2e` | not run: this feature changes no `api/` or `domain/` file. The branch's `api/` changes are the other report's | not applicable |

## D. Test coverage of spec

Rows D30 to D38 were checked by breaking the source and running `screens-fit.test.tsx`, `App.test.tsx` and `PunchPanel.test.tsx`. No other test file renders these screens. Each break left all 44 tests green.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. Frame, no footer, header link | `'1. holds every page in the height of the screen…'` T:321, `expect(screen.queryByRole('contentinfo')).toBeNull()` | PASS |
| D02 | 2. Viewer above the form, typed value kept | `'2. opens the waiver above the form…'` T:331, `.value).toBe('Dominique')` | PASS |
| D03 | 2. Closes to home from its address; `h1` kept | `'2. closes a legal text opened from its address…'` T:345, `expect(window.location.pathname).toBe('/')` | PASS |
| D04 | 3. Picture shrinks | T:354, `toContain('min-h-0')` | PASS |
| D05 | 4. Two phone tabs | T:361, `toEqual(['Shotgun', 'Tracé'])` | PASS |
| D06 | 5. Marker opens "Coureur"; punch button in all three; one list per tab | T:372, `getAttribute('aria-selected')).toBe('true')`, `expect(listScrollers()).toEqual(['ul'])` | PASS |
| D07 | 6. Navigation hidden, replay bar in the page | T:392, `closest('[data-hides-bottom-navigation]')).not.toBeNull()` | PASS |
| D08 | 7. One list under a title that stays | T:402, `expect(list?.querySelector('h1')).toBeNull()` | PASS |
| D09 | 8. Badge beside the name, loop times scroll | T:412, `expect(listScrollers()).toEqual(['ol'])` | PASS |
| D10 | 9. Panel with no title, submit id kept | T:422, `queryAllByRole('heading')).toEqual([])` | PASS |
| D11 | 10. Opens on "Mes infos" when something is missing; gap count; values kept | T:428, `tap('button', 'Compléter mes infos · 3')` and the value assertion | PASS |
| D12 | 10, 14. Opens on "Dossard" / "Équipe" once complete | (none found). `selectOpeningTab` is tested alone with an empty gap list, an input neither form ever gives it on mount. No screen test opens with a complete profile, which is how A13 passed | FAIL (blocking) |
| D13 | 11. Panel replaces the card, and back | T:440, `queryByRole('heading', { name: 'Shotgun' })).toBeNull()` | PASS |
| D14 | 12. Signed out: receipts and one button, one list | T:449, `toEqual(['Se connecter'])` | PASS |
| D15 | 13. Status and button only | T:473, `queryByText(/dossards solo/)).toBeNull()` | PASS |
| D16 | 14. Roster and details in two tabs | T:479, `toEqual(['ul'])` then `toEqual([])` | PASS |
| D17 | 15. Two account tabs | T:489, `queryByRole('button', { name: 'Déconnexion' })).toBeNull()` | PASS |
| D18 | 16. Transfer and waiver tabs, mark | T:498, `getByRole('img', { name: 'À compléter' })` | PASS |
| D19 | 17. Issuer note kept, "Édition" row gone | T:512, `queryByText('Édition')).toBeNull()` | PASS |
| D20 | 18. Roster scrolls above the link | T:519, `expect(link.closest('ul')).toBeNull()` | PASS |
| D21 | 19. Seven tabs and the lock in one grid; first-tab rule | T:529, the eight names in order; `admin-tabs.core.test.ts` for the rule | PASS |
| D22 | 20. Tiles scroll, keypad does not | T:547, `toEqual(['ul'])` then `toEqual([])` | PASS |
| D23 | 21. List and form separated | T:559, `queryByLabelText('Dossard')).toBeNull()` | PASS |
| D24 | 22. One list at a time, with counts | T:570, `getAllByRole('button', { name: 'Marquer abandon' })).toHaveLength(2)` | PASS |
| D25 | 23. One list, runner open or not | T:581, `expect(listScrollers()).toEqual(['ul'])` twice | PASS |
| D26 | 24. Entries and password separated | T:591, `expect(counts.closest('ul')).toBeNull()` | PASS |
| D27 | 25. Four tabs, one save, mark, values kept | T:602, `toMatch(/x$/)`; breaking the mark turns it red | PASS |
| D28 | 26. Two cards, GPX label, one row of buttons | T:627, `expect(save?.parentElement).toBe(start?.parentElement)` | PASS |
| D29 | 27. Nine messages within 80 characters, both languages | T:642, `expect(tooLong).toEqual([])` | PASS |
| D30 | 12. Signed in, the receipt shows the button that claims it | (none found). Drop the `footer === 'claim'` button (O/UnclaimedRequestPanel.tsx:85) → a signed-in runner cannot claim the click, tests green | FAIL (blocking) |
| D31 | 14. A full team shows the roster and its message, `team-full` stays | (none found). Never render the ticket (S/routes/TeamJoinPage.tsx:102) → no message on a full team, tests green. `FULL_TEAM` is only opened on `/equipe` | FAIL (blocking) |
| D32 | 14. Signed out, "Se connecter" replaces the panel | (none found). Make the button do nothing (S/routes/TeamJoinPage.tsx) → an invited runner cannot sign in from the link, tests green | FAIL (blocking) |
| D33 | 11. Signed out, the solo or relay choice shows | (none found). Hide the choice when signed out (O/ShotgunForm.tsx:146) → no relay click possible signed out, tests green | FAIL (blocking) |
| D34 | 22. Actions unchanged in "À valider" and "DNF" | (none found). Remove `confirmOut(entry)` (O/DidNotFinishPanel.tsx:153) → "Valider DNF" does nothing, tests green. The actions had no screen test before either | FAIL (non-blocking) |
| D35 | 10. Fields two per row | (none found). Drop `grid-cols-2` (O/RunnerProfileFields.tsx:25) → one field per row, tests green. The visual pass also sees it | FAIL (non-blocking) |
| D36 | 28. Seat line gone once every seat is taken | (none found). Show the line always (O/ShotgunCard.tsx:73) → "0/22 dossards solo" beside "Complet", tests green | FAIL (non-blocking) |
| D37 | 28. Reference gone above the title of `/paiement` | (none found). Pass it back as the eyebrow (S/routes/PaymentPage.tsx:147) → the reference shows twice, tests green | FAIL (non-blocking) |
| D38 | 28. The texts of `/equipe`, `/recu` and the sign-in panel | T:662, `queryByText('Règlement signé par tous')).toBeNull()`; T:512; T:422 | PASS |
| D39 | 28. The other dropped texts | **structural:** their keys are gone from `S/i18n/fr.json` and `en.json` (`archives.eyebrow`, `account.eyebrow`, `shotgun.opened-at`, `runner-profile.eyebrow`, `runner-profile.last-seen`, `admin.organiser-bar.title`, `admin.runners.title`, `admin.registrations.title`, `account.registration.title`), so no screen can print them | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this feature | Does it write to a database or keep state across requests? | Its diff is `site/` only. `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` over the changed files prints nothing. The `api/` writes of the branch are in the other report | PASS |

## Blocking findings

- A13 — `/shotgun` and `/e/<code>` never open on "Dossard" / "Équipe" for a signed-in runner with a complete saved profile, because the unticked waiver always counts as missing. The click at the opening costs three taps, where the spec promises one.
- D12 — No screen test opens either form with a complete profile.
- D30 — No test shows the button that claims a click once signed in.
- D31 — No test opens a join link of a full team.
- D32 — No test signs in from a join link.
- D33 — No test reads the solo or relay choice signed out.

## Non-blocking findings

- A07 — "Coureur" tab is blank when no runner is ranked.
- A15 — "Se connecter" then "Retour" on `/shotgun` loses the relay choice and the team name.
- A17 — The spec asks for a reference an unclaimed click does not have; the spec line needs the fix.
- A27 — The photo picked in "Ajouter" is still sent after the field shows empty.
- B03 — `h-dvh` on the page root, where the standard asks for `svh`.
- B04 — `PaymentPage` owns layout.
- B05 — `admin.organiser-bar.*` keys name a deleted bar.
- B06 — `isNotArchived` is a negated boolean (pre-existing).
- D34 — No test of the actions in "À valider" and "DNF".
- D35 — No test of the two fields per row.
- D36 — No test that the seat line goes once full.
- D37 — No test that the reference above the `/paiement` title is gone.

## Notes

- A13 has two readings, and the spec should settle it. Either the waiver does not count when choosing the opening tab, which still leaves it to tick in "Mes infos", or the waiver is kept from an earlier visit. Only a form that is complete on opening gives one tap.
- Signing in from the receipt screen also claims the click at once (`onSignedIn={claimEveryRequest}`, S/routes/ShotgunPage.tsx:93). The spec does not mention it, it predates this branch, and removing it leaves the tests green. Should the spec name it?
- Does the "Corrections" card title repeat the "Corrections" tab above it? The spec's list of sixteen does not include it.
- The spec refers to a *Questions* section ("except the one named under *Questions*") that it does not contain.

## Verdict: FAIL
