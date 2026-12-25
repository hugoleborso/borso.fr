# Technical validation — What a member enters in pragma survives the network

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none
- Branch: claude/pensive-gates-gch1fz
- Base: 3d984a6943b534553f2ecb41d8988e45bfcd9197
- Run at: 2026-12-23T14:08:20Z
- Round: 1
- Reviewed: b5b261a605e3ad9250a4dde53f43836303fe926e
- Touched workspaces: @borso-app/pragma (site only), plus one architecture manifest under `scripts/`

0 use cases routed to /visual-validation; out of scope for this report. This spec lists none, and every claim the range changes can be asserted without a browser.

The base is the commit the previous technical validation passed. The range holds no merge. It amends behaviours 6, 7, 8 and 11 and one limit, so A and D have a row for each amended claim, and for each older claim whose code the range touches. The code of behaviours 2 to 5 and 12 is not changed, except that every disk write now also tells the other tabs (A02, E02). Commit `5603164be` mostly implements the December quality pass (its behaviours 4, 7 and 8). I read that code for B and ran its tests, and did not check it against that spec.

`S` is `apps/pragma/site/src`. "Probe" means a temporary test, deleted since.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | - | Spec amended after the plan; files taken from the diff | - | `git diff 3d984a694...HEAD --name-status` | PASS |
| A02 | Behaviour 1 | A change is on the disk before its request leaves, still true with the storage wrapped | S/lib/outbox-tabs.adapter.ts, `announceEachWrite` | `const outcome = await storage.save(change);` then `if (isKept) tabs.announce();` then `return outcome;` | PASS |
| A03 | Behaviour 6 | A composition created with no network opens at once, from its creation and from the list | S/lib/queries/compositions.queries.ts, `useCreateComposition`; S/routes/compos/SketchPage.tsx | `writeKeepingStaleness<SketchResponse>(queryClient, sketchKeys.detail(id), { sketch: { composition: optimistic, lanes: [], clips: [] } });` runs in `onMutate`, and the page now waits on `sketchQuery.isLoading` alone | PASS |
| A04 | Behaviour 7 | The banner counts the changes of every open tab of the member | S/lib/outbox.store.ts, `readAgain`; S/lib/outbox.core.ts:258 | `waitingCount: waiting.filter((change) => !view.isOnline \|\| isLate(change, view.now)).length`. Online, a change counts only once it is 2 s old. The tab that made it publishes again after 2.1 s (outbox.store.ts:248). The other tab reads it at age 0 and has no such second look: `readAgain` is `await queue.read(); startLanes();`, and its lane then waits for the lock the first tab holds. **Failing case, by probe:** two tabs of one member, online, weak signal, the request gets no answer. The first tab renames a task. At 3, 8, 18 and 28 s the first tab counts 1 and the second counts 0. The second reaches 1 only after the first gives up at 30 s | FAIL (blocking) |
| A05 | Behaviour 7 | A form whose change is never kept says it needs the network | S/lib/api.client.ts:97, S/lib/needs-network.utils.ts | `throw isWriteCut ? new NetworkDropError(error) : error;` and `return isCutByNetwork(error) ? 'common.needsNetwork' : refusalKey;`. Used by login, recovery, password, passkey, calendar address, device alerts, consent, poster, chart file and voting round, which are the member's entries of `UNKEPT_WRITES` | PASS |
| A06 | Behaviour 7 | It keeps what was typed | S/components/organisms/PasswordChangeForm.tsx | `const isAnswered = outcome === 'answered'; if (isAnswered) form.reset();` | PASS |
| A07 | Behaviour 8 | With the app open, the screen that made the change says a refusal | S/lib/change-failure.utils.ts:21-30, wired at S/lib/query-client.setup.ts:46-52 | `const ownKey = readNoticeKeys().find((key) => knownAtStart?.has(key) !== true && !claimedKeys.has(key));`. Any notice that appeared since the change started is taken for its own, even when it is about another change. **Failing case, by probe** on the real outbox and the real `createNoticedFailures`: a rename of task X waits from a closed app. The member reopens, and while X is being sent saves task Y. The server answers 404 to X, then 404 to Y within 2 s. The only notice is about X (`refused: [{ title: 'OLD' }]`), and `selectChangeFailure` returns `null` for Y. So Y's sheet and page say nothing, and the old value comes back. By reading, a change refused in another tab does the same, since its notice now reaches this tab through `readAgain`. Introduced by this range: before it, the page showed the error | FAIL (blocking) |
| A08 | Behaviour 8 | When a sheet is open over that screen, the sheet says it | S/components/organisms/task-sheet.hook.ts; TaskForm, BarForm, MemberEditForm, InstrumentFormSheet, ImprovementFormSheet, OutreachTemplateSheet, SetlistEntrySheet | `pageError: openSheet === null ? changeError : null, sheetError: changeError,` and `<FailureNotice changeError={props.saveError} className="basis-full" />`. The case of A07 is the exception | PASS |
| A09 | Behaviour 8 | A change set aside is said to be not saved | S/components/molecules/RefusedChangeNotice.tsx:27 | `t(change.canSendAgain ? 'common.changeNotSaved' : 'common.changeRefused')` | PASS |
| A10 | Behaviour 8 | The control that drops a change is named for what it does | S/components/molecules/RefusedChangeNotice.tsx:38 | `<IconButton icon="close" label={t('common.dropChange')} onClick={props.onDismiss} />` | PASS |
| A11 | Behaviour 9 | Nothing private crosses to another tab through the new channel | S/lib/outbox-tabs.adapter.ts | `announce: () => channel?.postMessage(QUEUE_CHANGED)`, a constant | PASS |
| A12 | Behaviour 11 | A screen never says a list is empty when it could not read it | S/routes/band/TasksPage.tsx:66, S/components/organisms/MemberTaskColumn.tsx:34, S/routes/catalog/CatalogPage.tsx:150, S/components/organisms/VoteTally.tsx:34, S/components/organisms/SetlistSongPicker.tsx:123 | `const isMyListEmpty = isTaskListEmpty(memberTasks.length, tasksQuery.isLoading);` and `{!isLoading && cards.length === 0 && (`. **Failing cases, by probe**, nothing in the cache. No network: `/tasks` shows "Nothing on my list.", `/tasks?view=everyone` shows "Nothing on this list." under each member, `/catalog` shows "No songs yet.", and none says the read failed. Request cut while the browser is online: `/tasks` and `/catalog` show "The latest data could not be loaded." and the empty sentence together. In both modes `/setlists/<id>/vote` shows "Nobody has scored a song yet." and the song picker of a setlist, with the songs unread, shows "Every song is already in this setlist.", with no word of the failure | FAIL (blocking) |
| A13 | Behaviour 11 | The other lists say it | S/lib/read-outcome.utils.ts, S/components/molecules/ReadStatus.tsx | `return missing.some((read) => read.isLoading) ? 'loading' : 'unread';`, used by the lists of D13. By probe, `/bars`, `/sessions`, `/instruments` and `/members` show no empty sentence either | PASS |
| A14 | Limits | When the browser refuses `localStorage` alone, an undelivered alert is lost if the app closes | S/lib/device-notes.utils.ts, unchanged | The sentence now matches what the previous report read in that file | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 145 TypeScript files added or changed | exit 0, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | grep on the same files | only prose, test titles and `expect.any` | PASS |
| B03 | Standards checklist: "checks that a key's dotted path names the screen and the element" | read in full | `t(changeError === null ? 'common.readFailed' : 'gear.writeFailed')` at S/components/molecules/FailureNotice.tsx:21. The sentence of every screen now lives under `gear`, also at AddSongForm.tsx:136 and SongEditHeader.tsx:71. `t('bars.searchFailed')` at SongSearch.tsx:59 is the same case for a song search. Introduced: this branch; Fix size: 5 call sites and two catalogues | FAIL (non-blocking) |
| B04 | Standards checklist: "checks that a definition in a `VOCABULARY.md` … are still true" | "gone", in "Departure" | `the note that the member dropped a kept write, or that the server answered it while the disk refused to delete it` matches `dismiss` and `forget` in S/lib/outbox-queue.store.ts | PASS |
| B05 | Standards checklist, the other `reviewer` bullets | read on the changed source files | no finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 3d984a6943b534553f2ecb41d8988e45bfcd9197 --coverage --reporter=verbose` | 0, 100 % coverage. `unread-lists.test.tsx`, `outbox-tabs.adapter.test.ts`, `change-failure.utils.test.ts` and `query-client.setup.test.ts` are among the files run | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run typecheck` | 0 | PASS |
| C04 | @borso-app/pragma | `scripts/mutate-changed.sh 3d984a6943b534553f2ecb41d8988e45bfcd9197 apps/pragma` | 0, 329 killed, 3 timed out, 0 survived, score 100 | PASS |
| C05 | repository | `pnpm exec knip` | 0 | PASS |
| C06 | @borso-app/pragma | each `*.utils.ts` added or changed has a sibling test | `change-failure`, `needs-network` and `read-outcome` have one. `setlist-editor.utils.ts` is graded by C04 at 100 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 6: a new composition opens at once from its creation | "lists a new composition and opens its empty sketch at once, and keeps what was added to it when the answer comes", S/lib/queries/compositions.queries.test.tsx:92, `expect(queryClient.getQueryData(sketchKeys.detail(NEW_ID))).toMatchObject({` at :105, before the answer | PASS |
| D02 | 6: and from the list, with no network | "opens a composition it holds, and says that the library of its clips could not be loaded", S/routes/compos/SketchPage.test.tsx:122, `expect(screen.getByRole('heading', { name: 'Avignon Nice' })).toBeTruthy();` at :129 | PASS |
| D03 | 7: each tab counts the changes of both, with no network | "each count the changes of both, and neither once they were answered", S/lib/outbox-tabs.adapter.test.ts:129, `expect(first.read().waitingCount).toBe(2);` at :131 | PASS |
| D04 | 7: the same online, while a request hangs | (none found) The two-tab count is only asserted with `phone.isOnline = false` or once everything is answered. The case is A04 | FAIL (blocking) |
| D05 | 7: a form never kept says it needs the network | App.test.tsx:122 (login, recovery) and :147 (consent), PasswordChangeCard.test.tsx:38, PasskeysCard.test.tsx:101, CalendarFeedCard.test.tsx:27, NotificationSettings.test.tsx:229, VotingRoundPanel.test.tsx:158, ConcertPublicPagePanel.test.tsx:169, chart-upload.hook.test.tsx:89 and :96, each asserting 'This needs the network. …' | PASS |
| D06 | 7: and keeps what was typed | "says that it needs the network when the request is cut, and keeps what was typed", PasswordChangeCard.test.tsx:38, `expect(screen.getByLabelText('New password')).toHaveProperty('value', NEXT);`. App.test.tsx:122, `expect(field).toHaveProperty('value', value);` | PASS |
| D07 | 8: the screen says a refusal | "is told by its screen", S/lib/query-client.setup.test.ts:345, `toMatchObject({ message: 'update 500' })` | PASS |
| D08 | 8: also when a notice about another change appeared meanwhile | (none found) "is still told when the only notice belongs to another change that failed meanwhile", S/lib/change-failure.utils.test.ts, covers only two changes of this tab, where the first claims the notice. No test has a notice no change of this tab owns. The case is A07 | FAIL (blocking) |
| D09 | 8: an open sheet says it | "says a refused save inside its open sheet, then on the page once the sheet is closed", TasksPage.test.tsx:149, `expect((await within(sheet).findByRole('alert')).textContent).toBe(`. Same title in BarsPage:92, InstrumentsPage:113, ImprovementsPage:138, MembersPage:101. "says a refused key inside the open song sheet", SetlistEditorPage.test.tsx | PASS |
| D10 | 8: a change set aside is said to be not saved | "says that a change set aside was not saved, never that it was refused, and offers to send it again", RefusedChangeNotice.test.tsx:25, `not.toContain('refused')` | PASS |
| D11 | 8: the control names what it does | "says what was refused, and names the control that drops the change", RefusedChangeNotice.test.tsx:13, `fireEvent.click(screen.getByRole('button', { name: 'Drop this change' }));` | PASS |
| D12 | 9: nothing private in the channel | structural: S/lib/outbox-tabs.adapter.ts, `channel?.postMessage(QUEUE_CHANGED)` sends a constant | PASS |
| D13 | 11: a list that was not read is never said to be empty | "says so for the %s, never that there is nothing", S/unread-lists.test.tsx:204, and "on a record it holds", :230, `expect(document.body.textContent).not.toContain(emptySentence);`, for 24 lists | PASS |
| D14 | 11: the same for the tasks, the songs, the vote tally and the song picker | (none found) TasksPage.test.tsx and CatalogPage.test.tsx assert the failure sentence and not the absence of the empty one. The cases are A12 | FAIL (blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes | Any new write path | The range changes no `*.service.ts`, `*.repository.ts` or `*.controller.ts`, and no file under `apps/pragma/api` or `apps/pragma/domain` | PASS |
| E02 | A kept change now known by every open tab | Can two tabs apply it twice | One tab sends at a time, `settings.runExclusively(root, …)` in S/lib/outbox-lanes.store.ts, with one `Idempotency-Key` per change. Tests: "send a change made online once, though both know it", outbox-tabs.adapter.test.ts:160, `expect(phone.titles()).toEqual(['A']);`, and `expect(new Set(phone.sent.map((change) => change.key)).size).toBe(2);` in the test at :129 | PASS |
| E03 | `keysAtStart`, `claimedKeys`, `noticed` in S/lib/change-failure.utils.ts | State of one tab, in the browser | No rule of the application rests on it. Its defect is A07 | PASS |

## Blocking findings

- A04 — With two tabs online and a request that hangs, the second tab counts 0 changes waiting for about 28 s.
- A07 — A refusal is told nowhere when a notice about another change appeared while the change was on its way.
- A12 — With nothing read, the tasks, the songs, the vote tally and the song picker still say the list is empty.
- D04 — No test of A04.
- D08 — No test of A07.
- D14 — No test of A12.

## Non-blocking findings

- B03 — The sentence for any failed change is keyed `gear.writeFailed`, and the one for a failed song search `bars.searchFailed`.

## Notes

- A change that waited more than 14 days has no *Send again*, so its notice reads "The server refused a change." though it was never sent. The spec says such a change "is shown as refused", so this is no finding. Should behaviour 8's "not saved" cover it too?
- Every open tab now starts its own lane for a waiting change, each with its own retry delay. Does a server that answers 503 get about as many more attempts as there are tabs open? I did not measure it.
- The folder holds a `plan/plan.md`, while the brief says there is none. I followed the brief and did not check the plan.

## Verdict: FAIL
