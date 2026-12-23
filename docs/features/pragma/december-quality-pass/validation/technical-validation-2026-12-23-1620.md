# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: fbbae1fbf82ae9f3eff36d40980211a2fba99fd3
- Run at: 2026-12-23T16:50:00Z
- Round: 2
- Reviewed: a869d9efe0d362af632fbceb3031892efe7b0645
- Touched workspaces: @borso-app/pragma (site only)

3 use cases routed to /visual-validation; out of scope for this report. They are the notice drawn over a sheet and a scene, the long setlist name inside the screen at 375 px, and what "Next song" shows on a real phone.

**Scope of this review.** The range is `b5b261a605e3ad9250a4dde53f43836303fe926e..HEAD`. The spec changed in it: commit `02ab8b77d` rewrote behaviour 8 and added behaviour 9. The code of both is new scope, so categories A and D cover it as well as the round-1 findings. The range also carries outbox code of another spec, `writes-survive-the-network`. I ran its tests and did not grade it against that spec. I read the whole non-test diff of the range, and new files in full, not every changed file from end to end. The range holds no merge, and no commit message dismisses a round-1 finding.

`S` is `apps/pragma/site/src`. "Probe" means a temporary test, deleted since. It rendered the real component with `FailureNotice` above it on a real query client, stubbed `fetch`, and read every `role="alert"` and the text of the page.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | plan of files | spec amended after round 1; files taken from the diff | `02ab8b77d` | behaviours 8 and 9 | PASS |
| A02 | Behaviour 8 | "One place says it for every screen, public pages included" | S/App.tsx:48 | `<FailureNotice />` stands above `<TracedRoutes>`, which holds the public routes too. With every read answering 400, 19 screens or tabs opened by probe each showed the sentence exactly once | PASS |
| A03 | Behaviour 8 | "It says it once, however many reads failed" | S/lib/failure-notice.store.ts | `hasFailedRead: () => client.getQueryCache().getAll().some(isFailureToTell),` | PASS |
| A04 | Behaviour 8 | "A failed read says the latest data could not be loaded, with or without a saved copy" | S/lib/missing-record.utils.ts:10, S/lib/failure-notice.core.ts:52 | `SAID_WHEN_GONE = { isSaidByScreen: isRecordGone }` silences every 404, but the screen only says "gone" when it holds no copy: `if (song === null)`. **Failing cases, by probe.** The song is in the saved copy, another member deleted it, and the refresh `GET /api/songs/:id` answers 404 while every other read succeeds: the query is in error with `song 404`, the page shows the song, and no alert shows. Same for `/setlists/:id` with `setlist 404`. By reading, the 12 uses of the mark share it: song, song edit, song scene, sketch, setlist, order, setlist scene, practice, session, session audience, and gear twice | FAIL (blocking) |
| A05 | Behaviour 8 | "A failed change says it could not be saved, until ... the same change goes through" | S/components/organisms/BandLinksSection.tsx:35, S/lib/failure-notice.core.ts:59 | `add.mutateAsync({ id: crypto.randomUUID(), ...values })` gives each press of Add a new id, and `ownId` makes that id the identity of the change. **Failing case, by probe:** add the link "Drive", the first `POST /api/band-links` answers 400, press Add again in the same sheet, the second answers 201. The sheet closes, the link is in the list, and "The change could not be saved. Try again." stays. By reading, a new gear item has the same shape (S/routes/sessions/SessionGearPage.tsx:101) | FAIL (blocking) |
| A06 | Behaviour 8 | Same sentence: another change must not erase it | S/lib/failure-notice.core.ts:56-66 and :88 | A creation sent without an id is identified by its scope and field names only, so two different creations are "the same change". **Failing case, by probe on the real song picker of a setlist:** search "Psycho Chicken", tap the first hit, `POST /api/songs` answers 400 and the sentence shows. Tap the second hit, it answers 201. The sentence goes away, though the first song was never added and the member closed nothing | FAIL (blocking) |
| A07 | Behaviour 8 | "The one place then stays quiet, so nothing is said twice", for a track another song holds | S/routes/catalog/SongEditPage.tsx:54, S/components/organisms/SongDetail.tsx:67 and :108 | `const updateSong = useUpdateSong();` carries no mark, and the edit page leaves before the answer, so a mark on it alone would not count either. **Failing case, by probe:** save an existing song, `PUT /api/songs/:id` answers 409 `deezer-track-taken`. The song page shows two alerts, "The change could not be saved. Try again." and "This Deezer track already belongs to another song in the catalog: Get Lucky" | FAIL (blocking) |
| A08 | Behaviour 8 | "A screen whose data could not be read states nothing false about it" | S/components/organisms/BarsList.tsx:76 and :96, S/components/organisms/BarsKanban.tsx:65 | `{row.original.ownerName ?? t('bars.ownerNone')}`. **Failing case, by probe:** the bars are read, `GET /api/members` answers 400, and the bar "Le Zinc" has an owner. The list says "Unassigned". With the members read it says "Grace" | FAIL (blocking) |
| A09 | Behaviour 8 | Same, "such as an empty list" | S/components/organisms/BarsKanban.tsx:46 | `{props.cardsByStatus[status].length}`. **Failing case, by probe:** `GET /api/bars` answers 400, open the Kanban tab. It reads "Lead 0, Contacted 0, Booked 0, Played 0, Cold 0" | FAIL (blocking) |
| A10 | Behaviour 8 | It stays quiet for a change set aside | S/lib/failure-notice.core.ts:73 | `if (error instanceof ChangeSetAsideError) return failed;` | PASS |
| A11 | Behaviour 8 | A member whose profile was not read has no blank name | S/components/organisms/SignedInMemberCard.tsx, S/lib/queries/me.queries.ts | `<ReadStatus outcome={selectReadOutcome([member])}>`, and a profile read that fails is now an error: `await throwOnFailure(response, 'me');` | PASS |
| A12 | Behaviour 9 | "shows a long setlist name whole, on more lines" | S/components/organisms/PracticeHeader.tsx:53 and :56 | `className="h-auto min-h-9 max-w-full self-start py-1 text-left whitespace-normal"` and `<span className="min-w-0 wrap-anywhere">` | PASS |
| A13 | Behaviour 9 | "Next song" shows the new song from its title | S/routes/sessions/PracticeModePage.tsx, in `moveTo` | `scrollPageToTop();` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A05, a failed refresh over a saved copy is silent | `a869d9efe` S/lib/failure-notice.store.ts. The reads of takes and of `/compos` carry no mark, so the one place tells them. The 404 case of A04 above is a new defect, on other reads | PASS |
| R02 | A06, a refused tick on the home page | `a869d9efe`. Probe: `PUT /api/tasks/:id` answers 400, and "The change could not be saved. Try again." shows | PASS |
| R03 | A07, quick sign-in | `a869d9efe` S/components/organisms/PasskeysCard.tsx: only a closed prompt is silenced, by `QUIET_WHEN_PROMPT_CLOSED`, and the removal is unmarked. Checked by reading | PASS |
| R04 | A08, the removal of a calendar | `a869d9efe`. Probe: `DELETE /api/me/calendar-feeds/:id` answers 400, and the sentence shows | PASS |
| R05 | A09, the title of a composition | `a869d9efe`. Probe: `PATCH /api/compositions/:id` answers 400, and the sentence shows | PASS |
| R06 | A10, a failure hidden by the notice of another change | `d399a626b` and `a869d9efe`. The guess by time is deleted with `change-failure.utils.ts`, and a change set aside raises its own `ChangeSetAsideError`. Checked by reading and by the tests of D07 | PASS |
| R07 | D07, no test of a failed read over a saved copy | `tells a failed read over a saved copy` at S/components/organisms/FailureNotice.test.tsx:100 | PASS |
| R08 | D08, no test of a failed change on those screens | The rule now lives in one place, tested at S/components/organisms/FailureNotice.test.tsx:127, and `App.test.tsx:142` fails without the notice in the app | PASS |
| R09 | B03, keys named after other screens | `a869d9efe`: `common.writeFailed` and `common.searchFailed`. No use of `gear.writeFailed` or `bars.searchFailed` is left | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 234 TypeScript files added or changed in the range | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | prose and `expect.any` only | PASS |
| B03 | Standards checklist | the diff of the range read against the `reviewer` bullets | no finding | PASS |
| B04 | Type check | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |

## C. Tests pass

`<reviewed-sha>` is `b5b261a605e3ad9250a4dde53f43836303fe926e`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <reviewed-sha> --coverage --reporter=verbose`: 175 files, 1538 tests, 100 % coverage. `FailureNotice.test.tsx`, `failure-notice.core.test.ts`, `unread-lists.test.tsx` and `PracticeModePage.test.tsx` ran | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh <reviewed-sha> apps/pragma`: 1323 mutants killed, 3 timed out, 0 survived, score 100 | 0 | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8: a sentence in the member's language, over an open sheet | `speaks the language of the member, over an open sheet that still lets it be touched` at S/components/organisms/FailureNotice.test.tsx:188. Assertion: `expect(alert.closest('[inert], [aria-hidden="true"]')).toBeNull()` | PASS |
| D02 | 8: still there after the sheet is closed | `says a refused save once, over its open sheet, until the member closes it` at S/routes/band/TasksPage.test.tsx:151. Assertion after the sheet closes: `expect(screen.getByText('The change could not be saved. Try again.')).toBeTruthy()` | PASS |
| D03 | 8: a failed read, for as long as it is in error, once | `tells a failed read once, through a retry, until the answer comes` at S/components/organisms/FailureNotice.test.tsx:85. Assertions: `toEqual([READ_FAILED])`, then `toEqual([])` | PASS |
| D04 | 8: with a saved copy | S/components/organisms/FailureNotice.test.tsx:100 for an unmarked read. None for a marked read that answers 404 over a saved copy, and that test fails today, see A04 | FAIL (blocking) |
| D05 | 8: until the member closes it | `tells a refused change nobody marked, until the member closes it` at S/components/organisms/FailureNotice.test.tsx:127. Assertion: `expect(readAlerts()).toEqual([])` | PASS |
| D06 | 8: until the same change goes through | `drops the sentence once the same change goes through` at S/components/organisms/FailureNotice.test.tsx:135 sends no variables. None for a retried creation with a new id, nor for two different creations without one, see A05 and A06 | FAIL (blocking) |
| D07 | 8: quiet for a change set aside | `leaves alone a change set aside, which the notice of kept changes says` in S/lib/failure-notice.core.test.ts. Assertion: `toEqual([])` | PASS |
| D08 | 8: quiet when the screen says more | `leaves a marked refusal to its sheet, and tells it when the sheet is gone first` at S/components/organisms/FailureNotice.test.tsx:157, and `keeps the own message of a refusal` at S/components/organisms/PasswordChangeCard.test.tsx:50. None for a taken track on an edited song, see A07 | FAIL (blocking) |
| D09 | 8: nothing false when unread | S/unread-lists.test.tsx covers many lists, with `expect(document.body.textContent).not.toContain(emptySentence)`. None for the bars, see A08 and A09 | FAIL (blocking) |
| D10 | 8: every screen, on the two scenes | None. The scene is a modal `<dialog>`, which is why the code puts a second notice inside it. I deleted `<FailureNotice place="in-scene" />` from SetlistScenePage.tsx and SongScenePage.tsx, and the 89 tests of the two scene pages, `unread-lists.test.tsx` and `App.test.tsx` stayed green. A test that looks for the sentence inside the `<dialog>` would fail then | FAIL (blocking) |
| D11 | 9: a long setlist name on more lines | `names the setlist of the current song when the practice plays several` in S/routes/sessions/PracticeModePage.test.tsx. Assertion: `expect(position.classList.contains('whitespace-normal')).toBe(true)`. Its fit in the screen is routed to /visual-validation | PASS |
| D12 | 9: "Next song" from its title | `shows Next song from its title, wherever the page was scrolled to` at S/routes/sessions/PracticeModePage.test.tsx:146. Assertion: `toHaveBeenCalledExactlyOnceWith({ top: 0, left: 0 })` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the range write to a database or keep server state? | `git diff --stat <reviewed-sha>..HEAD -- apps/pragma/api apps/pragma/domain` prints nothing. The state added, such as `failedChanges` in S/lib/failure-notice.store.ts, lives in one browser tab | PASS |

## Blocking findings

- A04 — a song or a setlist deleted by another member still shows from the saved copy, and nothing says the refresh failed.
- A05 — a band link saved at the second try still says it could not be saved.
- A06 — a song that was refused loses its message as soon as another song is added.
- A07 — a taken track on an edited song is said twice.
- A08 — a bar with an owner says "Unassigned" when the members could not be read.
- A09 — the bars Kanban counts 0 everywhere when the bars could not be read.
- D04, D06, D08, D09 — no test holds the cases of A04 to A09.
- D10 — no test fails when the notice is removed from the two scenes.

## Non-blocking findings

None.

## Notes

- A05 and A06 come from one function, `identifyChange`. Several creations already keep a chosen id for the life of the form (`readChosenId`). Could that id name a creation for both cases?
- `bars.ownerNone` was already shown in the case of A08 before this branch. It blocks because the new sentence of behaviour 8 forbids it, and the branch rewrote how that page reads its data.
- When a sheet says a refusal itself and the member then closes it, the one place does not take over. I read "visible after the sheet is closed" as being about the sentence of the one place. Is that what the operator meant?

## Verdict: FAIL
