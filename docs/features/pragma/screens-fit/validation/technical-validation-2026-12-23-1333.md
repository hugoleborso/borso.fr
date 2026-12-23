# Technical validation — Every pragma screen fits

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/serene-ptolemy-trx06m
- Base: a4751597a99781248c427dc5ffb70139b451c3fe (merge base with origin/main; this round diffs from b1211e6be3b062c6fcc93ee507cd383bb762d0ea)
- Run at: 2026-12-23T13:46:03Z
- Round: 2
- Reviewed: c9af3b34ab381b9cd20cc383d0a4a6c04c36a6bf
- Touched workspaces: @borso-app/pragma (`site` only here, its `api` is reviewed apart)

This report reads `git diff b1211e6b..c9af3b34 -- apps/pragma/site` and the same range of the spec. No merge sits in that range.

**Out of scope.** The coordinator said during the review that the operator refused the new landing. `ConcertTicket.tsx`, `ConcertsLandingPage.tsx`, its test and `PreviewImage.tsx` go back to `origin/main`, and `TicketPerforation.tsx` is deleted. Behaviour 38 becomes an exception that may scroll, and behaviour 46 is gone. This report gives no finding on those files or those two behaviours. That commit was not on the branch at the reviewed SHA, so it is not reviewed here.

2 claims routed to /visual-validation; out of scope for this report. They are the fit of every screen with long names (behaviour 44) and the room of the practice takes (behaviour 33).

Paths are relative to `apps/pragma/site/src/`, and `organisms/`, `molecules/` and `atoms/` stand for their folder under `components/`.

"Red probe" means one place of the source was changed, the named test file was run, and the file was restored. Red means a test failed, so the test holds the claim.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Names, 45 | The name of a song carries no clamp and no ellipsis, and a closed select is "the one place besides a text field where a name may lose its end" | organisms/PracticeNextSong.tsx:14, drawn by routes/sessions/PracticeModePage.tsx:256 | `<ReadableText … fit="one-line-when-short"` around "Ensuite : title · artist". **Failing case:** practice mode at 375 x 667, the next song having a 51-character title, the longest length in production. Measured in Chromium: the line reads "Ensuite : Une chanson de cinquante et un…", 20 px shown of 40. The commit round 1 read drew this line in a plain `p`, whole. The screenshot shows free room under the line. A tap opens it whole, but the spec grants that to a long free text, not to a name | FAIL (blocking) |
| A02 | 45 | A closed select shows two lines at most, and its open list holds whole names | atoms/Select.tsx:54 | `className="line-clamp-2 min-w-0 leading-tight break-words"`, over a native `select` whose options are not clamped | PASS |
| A03 | Names against 45 | The two rules on a closed select agree | spec.md:87 and spec.md:235 | Line 87 still says "A closed select shows its chosen option whole". Line 235 says "two lines at most". **Failing case:** an option that needs three lines is right by one and wrong by the other. The code follows 45 | FAIL (non-blocking) |
| A04 | Names | A bar whose referent left the band says "ancien membre" | molecules/BarQualificationFields.tsx:81, :93 | `...(isOwnerGone ? [{ value, label: t('takes.formerMember') }] : [])`, and i18n/fr.json:1038 `"formerMember": "ancien membre"` | PASS |
| A05 | Names | A practice names the concert it prepared once that concert is over | routes/sessions/session-page.core.ts, `listPreparableConcerts` | `upcoming.has(session) \|\| session.id === preparedConcertId` | PASS |
| A06 | Names | A practice says "séance supprimée" when that concert was deleted | organisms/SessionDetail.tsx:223, molecules/PracticeReadView.tsx | `isRecordGone(sessions, session.preparedConcertId ?? '')`, then `label: t('takes.unknownSession')`, and i18n/fr.json:1037 `"unknownSession": "séance supprimée"` | PASS |
| A07 | 1 | `ReadableText` keeps the line breaks the member typed | molecules/ReadableText.tsx:44 | `'m-0 whitespace-pre-line wrap-anywhere'` | PASS |
| A08 | 44 | Long names are written smaller to fit, never cut | molecules/Sheet.tsx:35, organisms/SongDetailHeader.tsx:21, molecules/HolderTileGroup.tsx:18 | `long: 'font-display text-body …'`, `long: 'text-meta sm:text-body'`, `long: 'break-words text-label'`, none with a clamp | PASS |
| A09 | 2 | From 1024 px the catalog has as many columns as fit, each at least 22 rem wide | organisms/CatalogList.tsx:12 | Unchanged since round 1, which read it and noted that the spec did not name it. The spec now does | PASS |

## Round-1 findings (round 2 only)

Every probe named here was run on this commit.

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A07 and D59, line breaks lost | `f8577da7b` molecules/ReadableText.tsx:44, test at ReadableText.test.tsx:25. Red probe red | PASS |
| R02 | D03, size of a title past 120 characters | PageHeader.test.tsx:64, `expect(title.classList.contains('text-meta')).toBe(true)`. Red probe red | PASS |
| R03 | D06, breaks of an address in the registrations and the draw | ConcertRegistrationsCard.test.tsx:114, `expect(address.innerHTML).toBe(breakableAddress)`. Two red probes red | PASS |
| R04 | D10, Modifier as an icon | SongDetailHeader.test.tsx:74, `classList.contains('max-sm:sr-only')`. Red probe red | PASS |
| R05 | D13, a take on the song page says date and venue | SongDetailPage.test.tsx:361, `toMatch(/24.*2026.*Le Petit Bain…/)`. Red probe red | PASS |
| R06 | D14, a take on a session or in practice mode leaves them out | SessionDetailPage.test.tsx:242 and PracticeModePage.test.tsx:184, `toMatch(/^3:20\s· Hugo$/)`. Two red probes red | PASS |
| R07 | D27, transition note on two lines | PracticeModePage.test.tsx:158, now over both notes. Red probe red | PASS |
| R08 | D30, note of a sketch clip | screens-fit.test.tsx:239. Red probe red | PASS |
| R09 | D31, models on the card of a gear item | screens-fit.test.tsx:257 and :268. Two red probes red | PASS |
| R10 | D39, two lines beside a poster | Behaviour 38 and its files left the scope, see the preamble | not reviewed |
| R11 | D48, short calendar placeholder | CalendarFeedForm.test.tsx:60, `toBe('https://…/basic.ics')`. Red probe red | PASS |
| R12 | A06, e-mail fields of the profile and the sign-up. Dismissed by the spec, which says they "keep the browser's autofill" | The reason holds: `autoComplete="email"` at organisms/ContactDetailsForm.tsx:67 and organisms/ConcertSignUpSheet.tsx:109 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 39 changed `.ts` and `.tsx` files | exit 0 | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | Four matches of "any", all words in test titles | PASS |
| B03 | "every screen holds together at 375 pixels" (05) | molecules/SongLineupChips.tsx:40 | **Failing case:** the Info tab of a song nobody plays, at 375 x 667. `<NoLineupNotice />` has no grid row, so it sits on the title's row and widens the second column. Measured in Chromium: the pencil stands alone at the middle of the row below, near x = 240, instead of at the right edge beside the notice. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B04 | The other `reviewer` bullets | Changed source files in scope read against each | No other finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed b1211e6be3b062c6fcc93ee507cd383bb762d0ea --coverage --reporter=verbose --maxWorkers=1` | 0. 121 files, 978 tests, coverage 100 % | PASS |
| C02 | @borso-app/pragma | `test:e2e` | not run: the api is reviewed apart, by the brief | not run |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh b1211e6be3b062c6fcc93ee507cd383bb762d0ea apps/pragma/site` | 0. 170 of 170 mutants killed in `missing-record.utils.ts` and `session-page.core.ts` | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` of the site has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 45. A closed select shows two lines at most | "writes the chosen name on two lines at most, and keeps every option whole in its open list" at atoms/Select.test.tsx:14, `expect(chosen?.classList.contains('line-clamp-2')).toBe(true)`. Red probe red | PASS |
| D02 | 45. The names are whole in the open list | Same test, `expect([...select.options].map((option) => option.textContent)).toEqual([…])` | PASS |
| D03 | Names. "ancien membre" for a referent who left | "says the owner of a bar is a former member once that member left the band" at routes/bars/BarsPage.test.tsx:128, `toBe('former member')`. Red probe red | PASS |
| D04 | Names. A practice names a concert that is over | "names the concert it prepared once that concert is over" at routes/sessions/SessionDetailPage.test.tsx:468, `toMatch(/2025.*Le Petit Bain$/)`. Red probe red | PASS |
| D05 | Names. "séance supprimée" for a deleted concert | "says so when the concert it prepared was deleted" at routes/sessions/SessionDetailPage.test.tsx:477, `toBe('session removed')`. Red probe red | PASS |
| D06 | Names, 45. No name is cut elsewhere | "cuts no name in any component but the closed select" at screens-fit.test.tsx:70 lists the files that hold a clamp class. It cannot see a name passed to `ReadableText`. PracticeModePage.test.tsx:176 asserts the opposite of the spec, `expect(next.classList.contains('line-clamp-2')).toBe(true)`. Same defect as A01 | FAIL (blocking) |
| D07 | 44. Every screen fits with names of up to 60 characters | routed to /visual-validation | routed |
| D08 | 15. The stage gives up its height before the card | "gives up the height of the stage before the card of the item" at routes/sessions/SessionGearPage.test.tsx:438, `contains('min-h-24')`. Red probe red | PASS |
| D09 | 33. The takes keep room for one row | "gives up a line of each note on a short screen before the takes lose their row" at PracticeModePage.test.tsx:158, `expect(takes.classList.contains('min-h-20.5')).toBe(true)`. The drawn height is routed to /visual-validation | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None in `apps/pragma/site` | Does the diff write to a database or keep state per process? | The site diff adds no write path and no module-level `Map`, `Set` or `let`. Its new module constants are read-only class records | PASS |

## Blocking findings

- A01 and D06 — practice mode cuts the title of the next song on a small phone, with the longest title length production holds. Either the line wraps whole again, or the spec names it as a second exception, which is a product call.

## Non-blocking findings

- A03 — the spec says both that a closed select shows its option whole and that it shows two lines at most.
- B03 — the edit pencil of an empty lineup floats in the middle of the row on the phone.

## Notes

- A bar that still names a member who left cannot be saved. `buildBarPayloadFromFormValues` sends `ownerMemberId` with every edit, and the API now answers 400 `assignee-not-found` (read in `patchBar`, not run). Production holds no such bar, nor a practice naming a deleted concert (read on 2026-12-23), and deleting a member clears his bars. So the case left is inferred to be a page whose list of bars is older than the deletion. Should the form say to pick another referent, rather than show "update 400"?
- `ConcertStage` hides the Cables, Names and Musicians buttons when its container is under 8.625 rem high (organisms/ConcertStage.tsx:101). The spec does not name it. The one item measured at 375 x 667 kept them. Is hiding them for an item with a tall card wanted?

## Verdict: FAIL
