# Technical validation — An action made offline fails at once, and says so

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-ptolemy-ardt4u
- Base: 501b247f7d07f433ab15a965089af554f933e8aa
- Run at: 2026-12-27T04:42:04Z
- Round: 1
- Reviewed: b097e67687dc8dc973268e744732d4aa9d9d4239
- Touched workspaces: `@borso-app/last-loop-lepin`

The previous report, [`technical-validation-2026-12-27-0520.md`](technical-validation-2026-12-27-0520.md), was a round 2, so this is a round 1 on the revision made since. It reads two commits, `9a82b8105` and `b097e6768`, and no merge is in the range. The revision touches G14, and adds G15 and G16. The rows of every other behaviour stand in the earlier reports and are left out.

2 use cases routed to /visual-validation; out of scope for this report. They are G15, and the part of G4 the keypad breaks (no scroll at 375 x 553 with a bib typed after a refusal).

In the tables, `LL` is `apps/last-loop-lepin/site/src`. The probes ran the whole `App` in jsdom, in temporary test files now deleted. « Unread » means that the request answers 503, retry included.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | G16 | "An edition deleted by the organiser leaves the screen at once, and the edition that becomes the current one takes its place", when the list was read and one edition is deleted | LL/lib/queries/editions.ts:144 | `useEditionList();` in `useDeleteEdition` fills the list that `onMutate` filters. Probe: Edition A deleted, the form of Edition B takes its place | PASS |
| A02 | G16 | The same, when the list is not read yet | LL/lib/queries/editions.ts, `onMutate` and `writeTheCurrentEditionDerivedFrom` | `if (list === undefined) return;` leaves the current edition as it is, and nothing corrects it once the server accepts. `cancelQueries` also stops the read of the list that was on its way. **Case 1:** `/api/editions` takes 400 ms, the organiser opens « Configuration » and confirms « Supprimer » after 100 ms. The server deletes Edition A. Probe, 2.5 s later: the form still shows Edition A, with no message. **Case 2:** `/api/editions` answers 503. Same result. Introduced: pre-existing, and left by this fix. Fix size: one file | FAIL (blocking) |
| A03 | G16 | The same, for a second deletion in a row | LL/lib/queries/editions.ts:144 | The form of the next edition mounts while the `DELETE` is in flight, and its `useEditionList()` reads the list again. The answer still holds the deleted edition and overwrites the optimistic list. **Case:** three editions A, B and C, a `DELETE` that takes 300 ms. Delete A: B shows. Delete B: Edition A comes back as the current one, while the server holds C alone. Probe log: `DELETE …/lepin-2027`, `GET list`, `DELETE …/lepin-2028`, `GET list`. `docs/standards/06-data-fetching.md`, « A mutation that wrote the cache never refetches it », describes this hazard. Introduced: this branch. Fix size: one file | FAIL (blocking) |
| A04 | G14, archives | Runners never read are not announced as none | LL/components/organisms/ArchivedEditionCard.tsx:45, :56 | `{listPresent(summary).map(` around the counts, and `{summary?.standingCount ?? t('common.empty-value')}` | PASS |
| A05 | G14, tabs of the organisers | Editions never read are not announced as none | LL/routes/AdminPage.tsx:189 | `<WhenRead isRead={currentEdition.data !== undefined}>` around the panels, the card « Aucune édition active » and the form of a first edition | PASS |
| A06 | G14, race page | « Coureur » in the map card does not say that nobody runs | LL/components/organisms/CourseCard.tsx:111 | `{t(areRunnersRead ? 'course-card.no-runner' : 'common.loading')}`, given by LL/routes/SpectatorPage.tsx:189 | PASS |
| A07 | G14, race page | The live feed waits for all it is made of | LL/routes/SpectatorPage.tsx:94 | `const isFeedRead = areRunnersRead && events.data !== undefined && passages.data !== undefined;` | PASS |
| A08 | G14, page of a runner | A runner never read is not announced as missing, and stays when a later read fails | LL/routes/RunnerProfilePage.tsx:69 | `const isMissing = isNotFoundError(runner.error);` replaces `runner.isError` | PASS |
| A09 | G14, "a list reads « Chargement… »" | Unread lists of runners and punches say so | LL/components/organisms/RunnerAdminPanel.tsx:164; LL/components/organisms/CorrectionPanel.tsx:143, :216; LL/routes/RunnerProfilePage.tsx:131 | `<WhenRead isRead={roster.data !== undefined}>` and `<WhenRead isRead={punches.data !== undefined}>` | PASS |
| A10 | G14, page of a runner, "a list reads « Chargement… »" | The list of loops says so when the edition is unread | LL/routes/RunnerProfilePage.tsx:130 | `{listPresent(edition.data?.edition).map((timedEdition) => (` holds the `WhenRead`, so nothing at all is drawn without the edition. **Case:** `/r/alice` with `/api/editions/lepin-2027` unread. Probe, whole text of the page: `Alice` `En course · B2` `Dossard #1 · rang 1 · 1 validée`. « Temps par boucle » is gone without a word, as in case 4 of A05 of the last report, by the other request the panel needs. Introduced: pre-existing. Fix size: one file | FAIL (blocking) |
| A11 | G14, "What was read once stays when a later read fails" | On the tabs of the organisers | LL/components/organisms/RegistrationsPanel.tsx:103; LL/components/organisms/CorrectionPanel.tsx:143, :216; LL/components/organisms/RunnerAdminPanel.tsx:164 | `registrations.data !== undefined && rows.length === 0`, and `data !== undefined` in the other places | PASS |
| A12 | G14, same sentence | On the race page and in the archives | LL/routes/SpectatorPage.tsx:107, :116; LL/routes/ArchivedRacePage.tsx:200-205; LL/components/organisms/ArchivedEditionCard.tsx:63 | `currentEdition.isLoadingError`, `standings.isLoadingError`, `archive.isLoadingError`. Probe: the race page, the page without an edition and an archived race keep their text after a refused later read, the countdown aside | PASS |
| A13 | O2 | The sheet of a runner shows only what that sheet did (A10 of the last report) | LL/components/organisms/admin-errors.core.ts, `selectSheetFailure` | `if (refusal.failure !== latestFailure) return null;` keeps out the refund of Bob refused after the password of Alice | PASS |
| A14 | None, a note on the last report | Passages unread on « Pointage » at a station | LL/components/organisms/PunchPanel.tsx:236-239 | The two filters now read « — », and the ticket above them still counts, `punched: punchedCount`. **Case:** choose a station with `/passages` unread. Probe: `0/1` beside `À pointer · —` `Pointés · —`. G14 names punches, and `VOCABULARY.md` keeps a station passage apart from a punch, so this breaks no sentence of the spec. Introduced: this branch, for the disagreement. Fix size: one line | FAIL (non-blocking) |
| A15 | G15 | The change that gives the fields their room is in the diff | LL/components/organisms/RegistrationSettingsForm.tsx:110, :126, :286 | `data-labels="beside"`, `sideways:grid-cols-4`, `short:min-h-11`. Whether every field stays above « Enregistrer » is routed | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint and types | `pnpm exec oxlint --type-aware apps/last-loop-lepin/site`, and `run typecheck` in the workspace | both exit 0, oxlint prints nothing | PASS |
| B02 | Only `as const` and `as unknown`, no `any` | `grep -nwE "any\|as"` on the changed TypeScript files | outside `as const`, only words inside test titles | PASS |
| B03 | Standards checklist | the changed source files read in full against the `reviewer` bullets | No finding beside the rows of category A. No `VOCABULARY.md` or `INVARIANTS.md` changed | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 501b247f7d07f433ab15a965089af554f933e8aa` printed no gate, so the run is mine.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/last-loop-lepin | `pnpm --filter @borso-app/last-loop-lepin run test:core --changed 501b247f7d07f433ab15a965089af554f933e8aa --coverage --reporter=verbose`; 16 files, 254 tests, `offline-writes.test.tsx`, `delete-edition.test.tsx` and `api-error.utils.test.ts` among them, coverage 100 | 0 | PASS |
| C02 | @borso-app/last-loop-lepin | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/last-loop-lepin | a sibling test for every `*.utils.ts` | none missing | PASS |

## D. Test coverage of spec

« Red » means that I put the defect back and the test named went red. The runs held `offline-writes`, `delete-edition`, `PunchPanel`, `RegistrationsPanel` and `screens-fit`.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | G16, one deletion | `it('shows the edition that becomes the current one, on a page that never showed the list')` at LL/lib/queries/delete-edition.test.tsx:15; last assertion `toBe('lepin-2026')`. Red without `useEditionList()` | PASS |
| D02 | G16, the list not read yet (A02), and a second deletion (A03) | (none). The test D01 waits for the list, `getQueryData(editionKeys.list())` defined, deletes once, and its server forgets the edition before it answers | FAIL (blocking) |
| D03 | G14, archives, the podium unread | `it('does not count the loops and runners of an archive while its podium is not read')` at LL/offline-writes.test.tsx:566; `toBe(`—${french.archives.standing}`)`. Red with `?? 0` | PASS |
| D04 | G14, archives, the count of editions left out | `it('does not announce that no race is archived while the editions are not read')` at :559; `expect(screen.queryByText(/^0 édition/)).toBeNull()`. Red | PASS |
| D05 | G14, the current edition unread on the tabs of the organisers | `it.each(…)('does not announce as none, on « %s », what is not read')` at :512, last two cases. Both red with `<WhenRead isRead>` | PASS |
| D06 | G14, « Coureur » in the map card | `it('does not announce on the race page that nobody runs while the race is not read')` at :540; `expect(screen.queryByText(french['course-card']['no-runner'])).toBeNull()`. Red | PASS |
| D07 | G14, the live feed | `it.each([EVENTS, PASSAGES])('waits for %s before it draws the live feed')` at :552, and the test of D06 for the runners. Each red with its own condition taken out | PASS |
| D08 | G14, unread lists of runners and punches | the test at :512, cases « Coureurs » and « Corrections » with `ROSTER`; the punches at :519 and :574, `expect(await screen.findByText(loading)).toBeDefined()` | PASS |
| D09 | G14, the list of loops with the edition unread (A10) | (none) | FAIL (blocking) |
| D10 | G14, the page of a runner kept after a later refusal, and a true 404 | `it('keeps the page of a runner when a later read fails')` at :594, red with `runner.isError`. `it('says that a runner the server does not know is missing')` at :602 | PASS |
| D11 | G14, a runner never read is not announced as missing | `it('does not announce a runner as missing when their page is not read')` at :582 does not catch it. **Case:** put `runner.isError` back. The test passes, three runs out of three. It waits for `isFetching()` to be 0, which is reached before the refusal is drawn. With a 1500 ms wait before the last assertion, the defect turns it red and the branch stays green. The code is right (A08), so nothing breaks today | FAIL (non-blocking) |
| D12 | G14, the roster kept after a later refusal (R05 and D10 of the last report) | `it.each(…)('keeps on « %s » what was read when a later read fails')` at :531. Red with `roster.isSuccess` in the count of « Coureurs », and in « Corrections » | PASS |
| D13 | G14, same sentence, for the registrations, the punches of a runner, the race page, an archived race and a card of the archives (A11, A12) | (none). Each condition put back to `isSuccess` or `isError`, one at a time, leaves every test green. The code is right, so nothing breaks today | FAIL (non-blocking) |
| D14 | O2, the sheet of a runner (A13) | `describe('selectSheetFailure')` at LL/components/organisms/admin-errors.core.test.ts:192; `expect(selectSheetFailure({ requestId: 'alice', failure }, 'alice', later)).toBeNull()` | PASS |
| D15 | The filters of « Pointage » with the passages unread (A14) | (none). With `hasReadPassers` always true, every test passes. The spec does not ask for it | FAIL (non-blocking) |
| D16 | G15, and the keypad of G4 | routed to /visual-validation | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None on the server | Does the diff write to a database or keep state per process? | `git diff --name-only 501b247f7d07f433ab15a965089af554f933e8aa HEAD -- apps/last-loop-lepin/api apps/last-loop-lepin/domain infra packages` prints nothing | PASS |

## Blocking findings

- A02, D02 — Last Loop, Configuration: an edition deleted before the list of editions was read, or when that read failed, stays on the screen though the server deleted it.
- A03, D02 — Last Loop, Configuration: after two deletions in a row, the first deleted edition can come back as the current one.
- A10, D09 — Last Loop, page of a runner: the list of loops is gone without a word when the edition is unread, where G14 says « Chargement… ».

## Non-blocking findings

- A14, D15 — Last Loop, Pointage at a station: the ticket says « 0/1 » beside filters that say « — », and no test sees the filters.
- D11 — Last Loop, page of a runner: the new test of an unread runner passes with the defect put back.
- D13 — Last Loop: no test sees what was read stay after a later refusal, on five of the screens this revision fixed.

## Notes

- An archived race draws nothing under the menu while its edition is on its way, then « Le serveur ne répond pas pour l'instant. » once refused. It announces nobody as absent. Should it read « Chargement… » meanwhile, as the lists do?
- « Inscriptions » is blank while its settings are unread (LL/components/organisms/RegistrationConfigPanel.tsx). G14 does not name settings. Should it cover them?
- G16 says « at once », and A02 can be met by a correction once the server accepts. Is a short wait acceptable there, when the list is not known yet?

## Verdict: FAIL
