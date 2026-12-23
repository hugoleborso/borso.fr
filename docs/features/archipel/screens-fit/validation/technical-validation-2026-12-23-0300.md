# Technical validation — Every Archipel screen fits, with no unnecessary text

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1 change)
- Branch: claude/serene-ptolemy-trx06m
- Base: 95a0b8cc788213457d6e43ba4cf61ee678ee83bc
- Run at: 2026-12-23T03:10:02+00:00
- Round: 1
- Reviewed: 8311f3d8198ae730d1bfd69b508bb55fe5cd9e10
- Touched workspaces: @borso-app/archipel (site only)

The brief leaves `apps/archipel/api` and the other apps to another report, so no row below judges them. The files are taken from the diff.
9 use cases routed to /visual-validation; out of scope for this report. They are the D rows marked so.
Paths are relative to `apps/archipel/site/src/` unless they start at the root. `organisms/` stands for `components/organisms/`, `molecules/` for `components/molecules/`, `atoms/` for `components/atoms/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1 | The rules open full screen with the title, seven rules and the close button, in `data-text-viewer` | organisms/RulesViewer.tsx:24-54 | `className="bg-paper pt-safe px-safe fixed inset-0 z-30"`, `<ol data-text-viewer`, `RULE_KEYS` of seven keys, one `IconButton concept="ui.close"` | PASS |
| A02 | B1 | The rule texts do not change | i18n/fr/common.json:35, i18n/en/common.json:35 | The diff of both files adds only `"close": "Fermer les règles"` and `"close": "Close the rules"` | PASS |
| A03 | B2 | The create form opens in `SheetPanel`, the list stays on the page | organisms/groups/GroupsScreen.tsx:72-81 | `{isCreating && canCreate ? (<SheetPanel dim="light" label={t('create.open')} reach="screen"` | PASS |
| A04 | B3 | « Dernières parties » leaves the ranking tab | organisms/groups/GroupScreen.tsx:181 | `{!isLeaderboard && games.length > 0 ? (`; `RECENT_GAME_COUNT` and `games.recent` are deleted | PASS |
| A05 | B3 | Header, tabs and replay button stay, only the list between scrolls | organisms/groups/GroupScreen.tsx:97, 164-168, 184-187, 209 | `<PageShell>` (`h-full min-h-0`), `relative flex min-h-0 flex-col gap-1 overflow-y-auto`, `<ActionRow>` outside both tabs | PASS |
| A06 | B4 | « Inviter » opens a sheet with the invitation, the members and « Quitter le groupe » | organisms/groups/GroupScreen.tsx:223-250, GroupMembersPanel.tsx:55-63 | `<SheetPanel dim="light" label={t('invite.open')}` holds the `Send` button and `<GroupMembersPanel … />`, which draws `{t('members.leave')}` | PASS |
| A07 | B4 | Only the members scroll | organisms/groups/GroupMembersPanel.tsx:21-26 | `<TableCard label={t('members.title')} isShrinkable>`, `relative flex min-h-0 flex-col gap-1 overflow-y-auto` | PASS |
| A08 | B4 | « Toute personne qui s'assoit… » is deleted | i18n/fr/groups.json, i18n/en/groups.json | `members.howToJoin` removed from both, no reader left (`grep`) | PASS |
| A09 | B5 | The summary opens the same form in a sheet | organisms/history/GameSummaryScreen.tsx:179-187 | `<SheetPanel dim="light" label={t('summary.makeGroup')}` around `<CreateGroupForm fromGame={code}` | PASS |
| A10 | B6 | The key moments take the height left and scroll alone | organisms/history/GameSummaryScreen.tsx:67, 138-141 | `<PageShell>`, `relative flex min-h-0 flex-1 flex-col gap-1.5 overflow-y-auto` | PASS |
| A11 | B7 | The sentence, the heading and « ou » leave the sign-up; the sentence leaves the guest sign-in | organisms/account/AccountScreen.tsx:98-107 | `'sign-up': (<>{quickSignIn}<SignUpForm …`; `guest.explanation` and `signUp.title` deleted from both catalogues | PASS |
| A12 | B8 | Six colours on one row of discs, names for a screen reader only | organisms/account/ProfilePanel.tsx:120-135 | `grid grid-cols-6 gap-1`, `<ColourSwatch colour={colour} size="profile" />` (`size-[45px]`), `<span className="sr-only">` | PASS |
| A13 | B9 | One notice at a time, the latest replaces the one before, the reminder returns at the next visit | organisms/account/ProfilePanel.tsx:72-76, 158 | `const notice = latest ?? welcome ?? reminder;`, drawn once; `latest` starts at `null` on each mount | PASS |
| A14 | B10 | The log list is the positioned parent of its hidden sentences | organisms/LogSheet.tsx:68-71 | `relative flex max-h-[60dvh] flex-col gap-1.5 overflow-y-auto` | PASS |
| A15 | B10 | The same holds for the lists of behaviours 3, 4 and 6 | organisms/groups/GroupScreen.tsx:166, 186; GroupMembersPanel.tsx:25; history/GameSummaryScreen.tsx:140 | Each class string opens with `relative` | PASS |
| A16 | B11 | A group row draws only the discs that fit | molecules/groups/GroupRow.tsx:24, 41-50; molecules/history/SeatStack.tsx:36-72 | `<span className="flex min-w-12 flex-1">` around the fitted `SeatStack`; `isFitted` is gone because both callers now fit | PASS |
| A17 | B12 | The create and join screens lose their own scroll area | organisms/CreateRulesScreen.tsx:46, CreateSeatsScreen.tsx:58, JoinScreen.tsx:56 | `<div className="flex flex-1 flex-col gap-[5px]">` | PASS |
| A18 | B12 | Lobby, log and victory name their list on the disable line; `ScreenView` and `SheetPanel` give the short phone reason | organisms/LobbyScreen.tsx:174, LogSheet.tsx:69, VictoryScreen.tsx:79; atoms/ScreenView.tsx:20, SheetPanel.tsx:28 | `-- the one list of the lobby, its seats`, `-- holds a phone shorter than 667 px, …` | PASS |
| A19 | B12 | `.oxlintrc.json` lists none of the eight files | .oxlintrc.json:594-601 | The `off` override holds the tests and `apps/talos/…/NeighbourList.tsx`, and the one at :603-611 two scene pages of pragma | PASS |
| A20 | B13 | The sixteen texts read as the table says, in both languages | i18n/{fr,en}/{account,cities,game,groups,history}.json | A script compared the 32 strings. 31 are identical. `groups:list.emptyWithoutSession` in French differs only by the no-break spaces inside « » | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 34 changed `.ts` and `.tsx` files of the site | exit 0, nothing printed | PASS |
| B02 | No `any`, no type assertion | `grep -nP` for `any` and for `as` other than `as const` and `as unknown`, same files | Only the word "as" in test titles | PASS |
| B03 | Types | `pnpm --filter @borso-app/archipel run typecheck` | exit 0 | PASS |
| B04 | Standards checklist: "`reviewer` checks that the reason on a disable comment is a claim about that line which a reader can check" (standard 12) | read in full | `holds a phone shorter than 667 px, where a page that fits at 375 by 667 would lose its last button` at atoms/ScreenView.tsx:20. The line also scrolls the list of « Groupes » at every size: GroupsScreen.tsx:28 is `<PageShell isScrollable>` (`min-h-full shrink-0`) and its `<ul>` has no scroll of its own. A reader who trusts the reason and drops the class on tall phones cuts the groups below the fold. Introduced: this branch, in the words behaviour 12 asks for; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist: every other `reviewer` bullet that applies to a site file | The 22 changed source files read in full against the bullets of standards 01, 02, 03, 05, 06, 07, 08, 09 and 12 | No finding. No `VOCABULARY.md` or `INVARIANTS.md` of archipel changed | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/archipel | `pnpm --filter @borso-app/archipel exec vitest run --project core --changed 95a0b8cc788213457d6e43ba4cf61ee678ee83bc --coverage --reporter=verbose` | 0. 56 files, 617 tests, coverage 100 %. The feature's own files ran: SheetPanel, GroupRow, CreateRulesScreen, CreateSeatsScreen, LogSheet, SettingsScreen, AccountScreen, GroupScreen, GroupsScreen, GameSummaryScreen, card-help, i18n-names | PASS |
| C02 | @borso-app/archipel | `test:e2e` | not run: this feature changes no `api/` or `domain/` file. The `api/` files of the branch belong to the other report | PASS |
| C03 | @borso-app/archipel | `scripts/mutate-changed.sh` | not run: this feature changes no `.core`, `.utils` or `.adapter` module | PASS |
| C04 | @borso-app/archipel | Each `*.utils.ts` has a sibling test | none missing (`find`) | PASS |

## D. Test coverage of spec

"Probe" means the code was changed to break the claim, the tests of `organisms/groups`, `organisms/account`, `organisms/history`, `LogSheet` and `shared-surfaces` were run, and the file was restored. A control probe (removing `relative` from `LogSheet`) turned its test red.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: full screen with title, seven rules, close button and nothing else; only the text scrolls | `opens the seven rules in a full-screen text viewer that holds nothing else, and closes it from its button or Escape` at organisms/SettingsScreen.test.tsx:92; `expect(text?.querySelectorAll('li')).toHaveLength(7)` :108 | PASS |
| D02 | B2: the form opens in a sheet over the unchanged list | `asks for the name of a new group in a sheet over the list, …` at organisms/groups/GroupsScreen.test.tsx:97; `expect(sheet?.querySelector('form')).not.toBeNull()` | PASS |
| D03 | B2: the page does not scroll with the sheet open | routed to /visual-validation | routed to /visual-validation |
| D04 | B3: « Classement » holds the ranking alone, « Parties » the games, one scrolling list each | `shows the ranking alone on its tab and the games on theirs, …` at organisms/groups/GroupScreen.test.tsx:194; `expect(document.body.textContent).not.toContain(translate('games.all'))` | PASS |
| D05 | B3: the replay button is there on both tabs | (none found) The only test that reads `start.again` stays on « Classement » (GroupScreen.test.tsx:158). Probe: `ActionRow` drawn on the ranking tab only, so a tap on « Parties » removes « Rejouer »; 82 of 82 tests stay green | FAIL (blocking) |
| D06 | B3: header, tabs and button do not move while the list scrolls | routed to /visual-validation | routed to /visual-validation |
| D07 | B4: the sheet holds the invitation button and the members, whose list alone scrolls | `opens the members in a sheet whose one scrolling list is the members, …` at organisms/groups/GroupScreen.test.tsx:209; `expect(lists.map((list) => list.tagName)).toStrictEqual(['UL'])` :219 | PASS |
| D08 | B4: the sheet holds « Quitter le groupe » | (none found) No test in the site reads `members.leave`. Probe: the label removed from its button; 82 of 82 tests stay green | FAIL (blocking) |
| D09 | B4: « Toute personne… » is gone | **structural:** the key no longer exists in i18n/fr/groups.json, and `t()` keys are typed | PASS |
| D10 | B4: the sheet fits at both sizes | routed to /visual-validation | routed to /visual-validation |
| D11 | B5: the form opens in a sheet from the summary | `shares the link of the summary from its header, …` at organisms/history/GameSummaryScreen.test.tsx:158; `document.querySelector('[role=dialog] form button[type="submit"]')` :184 | PASS |
| D12 | B6: the moments are the one scrolling list, in a page of fixed height | `scrolls its key moments alone, so the board and the buttons stay in view` at organisms/history/GameSummaryScreen.test.tsx:135; `.toStrictEqual(['UL'])` :144, `.toContain('h-full')` :146 | PASS |
| D13 | B7: no second title and no « ou » on the sign-up | `opens the sign-up on its fields, …` at organisms/account/AccountScreen.test.tsx:447; `expect(screen.queryByText(translate('signIn.or'))).toBeNull()` :454 | PASS |
| D14 | B7: « Tes parties… » leaves both forms | **structural:** `guest.explanation` no longer exists in either account.json, and `t()` keys are typed | PASS |
| D15 | B7: the sign-up fits with a notice of two lines | routed to /visual-validation | routed to /visual-validation |
| D16 | B8: one row of six, names for a screen reader only | `draws the six colours on one row of discs, …` at organisms/account/AccountScreen.test.tsx:438; `.toContain('grid-cols-6')` :442, `.toBe('sr-only')` :444 | PASS |
| D17 | B8: discs of 44 px or more, and the page fits | routed to /visual-validation | routed to /visual-validation |
| D18 | B9: address to confirm, « Profil enregistré », sent e-mail and refusal replace one another | `shows the unconfirmed address until something happens, then only the latest result, refusals included` at organisms/account/AccountScreen.test.tsx:403; `expect(readNotices()).toStrictEqual([translate('profile.saved')])` :425 | PASS |
| D19 | B9: the welcome after a sign-up shares that one place | (none found) The test at AccountScreen.test.tsx:186 finds `signUp.sent` and never counts the notices. Probe: the welcome drawn with « address to confirm » above it, the stack of two the spec measured at 890 / 667; 82 of 82 tests stay green | FAIL (blocking) |
| D20 | B9: the address to confirm comes back at the next visit | Same test, first assertion on a fresh mount: `toStrictEqual([translate('profile.emailUnverified')])` :422 | PASS |
| D21 | B10: the log list contains its hidden sentences | `holds the hidden sentences of its lines inside the list, …` at organisms/LogSheet.test.tsx:93; `.toContain('relative')` :105 | PASS |
| D22 | B10: the same holds for the lists of behaviours 3, 4 and 6 | (none found) Each ranking row holds a `sr-only` sentence (molecules/groups/LeaderboardItem.tsx:36), so the ranking has the same exposure as the log. Probe: `relative` removed from the ranking list; 82 of 82 tests stay green | FAIL (blocking) |
| D23 | B10: the dialog has no blank under its last line | routed to /visual-validation | routed to /visual-validation |
| D24 | B11: twelve members give up discs, not the name | `gives the name its whole width first and counts the members the rest has no room for` at molecules/groups/GroupRow.test.tsx:41; chips `'+12'` to `'+7'` | PASS |
| D25 | B11: the name is readable at 375 px | routed to /visual-validation | routed to /visual-validation |
| D26 | B12: the two create screens hold no scroll area | `holds no scrolling area of its own, so a short phone scrolls the page alone` at organisms/CreateRulesScreen.test.tsx:67 and CreateSeatsScreen.test.tsx:122; `toHaveLength(0)` | PASS |
| D27 | B12: `JoinScreen` holds none, and every scroll area left says why | **structural:** `"borso/no-vertical-scroll-container": "error"` at .oxlintrc.json:565, with no archipel source file in its `off` list, refuses an area without a reason on its line | PASS |
| D28 | B12: create, seats and join fit at both sizes | routed to /visual-validation | routed to /visual-validation |
| D29 | B13: no text passes 80 characters outside the viewer | `hold no text over 80 characters, except the rules, which open in their own viewer` at i18n/i18n-names.test.ts:92; `.length > 80 && !rules.has(text)` :99 | PASS |
| D30 | B13: the card texts stay short sentences | `says in at most two short sentences what %s does` at i18n/card-help.test.ts:109; `toBeLessThanOrEqual(LONGEST_TEXT)` :112 | PASS |
| D31 | B13: « invité » stays in the refused sign-up | `keeps a guest a guest when the confirmation cannot leave, …` at organisms/account/AccountScreen.test.tsx:157; `expect(translate('signUp.notSent')).toContain('invité')` | PASS |
| D32 | B4 and B5, video paths: the members sheet and the summary sheet close | (none found) Probe: each `onDismiss` replaced by a no-op; 82 of 82 tests stay green. `GroupsScreen.test.tsx:97` covers the same gesture on the third sheet | FAIL (non-blocking) |
| D33 | B6: the board and the buttons stay in view with ten moments | routed to /visual-validation | routed to /visual-validation |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in this feature | Does it write to a database or keep shared state? | The feature's diff holds no `api/` or `domain/` file. The only state it adds is `useState` in a mounted component, such as `const [latest, setLatest] = useState<ProfileNotice | null>(null)` at organisms/account/ProfilePanel.tsx:72. The `api/` write paths of the branch belong to the other report | PASS |

## Blocking findings

- D05 — no test sees the replay button on « Parties », which behaviour 3 keeps on both tabs.
- D08 — no test sees « Quitter le groupe » in the members sheet.
- D19 — no test counts the notices after a sign-up, so the welcome can stack on the address to confirm again.
- D22 — no test holds the ranking list as the positioned parent of its hidden sentences, the defect behaviour 10 fixes.

## Non-blocking findings

- B04 — the reason on `ScreenView`'s scroll area leaves out that it also scrolls the list of « Groupes » at every size.
- D32 — no test closes the members sheet or the summary's group sheet.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- The four blocking rows are missing tests, not wrong behaviour. The code read for A05, A06, A13 and A15 does what the spec says today. They are graded blocking because each is an explicit claim of the spec that a probe broke with the suite green.
- D22 covers the four lists behaviour 10 names. Only the ranking was probed, because it is the one whose rows were seen to hold a `sr-only` sentence.
- The first run of C01 wrote its log to a scratchpad path another agent also wrote to. It was discarded, and C01 reports a second run in a directory of its own.
- `RulesViewer` leaves the keyboard focus on the row that opened it, as `SheetPanel` does. Should a full-screen viewer take the focus?

## Verdict: FAIL
