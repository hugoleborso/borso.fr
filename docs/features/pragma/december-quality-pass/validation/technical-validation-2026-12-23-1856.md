# Technical validation — pragma stays in place on a phone, calls less and goes back where it should

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, a Tier 1 change
- Branch: claude/pensive-gates-gch1fz
- Base: a869d9efe0d362af632fbceb3031892efe7b0645
- Run at: 2026-12-23T19:41:00Z
- Round: 1
- Reviewed: 2d661db55cecd009c46a57358c23ec222d6b73ec
- Touched workspaces: @borso-app/pragma (site only), `eslint-rules/`

3 use cases routed to /visual-validation; out of scope for this report. They are the notice drawn over a sheet and a scene, the fit of a long setlist name at 375 px, and the footer that holds still through a press while typing.

**Scope of this review.** The range changes behaviour 8 of the spec and its code. Behaviours 1 to 7 and 9 have no change in it, apart from a rewrite of how the practice page looks up its songs, so they get no row. The files come from the diff. Behaviour 8 now points at behaviour 8 of `writes-survive-the-network`, so the sentences of that one which the notice shows are graded here too. The rest of that spec is not. I read the whole non-test diff, which holds the new files in full. I did not read the 179 changed source files from end to end, so B03 is UNVERIFIABLE. The range holds no merge.

`S` is `apps/pragma/site/src`. "Probe" means a temporary test, deleted since. It rendered the real component under `FailureNotice` with a signed-in member and a stubbed `fetch`, then read every `role="alert"` and the refusals the outbox holds.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Behaviour 8 | "The one place then stays quiet, but only while that sentence is on the screen, so ... nothing goes silent" | S/lib/failure-notice.store.ts:35 and :65-71 | `for (const error of news) saidFailures.add(error);` then `void outbox.dismissRefusal(key);`. Nothing takes an error out of `saidFailures`, and the ref callback does nothing when the sentence leaves: `if (sentence !== null) noteFailureSaid(error);`. **Failing case, by probe:** edit a song, change its title, save, `PUT /api/songs/:id` answers 409 `deezer-track-taken`. The song page says the track is taken. Leave that page: no alert is left, the outbox holds no refusal, and the edit was never saved. Same on the add-song form: refused with 409, form closed, no alert | FAIL (blocking) |
| A02 | Behaviour 8, by behaviour 8 of `writes-survive-the-network` | "Once the form is closed, the sentence shows what was typed, so it can be read and copied" | S/lib/failure-notice.store.ts:70 | Same line, `void outbox.dismissRefusal(key);`, erases the only copy of the typed words. **Failing case, by the same probe:** the title typed was "My long retitled song". The edit form is closed, the page shows the taken track, and the typed title is nowhere on the page, then or after leaving it | FAIL (blocking) |
| A03 | Behaviour 8 | "A failed change says it could not be saved, until the member closes the sentence or the same change goes through" | S/lib/outbox-rows.core.ts:105-113 | `const created = readCreatedId(change) ?? (change.method === 'POST' ? change.body : null);`. A `PUT` is known by its path and field names only, and some routes name their row in the body. **Failing case, by probe on the real mastery matrix:** set Ada's Bass from 4 to 3, `PUT /api/mastery/defaults` answers 400, and "The server refused a change. Mastery" shows. Set Ada's Drums to 5, it answers 200. The sentence goes away, Bass is back at 4, and the member closed nothing. By reading, `PUT /api/notifications/preferences` (`category` in the body) has the same shape, and so does `PUT /api/mastery/overrides`, which I did not trace to a screen | FAIL (blocking) |
| A04 | Behaviour 8, by behaviour 8 of `writes-survive-the-network` | "the sentence shows what was typed" | S/lib/typed-texts.core.ts:30 | `'externalLinks',` names a field no other file of the site or the domain uses. A song sends `links`, with a typed `comment` (S/routes/catalog/song-draft.core.ts:176, `links: draft.links,`). **Failing case, by calling the function:** `listTypedTexts({ links: [{ url: 'https://x', provider: 'other', comment: 'live version' }] })` answers `[]`. So a refused song edit loses the comment and address typed for a link. `tags` and `tonalityStart` answer `[]` too | FAIL (blocking) |
| A05 | Behaviour 8 | "One place says it for every screen, public pages included" | S/App.tsx:48 | `<FailureNotice />`. Refusals of the outbox moved into it, and `OutboxNotices` keeps only the banner: `return <OfflineBanner isOnline={isOnline} waitingCount={waitingCount} />;` | PASS |
| A06 | Behaviour 8 | "A failed read says the latest data could not be loaded, with or without a saved copy" | S/lib/failure-notice.core.ts, `isReadFailureToTell` | `return !said.has(error);`. A 404 over a saved copy is now told, because no screen renders a sentence for it | PASS |
| A07 | Behaviour 8 | "the same change goes through", for a creation | S/components/organisms/BandLinksSection.tsx:34, S/components/organisms/SetlistSongPicker.tsx:137 | `add.mutateAsync({ id: newLink.id, ...values })` and `const song = identifyCreation(fields);`: a retry keeps its id, another creation has its own | PASS |
| A08 | Behaviour 8 | "so nothing is said twice", for a track another song holds | S/components/molecules/DeezerTrackTakenNotice.tsx | `const sentence = useFailureSaid(takenTrack.error);`. The probe of A01 shows one alert on the song page | PASS |
| A09 | Behaviour 8 | "A refused change and a change set aside are said in the same place" | S/components/organisms/FailureNotice.tsx | `<RefusedChanges refused={refused}` with `onSendAgain` and `onDismiss` | PASS |
| A10 | Behaviour 8 | "states nothing false about it, such as an empty list, a count of zero" | S/routes/bars/BarsPage.tsx:235 | `<ReadStatus outcome={selectReadOutcome([barsQuery])}>` now holds the list and the Kanban | PASS |
| A11 | Behaviour 8 | "A name that could not be read shows as nothing, never as an identifier or as 'nobody'" | S/routes/bars/bars-page.core.ts, S/components/organisms/VoteTally.tsx, S/components/molecules/HolderSelect.tsx | `if (owner === 'unread') return null;`, `{findKnown(songsById, tally.songId)?.title}`, and `{isHolderUnknown ? <option value={holderKey} aria-label={label} /> : null}` | PASS |
| A12 | Behaviour 8 | "The rest of the page stays" | S/components/organisms/TaskForm.tsx | `{songs === undefined ? null : (` hides one field, and the form stays | PASS |
| A13 | Behaviour 8, by behaviour 8 of `writes-survive-the-network` | "A text says it is saved only once the server has it, and says it is kept on the phone while it waits" | S/components/molecules/latest-text-save.utils.ts, S/components/organisms/ContactDetailsCard.tsx | `if (state.keptTexts.length > 0) return 'kept';` and `onKept: () => setContactMessage(t('common.keptOnPhone')),` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 266 changed code files, then on all of `apps/pragma/site/src` | exit 0 twice, no output | PASS |
| B02 | No type assertion but `as const` and `as unknown`, no `any` | `grep -nP` for both on the 266 changed code files | the only hits are words in test titles | PASS |
| B03 | Standards checklist, whole files | the added lines of the non-test diff were searched for disable reasons, effects, `dvh`, negated booleans, `find`/`get` names, `useState`, comments and `pointerdown`. The unchanged lines of the 179 files were not read | one finding, B05, on the added lines | UNVERIFIABLE |
| B04 | Type check | `pnpm --filter @borso-app/pragma run typecheck` | exit 0 | PASS |
| B05 | Standards checklist: "a `find…` returns `null` rather than a sentinel" (docs/standards/01-naming.md:342) | added lines | `export type FoundRow<Row> = Row \| 'unread' \| 'gone';`, returned by `findRow` in S/lib/found-row.utils.ts. docs/standards/06-data-fetching.md asks for this very function, so the two standards disagree; Introduced: this branch; Fix size: one line, an exception written in standard 01 | FAIL (non-blocking) |

## C. Tests pass

`<base>` is `a869d9efe0d362af632fbceb3031892efe7b0645`.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed <base> --coverage --reporter=verbose`, 100 % coverage. `FailureNotice.test.tsx`, `refused-changes.test.tsx`, `one-missing-read.test.tsx`, `unread-lists.test.tsx` and `scene-failure-notice.test.tsx` ran | 0 | PASS |
| C02 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed | PASS |
| C03 | `eslint-rules/` | `pnpm exec vitest run --root . eslint-rules/no-bare-row-lookup.test.js eslint-rules/no-default-on-unread-data.test.js --reporter=verbose`: 24 tests | 0 | PASS |
| C04 | @borso-app/pragma | `scripts/mutate-changed.sh <base> apps/pragma`: score 100, 0 survived | 0 | PASS |
| C05 | @borso-app/pragma | Every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 8: quiet only while the screen's sentence is on the screen | Two tests assert the opposite. `leaves a refusal to the sentence of its sheet, for good, and tells it when the sheet closed first` at S/components/organisms/FailureNotice.test.tsx:187 closes the sheet, then `expect(readAlerts()).toEqual([])`. `leaves a refusal to the form that says it, before and after it closes, with no flash` at S/components/organisms/refused-changes.test.tsx:102 expects `outbox.read().refused` to be empty. See A01 | FAIL (blocking) |
| D02 | 8: the words typed show once the form is closed | `keeps the words of a form that closed before the answer` at S/components/organisms/refused-changes.test.tsx:95, assertion `toContain('Strings')`. None for a form that said the refusal and then closed, see A02 | FAIL (blocking) |
| D03 | 8: until the same change goes through | `keeps it for %s` in S/lib/outbox-rows.core.test.ts covers another path, method, member and field set. None for two rows named in the body of one path, see A03 | FAIL (blocking) |
| D04 | 8: every typed field shows | `finds the words in the field %s` in S/lib/typed-texts.core.test.ts lists nine fields. None for the link of a song, see A04 | FAIL (blocking) |
| D05 | 8: a retried creation drops its sentence | `sends a refused link again under the same id, and drops the sentence once it is saved` at S/components/organisms/BandLinksSection.test.tsx:145. Assertion: `expect(new Set(sentIds).size).toBe(1)` | PASS |
| D06 | 8: another creation does not drop it | `holds two different creations as two failures` at S/lib/failure-notice.core.test.ts:172, and `names a refused creation as before, and another one anew` in S/lib/queries/creation-id.queries.test.tsx. Assertion: `not.toBe(naima.id)` | PASS |
| D07 | 8: a failed read, once, until the answer comes | `tells a failed read once, through a retry, until the answer comes` at S/components/organisms/FailureNotice.test.tsx:97. Assertion: `expect(readAlerts()).toEqual([READ_FAILED])` | PASS |
| D08 | 8: with a saved copy, a 404 included | `tells a refresh answered 404 while the page still shows the saved song` at S/routes/catalog/SongDetailPage.test.tsx:315. Assertion: `findByText('The latest data could not be loaded. Check the connection.')` | PASS |
| D09 | 8: until the member closes it | `tells a refused change nobody said, until the member closes it` at S/components/organisms/FailureNotice.test.tsx:157. Assertion: `expect(readAlerts()).toEqual([])` | PASS |
| D10 | 8: a taken track is said once | `says once that an edited song took a track another song holds, on the page it lands on` at S/routes/catalog/SongDetailPage.test.tsx:334. Assertion: `expect(screen.getAllByRole('alert')).toHaveLength(1)` | PASS |
| D11 | 8: in the member's language, over an open sheet | `speaks the language of the member, over an open sheet that still lets it be touched` at S/components/organisms/FailureNotice.test.tsx:238 | PASS |
| D12 | 8: every screen, on the two scenes | `is inside the dialog of %s, once` in S/routes/setlists/scene-failure-notice.test.tsx. Assertion: `expect(within(scene).getAllByRole('alert')).toHaveLength(1)` | PASS |
| D13 | 8: nothing false when a read is missing | `says nothing on %s that no page says once everything is read` at S/one-missing-read.test.tsx:184 fails each read of each route in turn. Assertion: `expect(statements).toEqual({})`. `counts no bar in the Kanban when the bars could not be read` at S/routes/bars/BarsPage.test.tsx:189 | PASS |
| D14 | 8: never "nobody", never an identifier | `does not say that nobody has an object whose holder it cannot name` at S/components/organisms/StageItemCard.test.tsx:54, assertion `expect(holder.selectedOptions[0]?.textContent).toBe('')`, and `is never replaced by the id of the song in the results of a vote` at S/unread-lists.test.tsx:430 | PASS |
| D15 | 8: kept on the phone, then what the server answered | `says the note is kept on the phone while the server is late, then what it answered` in S/components/organisms/entry-note-save.hook.test.tsx. Assertions: `toBe('kept')`, then `toBe('failed')` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None | Does the range write to a database or keep server state? | The list of changed files names nothing under `apps/pragma/api` or `apps/pragma/domain`. The state added, such as `const saidFailures = new WeakSet<object>();` at S/lib/failure-notice.store.ts:35, lives in one browser tab | PASS |

## Blocking findings

- A01 — a refusal the screen said once is never told again after that screen is left, though the change was not saved.
- A02 — the words typed in a refused song edit are erased as soon as the song page says why.
- A03 — a refused mastery score loses its message as soon as another score is saved.
- A04 — the comment and address typed for a link of a song are missing from the words shown after a refusal.
- D01, D02, D03, D04 — no test holds the cases of A01 to A04, and the two tests of D01 assert the opposite of the spec.

## Non-blocking findings

- B05 — `findRow` answers `'unread'` or `'gone'`, where the naming standard asks a `find…` for `null`.

## Notes

- B03 is UNVERIFIABLE because I did not read the 179 changed source files in full, only their diff. A standards defect on a line this range did not change could be missed.
- A01 and A02 have one cause, `noteFailureSaid`, which marks a failure as said for good. The two tests of D01 look deliberate. If "for good" is what the operator wants, the spec is what has to change, and that is his decision.
- When the song picker of a setlist finds that the track is already in the catalogue, it ticks that song and says nothing (S/components/organisms/SetlistSongPicker.tsx:145). I read this as the request being met. Is it?
- `useIdentifyCreation` finds a refused creation in the mutation cache. After the cache drops it, or after a restart, would the same creation get a new id and leave its old sentence up?
- S/lib/press-while-typing.adapter.ts holds the layout while a member presses with a field focused. Neither spec names it, so the spec is incomplete there.

## Verdict: FAIL
