# Technical validation — Two members act at the same moment, and nobody is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: b883e63b9d28e75383e0d11ee507c498e0479ca1
- Run at: 2026-12-27T09:12:00Z
- Round: 2
- Reviewed: 13a9938e85cbe6fe2a3fd0e419fdf3adddef1a7a
- Touched workspaces: @borso-app/pragma (reviewed here), @borso-app/last-loop-lepin (not reviewed here)

[The previous report](technical-validation-2026-12-27-0750.md) failed, so this round reads `ebf4a9c5e775f6aa102bea3ff2dd8ce3bea976b7..HEAD` only. No merge and no dismissed finding is in that range. The other rows stand in the earlier reports and are left out.

The fix commit `a0f801563` carries new scope: the rule of the closing panel is extended to the other forms. Categories A and D therefore cover those forms, which round 1 never read. `apps/last-loop-lepin` belongs to `docs/features/last-loop-lepin/edition-changed-by-two-organisers/spec/spec.md` and is not reviewed here.

The spec gained one decision during this review, in `5f7d2945e24baa4221b81c8fbed4a455423904e0`: a deletion always goes through. That commit changes documents only. It was read, and deletions are judged against it (A12, D13).

0 use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/pragma/`. "Probe" means a temporary test run in this worktree through the real component and a stubbed API, then removed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Decided: other forms | "A field left alone is not sent, so what another member saved there stays", for a task whose draft is resumed twice | site/src/components/organisms/TaskForm.tsx:102 | `kept.keep({ ...opened, ...kept.draft, values: form.state.values })`. The spread puts the `seen` of the first draft back over the one `resumeTaskDraft` had just brought up to date, while `values` holds the newer fields. Failing case, probed: Ada opens a task (notes "Nickel"), types a title and closes the sheet. Boris saves the notes "Steel". Ada opens it again, types on in the title and closes. Boris saves the notes "Gold". Ada opens it a third time and saves. The form shows "Steel", and the request is `{"title":"My title 2","notes":"Steel","seen":{"title":"Strings","notes":"Nickel"}}`. She never touched the notes, yet they are sent, so the server refuses her title too. If Boris had put "Nickel" back instead, `listConflictingFields` finds no conflict and "Steel" replaces it in silence (inferred from the rule, not run). With one reopening, the probe sends the title alone | FAIL (blocking) |
| A02 | Decided: other forms | "A form sends the fields its author typed over, with the value each had when it opened", for the contact details | site/src/components/organisms/ContactDetailsCard.tsx:27 | `saveContactDetails.mutateAsync({ phone: …, email: … })` sends both fields and names nothing opened, so `seen` is what the phone holds at the press. Failing case, probed: a member types a new email on a laptop with the phone number 0600 on screen. Their phone, or their assistant through `PUT /api/me/contact`, saves 0699, and the laptop reads it. They press Save. The request is `{"phone":"0600","email":"new@x.fr","seen":{"phone":"0699","email":"old@x.fr"}}`. The stored 0699 equals what is named as seen, so the server accepts it, and 0600 comes back over 0699 with no message. Pre-existing code the new rule was not applied to | FAIL (blocking) |
| A03 | Decided: other forms | The bar, improvement, inspiration, instrument, member, gear, concert and announcement forms send only what was typed | site/src/lib/form-values.utils.ts:26; site/src/lib/queries/change-request-body.core.ts:46 | `if (!isAsOpened) typed[field] = values[field];` and `original: { ...original, ...opened.data?.seen }`. Each page keeps the opened row in its own state, not the live one | PASS |
| A04 | Decided: other forms | The names of a setlist, a composition and a lane, and the note, key and capo of a song, name the opened value | site/src/components/organisms/NameSheet.tsx:37; SetlistHeaderActions.tsx:98; components/molecules/latest-text-save.hook.ts:54 | `const [nameSeen] = useState(initialName);`, `renameSetlist.mutate({ setlistId, name: typedName, nameSeen })`, `seenText = selectLastSentText(state.current)` | PASS |
| A05 | 17, 18, Decided | What was seen is the setlist at the opening of the panel | site/src/components/organisms/VoteClosePanel.tsx:54 | `const [itemsSeen] = useState(itemsHeld);`, sent by `onClose({ songIds: keptSongIds, itemsSeen })` | PASS |
| A06 | Decided | "A refused close shuts the panel" | site/src/routes/setlists/SetlistVotePage.tsx | `onError: () => setIsClosingOpen(false),` | PASS |
| A07 | Decided | The panel opens once the songs, the entries and the breaks are read, and an unread list is never sent as empty | site/src/routes/setlists/SetlistVotePage.tsx; site/src/lib/queries/setlist-change-requests.queries.ts | `<ReadStatus outcome={selectReadOutcome([songs, heldSongs, heldBreaks])}>`, and `if (!isRead) return undefined;` when a refused close is sent again | PASS |
| A08 | 17, on the phone | The phone keeps the songs added since while the close is on its way | site/src/lib/queries/voting.queries.ts:107-115 | `heldItems.filter((item) => seenIds.has(item.id))` are removed, then `placeSetlistItems([...entryIds, ...addedSince.map(({ id }) => id)])` | PASS |
| A09 | Decided | The second press on the note between two songs names the note the phone holds by then | site/src/lib/transition-draft.store.ts:39; site/src/components/organisms/TransitionCommentModal.tsx:50 | `noteRefused: (text) => revise((kept) => ({ text: kept?.text ?? text, seen: null }))`, then `drafts.kept?.seen ?? { comment: stored }` | PASS |
| A10 | Decided | A song added to a practice while its songs are chosen appears ticked, and stays | site/src/routes/sessions/practice-songs.core.ts | `const kept = practiceSongIds.filter((songId) => !removed.includes(songId));`. Only the member's own ticks are kept in state | PASS |
| A11 | Decided | Only the shared setlists seen are unlinked, and the songs of one linked since are not copied | site/src/routes/sessions/practice-songs.core.ts | `.filter((id) => input.setlistIdsSeen.includes(id))`, and `heldEntries` includes the entries of `linkedSince` | PASS |
| A12 | Decided (added during the review) | "A deletion always goes through, even over a change its author never saw" | site/src/lib/queries/setlist-change-requests.queries.ts:124; api/src/tasks/tasks.repository.ts | `$delete({ param: { id: row.setlistId, entryId } }` names nothing seen, and `.delete(taskTable).where(eq(taskTable.id, id))` compares nothing. No deletion request of the phone carries a seen value | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | A01, a song added while the closing panel is open was erased | `a0f801563` site/src/components/organisms/VoteClosePanel.tsx:54; test D01 | PASS |
| R02 | A02, a note written while the closing panel is open was erased | `a0f801563` same line; test D02 | PASS |
| R03 | D01, no test played a change that reaches the phone while the panel is open | `a0f801563` test/two-members.test.ts:668 and :684, which open the real page, refresh the phone, then press | PASS |
| R04 | A03, an unread list was sent as an empty one (non-blocking) | `a0f801563` SetlistVotePage.tsx; test D03 | PASS |
| R05 | B01, an invariant named a test that covers only the fields of a song (non-blocking) | `a0f801563` api/src/setlists/INVARIANTS.md, now two rules, each with its own test | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | the changed source of the fix read against the `reviewer` bullets | No finding beyond A01 and A02 | PASS |
| B02 | Lint and types | `pnpm exec oxlint --type-aware apps/pragma`, and `pnpm --filter @borso-app/pragma run typecheck` | exit 0 and exit 0 | PASS |
| B03 | No type assertion beyond `as const` and `as unknown`, no `any` | grep on the added source lines | One match, the word "any" in a sentence of `VOCABULARY.md` | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh ebf4a9c5e775f6aa102bea3ff2dd8ce3bea976b7` printed nothing and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm run test:core --changed ebf4a9c5e775f6aa102bea3ff2dd8ce3bea976b7 --coverage --reporter=verbose`, in `apps/pragma` | 0 (135 files, 2020 tests, coverage 100 %) | PASS |
| C02 | @borso-app/pragma | `pnpm run test:e2e --changed ebf4a9c5e775f6aa102bea3ff2dd8ce3bea976b7 --reporter=verbose`, in `apps/pragma`. No api/ or domain/ code changed, but `test/two-members.test.ts` did | 0 (1 file, 16 tests, `test/two-members.test.ts`) | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17: a song added while the panel is open, once the phone has read it | `keeps the song the other added while the closing panel was open, once the phone has read it` at test/two-members.test.ts:668; `toEqual(kept)` :678 | PASS |
| D02 | 18: a note written while the panel is open, then the close taken once reopened | `refuses a close over a note the other wrote while the closing panel was open, then takes it once the panel is opened again` :684; `{ status: 409, body: { error: 'change-conflict', fields: ['notes'] } }` :699, `toEqual([third.songId])` :709 | PASS |
| D03 | Decided: no close before the lists are read | `offers no close before the phone has read the songs and the breaks of the setlist` at site/src/routes/setlists/SetlistVotePage.test.tsx:159; `queryByRole('button', { name: 'Make this the setlist' })).toBeNull()` | PASS |
| D04 | Decided: an unread list is not sent as empty when a close is sent again | `keeps what a change saw while the phone has not read the lists it names` in site/src/lib/band/refused-changes.core.test.ts; `toEqual(input)` | PASS |
| D05 | Decided: 15 forms send what was typed and what was seen | `sends of $form what its author typed and what they saw, and nothing else` at site/src/routes/open-forms.test.tsx:510; `toEqual([sent])` :518 | PASS |
| D06 | Decided: the target number of songs of a vote | `applies the typed number over the one its author saw, then follows the setlist again` at SetlistVotePage.test.tsx:118; `seen: { targetSongCount: 1 }` | PASS |
| D07 | Decided: a task whose draft is kept and resumed more than once | (none found) `resumeTaskDraft` in band-tasks.core.test.ts:244 resumes a draft once. No test closes a resumed draft and opens it again, which is A01 | FAIL (blocking) |
| D08 | Decided: the contact details | (none found) `open-forms.test.tsx` has no case for them, which is A02 | FAIL (blocking) |
| D09 | Decided: a form that stays open after a refusal is refused again until it is reopened, and the second press on the note between two songs names the phone's note | (none found) `TransitionCommentModal.test.tsx:121` checks the sentence of the refusal and never presses again. No component test reads the second request of a form left open. The code of A09 is right, so nothing breaks today | FAIL (non-blocking) |
| D10 | Decided: a refused task opened again names the task as it is | `names the task as it is once its author was told of the refusal` at site/src/routes/band/band-tasks.core.test.ts:261; `seen: now` | PASS |
| D11 | Decided: a song added to a practice stays ticked | `keeps ticked, and in the practice, a song added while its songs are chosen` at open-forms.test.tsx:542; `toHaveProperty('checked', true)` :565 | PASS |
| D12 | Decided: only the shared setlists seen are unlinked, and no song is copied | `unlinks the shared setlist its author saw, and leaves the one linked while the songs are chosen` :571; `toEqual([UNLINK_SEEN])` :593. The songs: `leaves linked a shared setlist linked since, and copies none of its songs` at practice-songs.core.test.ts:216 | PASS |
| D13 | Decided: a deletion goes through over an unseen change, and a change that arrives after it is refused and told | **structural:** a deletion sends no seen value and its statement compares none (A12), so no change can refuse it. The second half: `says once that the song was deleted, with the note typed on it` at test/two-members.test.ts:714; `toMatchObject([told])` | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | None added | Write paths and per-process state | `git diff --stat` of the range shows one file under `apps/pragma/api`, `INVARIANTS.md`, and none under `domain/`. The server's comparison and its races stand in the previous report | PASS |

## Blocking findings

- A01 — a task draft resumed twice sends fields its author never typed, so her title is refused, or an older note comes back in silence.
- A02 — the contact details form sends the field left alone, and names the newer value as seen, so an old phone number or email comes back in silence.
- D07 — no test resumes a task draft more than once.
- D08 — no test plays a change under the open contact details form.

## Non-blocking findings

- D09 — no test presses Save a second time after a refusal, on the note between two songs or on another form left open.

## Notes

- `DELETE /api/inspirations/:id` still answers 409 `inspiration-in-use` when a sketch uses the inspiration (api/src/inspirations/inspirations.controller.ts:57). That refusal is about a use, not an unseen change, and predates this branch. Does "a deletion always goes through" mean to cover it?
- The retry button on the note of a song in a setlist also names what the phone holds by then (`entry-note-save.hook.test.tsx:81`). The spec calls the note between two songs "the exception". Should it name this one too?
- The outreach template sheet and the name of a break are redrawn when another member's version reaches the phone, because they are keyed on the stored text. An old value cannot overwrite a newer one, but what was being typed goes. Read in the code, not probed, and older than this branch.
- The races ran on local Postgres. Their behaviour on Aurora DSQL is not measured here.

## Verdict: FAIL
