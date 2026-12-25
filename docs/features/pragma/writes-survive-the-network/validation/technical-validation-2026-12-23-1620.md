# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-gates-gch1fz
- Base: 3d984a6943b534553f2ecb41d8988e45bfcd9197
- Run at: 2026-12-23T16:52:00Z
- Round: 2
- Reviewed: a869d9efe0d362af632fbceb3031892efe7b0645
- Touched workspaces: @borso-app/pragma (site only)

0 use cases routed to /visual-validation; out of scope for this report. The spec lists none.

This round reads `b5b261a605e3ad9250a4dde53f43836303fe926e..HEAD`, which holds no merge. The fix commits carry new scope. Behaviours 6, 8 and 11 were amended, and behaviour 8 now rests on behaviour 8 of `december-quality-pass`, one notice for every screen. A and D therefore have rows for those claims. The rest of that second spec, such as its behaviour 9, was not checked here. No commit message dismisses a round-1 finding.

`S` is `apps/pragma/site/src`. "Probe" means a temporary test on the real component with a stubbed `fetch`, deleted since.

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A04, the second tab counts 0 while a request hangs | `d399a626b` S/lib/outbox.store.ts:298, `await lookAgainOnceLate();` in `readAgain`, and :232 for a tab opened meanwhile | PASS |
| R02 | A07, a refusal hidden by a notice about another change | `d399a626b` deletes `change-failure.utils.ts`. A change set aside now raises its own error, S/lib/api.client.ts:165, `if (isStillKept) throw new ChangeSetAsideError();`, and S/lib/failure-notice.core.ts:73 is the only silence it causes | PASS |
| R03 | A12, tasks, songs, vote tally and song picker said to be empty | `d399a626b` S/routes/band/TasksPage.tsx:67, S/routes/catalog/CatalogPage.tsx:109 `selectReadOutcome(listReads) === 'read' && cards.length === 0`, S/routes/setlists/SetlistVotePage.tsx:271 `isTallyVisible && board.data !== undefined`, S/components/organisms/SetlistSongPicker.tsx:194 `areSongsRead ? emptyMessageKey : null` | PASS |
| R04 | D04, no test of A04 | "a hanging request, two tabs: both count the change once it is late", S/lib/outbox-pairs.store.test.ts:559, `toEqual([1, 1])`. It goes red when the second look of `readAgain` is removed | PASS |
| R05 | D08, no test of A07 | "a restored change and a new one refused together: the screen of the new one hears its own refusal", S/lib/outbox-pairs.store.test.ts:605, `expect((await saving)?.status).toBe(400);` | PASS |
| R06 | D14, no test of A12 | S/unread-lists.test.tsx:297, :298, :332, :351 and :402, `expect(document.body.textContent).not.toContain(emptySentence);` | PASS |
| R07 | B03, keys named after another screen | `common.writeFailed` and `common.searchFailed` in both catalogues. `gear.writeFailed` and `bars.searchFailed` are gone | PASS |

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | - | Spec amended; files taken from the diff | - | `git diff b5b261a60..HEAD --name-status` | PASS |
| A02 | Behaviour 6 | Closing a sheet or leaving a screen loses nothing typed or asked before, even during an earlier save | S/components/molecules/latest-text-save.hook.ts, `flush`; S/lib/outbox-saving.setup.ts, `whenSaved` | `send(selectUnsentText(state.current));` leaves without waiting for the first answer. `if (canMoveOn) moveOn();` replaces a promise that never resolved once the member had left | PASS |
| A03 | Behaviour 8, quality pass 8 | One place says a failure, for every screen, public pages included | S/App.tsx:48, S/lib/failure-notice.store.ts | `<FailureNotice />` above `TracedRoutes`, fed by the query and mutation caches | PASS |
| A04 | Behaviour 8 | A refusal is said at once, over an open sheet and after it is closed: another member deleted the inspiration | S/routes/inspirations/InspirationsPage.tsx:53 | `useUpdateInspiration(SAID_WHEN_INSPIRATION_GONE)` lives in the page, but only `InspirationForm` says the sentence. The page stays mounted, so `isScreenThere` is true and the notice stays quiet. **Failing case, by probe:** edit an inspiration, press Save, close the sheet before the answer, and the server answers 404 `inspiration-not-found` 300 ms after the request. Nothing on the screen says it: no alert at all. With the sheet left open, the sentence shows | FAIL (blocking) |
| A05 | Behaviour 8 | The same for a note, with its sheet open | S/components/organisms/entry-note-save.hook.ts:31, S/components/organisms/SetlistEntrySheet.tsx | `useUpdateSetlistEntry(SAID_BY_SCREEN)` silences the notice while the sheet is open, but `<TextSaveStatus … />` is only in the `info` tab. **Failing case, by probe:** type a note in the song sheet of a setlist, go to the Lineup tab, and the server answers 422. No alert, and "Not saved" is nowhere until the member returns to Info | FAIL (blocking) |
| A06 | Quality pass 8 | A failed change says so until the same change goes through | S/lib/failure-notice.core.ts:55, `identifyChange`; S/components/organisms/BandLinksSection.tsx:35 | `const naming = ownId === undefined ? fields : [ownId];` while the form draws `id: crypto.randomUUID()` at each press. **Failing case, by probe:** add a band link, the server answers 422, press Add again, it answers 201. The link is in the list, the sheet is closed, and "The change could not be saved. Try again." still shows. By reading, adding a gear item does the same (S/routes/sessions/SessionGearPage.tsx:101) | FAIL (blocking) |
| A07 | Quality pass 8 | The one place stays quiet when a screen says more, such as a track another song holds | S/routes/catalog/SongEditPage.tsx:108, S/components/organisms/SongDetail.tsx | `updateSong.mutate({ id: songId, ...body });` has no mark, and the edit page is gone when the answer comes. **Failing case, by probe:** save an existing song whose Deezer track another song holds, the server answers 409 `deezer-track-taken`. The song page shows "This Deezer track already belongs to another song in the catalog" and the notice shows "The change could not be saved. Try again.". A mark alone does not fix it, since the screen that says it is not the one that sent it. No caller passes the new `meta` parameter of `useUpdateSong` | FAIL (blocking) |
| A08 | Quality pass 8 | The same for a kept change refused late | S/lib/outbox.store.ts:117, S/lib/failure-notice.core.ts:73 | `own?.resolve(isSetAside ? buildSetAsideAnswer() : response);`. **Failing case, by probe:** delete a task, and the server answers 422 after 3 s. Two notices show, "The change could not be saved. Try again." and "The server refused a change. Tasks". Nothing is lost or false, and the spec names the silence for a change set aside only, so this does not block | FAIL (non-blocking) |
| A09 | Behaviour 8 | What was typed in a form stays there after a refusal | S/components/organisms/PasswordChangeForm.tsx | `await props.onSubmit(value); form.reset();`, so a refusal skips the reset | PASS |
| A10 | Behaviour 11 | A screen never says a list is empty, nor counts it as zero, when it could not read it | S/routes/improvements/ImprovementsPage.tsx, S/components/organisms/ConcertFriendsCard.tsx | `isRead ? filterByStatus(improvements, filter).length : null` and `{isCounted ? (` | PASS |
| A11 | Quality pass 8 | A screen whose data could not be read states nothing false about it | S/components/organisms/TransitionCommentModal.tsx:41-43 | `const draft = kept.text ?? existing.data?.comment.comment ?? '';` and `readOnly={isLoading}`. **Failing case:** with no network and a transition comment never read on this phone, the sheet opens on an empty field that can be typed in (probe: value `''`, `readOnly` false). By reading, what the member types and saves then replaces the comment already stored, which they never saw. Introduced: pre-existing, in a file this range edits. `ContactDetailsCard` had the same defect and hides its form now | FAIL (blocking) |
| A12 | Behaviour 11 | A new attempt never replaces a screen already shown, nor closes a sheet over it | S/lib/read-outcome.utils.ts:13 | `missing.some((read) => read.isLoading && read.errorUpdateCount === 0)`, so a retry is never "loading" again | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 234 TypeScript files added or changed | exit 0 | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | only prose, test titles and `expect.any` | PASS |
| B03 | Standards checklist, the `reviewer` bullets | read on the changed source, as diffs for the pages whose own sentence was only removed, and in full for the new modules of `lib/` | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed b5b261a605e3ad9250a4dde53f43836303fe926e --coverage --reporter=verbose` | 0, 175 files, 1538 tests, 100 % coverage. `failure-notice.core.test.ts`, `FailureNotice.test.tsx`, `outbox-pairs.store.test.ts` and `unread-lists.test.tsx` are among them | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | @borso-app/pragma | `scripts/mutate-changed.sh b5b261a605e3ad9250a4dde53f43836303fe926e apps/pragma` | 0, 1323 killed, 3 timed out, 0 survived, score 100 | PASS |
| C05 | repository | `pnpm exec knip` | 0 | PASS |
| C06 | @borso-app/pragma | each `*.utils.ts` added or changed has a sibling test | all but `outbox-phone.test-utils.ts`, which is a test helper | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: text typed during a save leaves when the sheet closes | "sends what was typed in %s during a save once the sheet is closed", S/routes/setlists/SetlistEditorPage.test.tsx:141, `expect(await writes[1]?.json()).toStrictEqual(sentPatch);`. The practice note has the same at S/routes/sessions/PracticeModePage.test.tsx:175 | PASS |
| D02 | 6: what was asked is done after the member left the screen | "places a new inspiration on its lane even when the member leaves before the server answers", S/routes/compos/SketchPage.test.tsx:126 | PASS |
| D03 | 8: said at once over an open sheet, and after it is closed | "says a refused save once, over its open sheet, until the member closes it", S/routes/band/TasksPage.test.tsx:151, `toHaveLength(1)` at :165 and `toBeTruthy()` after Close at :168. Same title in the bars, instruments and members pages | PASS |
| D04 | 8: the same for a refusal the form says itself, once its sheet is closed | (none found for the inspirations) "leaves a marked refusal to its sheet, and tells it when the sheet is gone first", S/components/organisms/FailureNotice.test.tsx:157, has the change inside the sheet. The case is A04 | FAIL (blocking) |
| D05 | 8: the same for a note refused while another tab of the sheet shows | (none found) The case is A05 | FAIL (blocking) |
| D06 | 8: until the same change goes through | "drops the sentence once the same change goes through", S/components/organisms/FailureNotice.test.tsx:135, sends a change with no variable. No test repeats a creation that draws a new `id`. The case is A06 | FAIL (blocking) |
| D07 | 8: quiet when a screen says more, for a track already taken | (none found for the edit of a song) `song-save-refusal.core.test.ts` checks the mark alone. The case is A07 | FAIL (blocking) |
| D08 | 8: quiet for a change set aside | "says that a change cut by the network needs it, and nothing for one set aside", S/components/organisms/FailureNotice.test.tsx, `expect(readAlerts()).toEqual([]);` | PASS |
| D09 | 8: what was typed stays | "leaves any other refusal to the notice, and keeps what was typed", S/components/organisms/PasswordChangeCard.test.tsx:57 | PASS |
| D10 | 11: never counted as zero | S/unread-lists.test.tsx, 'sign-ups counted per member' with '0 registered', and 'songs of a setlist preview' with '0 songs', `not.toContain(emptySentence)` | PASS |
| D11 | 11: nothing false about data that was not read | "offers no empty field to fill in when the details could not be read", S/components/organisms/ContactDetailsCard.test.tsx:59, `expect(screen.queryByRole('textbox')).toBeNull();`. (none found) for the transition comment. The case is A11 | FAIL (blocking) |
| D12 | 11: a new attempt keeps the screen and the sheet over it | "keeps the page and the sheet open over it while a failed read tries again", S/routes/sessions/SessionDetailPage.test.tsx:132, `expect(screen.getByRole('dialog', { name: 'Attach a setlist' })).toBeTruthy();` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any new write path | The range changes no file under `apps/pragma/api` or `apps/pragma/domain` | PASS |
| E02 | `pragma.outbox-stalled.<root>` in `localStorage`, S/lib/outbox-stalls.utils.ts | Several tabs and a failing server | "a server that answers 503 and %d tabs: no more attempts than with one tab", S/lib/outbox-pairs.store.test.ts:584, for 2, 3 and 5 tabs. It goes red when the check at S/lib/outbox.store.ts:189 is removed. One tab sends at a time under `settings.runExclusively` | PASS |
| E03 | `lastErrors`, `attachedObservers`, `storeByClient` in S/lib/failure-notice.store.ts | State of one tab, in the browser | `WeakMap`s keyed by query, mutation and client. No rule of the application rests on them | PASS |

## Blocking findings

- A04 — An edit refused because another member deleted the inspiration is told nowhere once the sheet is closed.
- A05 — A refused note is told nowhere while the member is on another tab of the song sheet.
- A06 — After a refused creation is sent again and saved, the screen still says that it could not be saved.
- A07 — Editing a song onto a Deezer track already taken shows two sentences, one of them "Try again.".
- A11 — A transition comment that could not be read shows as an empty field, and saving replaces the stored one.
- D04 — No test of A04.
- D05 — No test of A05.
- D06 — No test of A06.
- D07 — No test of A07.
- D11 — No test of A11.

## Non-blocking findings

- A08 — A change refused after more than two seconds is told by two notices at once.

## Notes

- In the two scene pages the notice is mounted twice, once over the page and once in the scene. Does a screen reader announce a failure there twice? I did not check it.
- `Save` in the transition comment sheet stays enabled while the comment is still loading. By probe it then sends `{"comment":""}`, which the API schema refuses (`min(1)`), so the stored comment is safe in that case.
- The folder holds a `plan/plan.md`, while the brief says there is none. I followed the brief and did not check the plan.

## Verdict: FAIL
