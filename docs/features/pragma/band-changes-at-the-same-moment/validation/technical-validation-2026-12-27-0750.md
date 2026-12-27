# Technical validation — Two members act at the same moment, and nobody is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: b883e63b9d28e75383e0d11ee507c498e0479ca1
- Run at: 2026-12-27T08:01:13Z
- Round: 1
- Reviewed: ebf4a9c5e775f6aa102bea3ff2dd8ce3bea976b7
- Touched workspaces: @borso-app/pragma, @borso/shared (reviewed here), @borso-app/last-loop-lepin (not reviewed here)

[The previous report](technical-validation-2026-12-27-0202.md) passed with no finding, so this is a round 1 on the revision made since its `Reviewed:` commit. It covers behaviours 15 to 20, the data shapes and decisions that go with them, and the move of the seen-value rule to `packages/shared`. Behaviours 1 to 14 stand in the two earlier reports and are left out.

`main` was merged in three times above the base. The feature's files come from `git log --first-parent --no-merges`. `apps/last-loop-lepin` and the change to `docs/standards/06-data-fetching.md` belong to `docs/features/last-loop-lepin/edition-changed-by-two-organisers/spec/spec.md` and are not reviewed here.

0 use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/pragma/`, except those that start with `packages/`. "Probe" means a temporary test run in this worktree against the local Postgres, then removed. `git status --short` was empty after the last one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 17 | "Closing a setlist vote replaces only the songs and breaks its author saw. A song or a break added since stays" | site/src/lib/queries/voting.queries.ts:91 | `const itemsSeen = describeItemsSeen(setlistId, { entries: setlistEntries.toArray, … })` runs when the member presses the button, on what the phone holds then. The closing panel shows the ranking and never the setlist's entries, and the live refresh updates the held list under it. Failing case, probed with the real page and API: Anna opens the closing panel on a setlist of First and Second. Boris adds Late to the setlist. Anna's phone refreshes, and her panel does not say that Late joined the setlist. She presses "Make this the setlist". `itemsSeen` names Late, the server deletes it, the setlist holds only Second, and nobody is told. Without the refresh, the same steps keep Late | FAIL (blocking) |
| A02 | 18 | "A close is refused as `change-conflict` when it would erase a change its author never saw" | site/src/lib/queries/voting.queries.ts:91 | Same line as A01. Failing case, probed: with Anna's panel open, Boris writes the note "Slow" on First. Anna's phone refreshes, and the panel shows no note. She closes. `itemsSeen` carries `"notes":"Slow"`, so the server finds no conflict. The entry and its note are deleted, the vote is `locked`, and no refusal is kept. The spec asks for `409 change-conflict` with `["notes"]` | FAIL (blocking) |
| A03 | 17 | When the phone has not read the entries, a close still makes the kept songs the setlist | site/src/lib/queries/voting.queries.ts:91 | `setlistEntries.toArray` is `[]` for a list not read, so "not read" is sent as "saw an empty setlist". The page waits for the votes, the setlists and the songs, not for the entries or the breaks. Failing case, probed with a 500 on `/api/setlists/entries` alone: `{"songIds":[Second],"itemsSeen":[]}` leaves the locked setlist as Second, First, Second. First and Second were not "added since". Non-blocking because nothing is lost and a member can remove the extra rows | FAIL (non-blocking) |
| A04 | 17, on the server | Only the items named are removed, and the others follow the kept songs in their order | api/src/setlists/voting.service.ts:215-227 | `entries: await removeEntriesSeenWithin(executor, params.setlistId, seenIds)`, then `await writeItemOrderWithin(executor, addedSince, keptIds, proposed.length)` | PASS |
| A05 | 18, on the server | Refused over a song, note, key, capo, energy, line-up, break name or order that differs from what is named | api/src/setlists/voting.core.ts:43-63 | `const LEFT_BY_A_CLOSE = { ...PLAIN_ENTRY, songId: null, label: '' } as const;` compared through `listConflictingFields`, then `...(isOrderSeen ? [] : [ORDER_PART])`. The refusal throws inside the transaction, so the deletions roll back | PASS |
| A06 | 19 | One of two closes applies, the other is `not-voting` | api/src/setlists/voting.service.ts:207-209 | `const setlist = await claimSetlistWithin(executor, params.setlistId);` then `!== SETLIST_VOTING) return { kind: 'not-voting' }` | PASS |
| A07 | 20 | A close that names nothing seen replaces the whole setlist | api/src/setlists/setlist-entry.repository.ts:166 | `const isSeen = seenIds && inArray(setlistEntryTable.id, [...seenIds]);`, which filters nothing when `seenIds` is undefined | PASS |
| A08 | 15 | A choice that is gone is neither shown, counted nor sent, and an unread list drops nothing | site/src/lib/found-row.utils.ts:36-50 | `pickedIds.filter((id) => findRow(rowsById, id) !== 'gone')`. Used by the picker, the two practice screens, the closing panel, the task, bar, practice, take and sign-up forms. The two gear screens use `keepHoldingOfPresentMember` and `keepHolderOfTile` | PASS |
| A09 | 15, closing panel | The panel keeps the member's changes, and follows the ranking until there is one | site/src/components/organisms/VoteClosePanel.tsx:50-54 | `changedSongIds ?? proposal.map(({ songId }) => songId)`, and the `key` that reset the panel is gone from SetlistVotePage.tsx | PASS |
| A10 | 16 | A visitor who arrives after the close reads "The vote is closed." | site/src/lib/failure-notice.core.ts:138; site/src/lib/queries/audience.queries.ts:180, :220, :264 | `isVotingRoundClosed(untold.error) ? 'audience.roundClosed' : 'common.writeFailed'`. The vote, the retraction and the request now carry `await readErrorBody(response)` | PASS |
| A11 | Data shapes | `itemsSeen?: { id: string; … }[]` on the close | api/src/setlists/setlists.schema.ts:194 | `itemsSeen: z.array(z.looseObject({ id: z.guid() })).optional(),` | PASS |
| A12 | Data shapes | `409 { "error": "change-conflict", "fields": [...] }` on the close | api/src/helpers/observability/unhandled-error.middleware.ts | `readChangeConflict` answers the `ChangeConflictError` that `refuseConflictingChange` throws. Asserted over HTTP in D03 | PASS |
| A13 | Decided after the go | Clearing a note, a key or a break's name never refuses a close | api/src/setlists/voting.core.ts:43 | A stored value equal to what a close leaves is no conflict in `listConflictingFields` | PASS |
| A14 | Refactor `601c79bab`, `ed4bbb1e8` | The rule moves to `packages/shared` and drops nothing | packages/shared/persistence/database/seen-change.core.ts, change-conflict.core.ts | The first commit is a rename at 100 % similarity. The second moves `CHANGE_CONFLICT`, `ChangeConflictError` and `readChangeConflict` unchanged, and every pragma import follows | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist, 01: "each test named under a rule asserts that rule" | `api/src/setlists/INVARIANTS.md` read in full | The rule "A close over a song, a break or an order changed since its author looked is refused" names the test `refuses a close over $change of a song changed since its author looked`, whose five cases are all fields of a song. The break and the order are asserted by `refuses a close over $change changed since its author looked, and changes nothing` (voting.controller.test.ts:471), which the rule does not name. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B02 | Standards checklist, 01: a definition in `VOCABULARY.md` is still true | `VOCABULARY.md` › Seen value | "Not to be confused with: the value the phone holds when the change leaves, which may have moved since the member opened the form." That is what the close sends. It is the cause of A01 and A02, counted there | PASS |
| B03 | Lint and types | `pnpm exec oxlint --type-aware apps/pragma packages/shared`, and `pnpm --filter @borso-app/pragma run typecheck` | exit 0 and exit 0 | PASS |
| B04 | No type assertion beyond `as const` and `as unknown`, no `any` | grep on the changed close, refusal and shared source files, and the lint run of B03 | Only `as const` in voting.core.ts:43 | PASS |
| B05 | Standards checklist, 04 and 11: a multi-table write in one transaction owned by the service | voting.service.ts read in full | The claim, both deletions, the refusal, the insertion and the new positions share `runInOneSetlistTransaction` | PASS |
| B06 | Shared package admission | `pnpm exec tsx scripts/quality/check-shared-package-admission.ts` | "every module of packages/shared is imported by 2 apps or more" | PASS |
| B07 | Standards checklist, other bullets | the changed source files read against them | No other finding | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh` printed nothing and exited 1, so every run was made here. The lockfile change came from `main` and adds two packages to `apps/mois-des-darons` only.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --coverage --reporter=verbose`, the whole core suite, wider than `--changed` | 0 (692 files, 7536 tests, coverage 100 %) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed b883e63b9d28e75383e0d11ee507c498e0479ca1 --reporter=verbose` | 0 (79 files, 1051 tests, `voting.controller.test.ts` and `two-members.test.ts` among them) | PASS |
| C03 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed b883e63b9d28e75383e0d11ee507c498e0479ca1 --reporter=verbose` | 0 (3 files, 22 tests, `seen-change.core.test.ts` among them) | PASS |
| C04 | both | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 17 and 18, when the other member's change reaches the phone while the closing panel is open | (none found) `two-members.test.ts` cuts the network before the other member writes, and the API tests send an `itemsSeen` read before the change. No test fails while A01 and A02 lose the song and the note. Missing test: the probe of A01 and the one of A02 | FAIL (blocking) |
| D02 | 17: songs and breaks added since stay, after the kept ones, in order | `keeps the songs and the breaks added since its author looked, after the songs a close keeps` at api/src/setlists/voting.controller.test.ts:384; `toEqual([vote.scoredId, late.songId, 'Encore', later.songId])` :395 | PASS |
| D03 | 18: refused over a note, key, capo, energy or line-up, and nothing changes | `refuses a close over $change of a song changed since its author looked, and changes nothing` :431; `toEqual({ error: 'change-conflict', fields })` :441 | PASS |
| D04 | 18: refused over the song of an entry, the name of a break, the order | `refuses a close over $change changed since its author looked, and changes nothing` :471; same assertion :481 | PASS |
| D05 | 18: a note being written at the same moment | `refuses a close when a note its author never saw is being written, and keeps the note` :487; `toBe(CONFLICT_STATUS)` :501 | PASS |
| D06 | 17: a break being added while the vote closes | `keeps a break being added while the vote closes` :401; `toEqual([vote.scoredId, 'Encore'])` :413 | PASS |
| D07 | 17: two phones, one with no network | `keeps the song the other added while the vote was closed with no network, after the songs kept` at test/two-members.test.ts:589; `expectOrder([third.songId, added.songId])` :599 | PASS |
| D08 | 19: two closes that saw the same setlist | `applies one of two closes that saw the same setlist at the same moment, and keeps the song added since` at voting.controller.test.ts:516; `toEqual([200, CONFLICT_STATUS])` :530 and `toEqual([...applied, late.songId])` :532 | PASS |
| D09 | 20: a close that names nothing seen, on the server | `replaces the whole setlist when a close does not say what its author saw` :535; `toEqual([vote.scoredId])` :542 | PASS |
| D10 | 20: a close kept on the disk by the earlier version | `sends a close kept on the disk before it named what its author saw` at site/src/lib/queries/change-requests.queries.test.tsx:1846; the body sent equals the kept `input` | PASS |
| D11 | 15: add songs to a setlist | `counts and sends only the picks still in the list once a picked song is deleted` at site/src/components/organisms/SetlistSongPicker.test.tsx:162; `objectContaining({ songIds: ['dreams'] })` :177 | PASS |
| D12 | 15: songs of a practice | `counts only the sources still there, and saves only the songs still there` at gone-choices.test.tsx:140; `addSongIds: ['Dreams']` :194 and `'Setlists (1)'` :198 | PASS |
| D13 | 15: order the songs of a practice | `saves the songs of a shared setlist in one of the practice, then opens its order` at practice-songs.hook.test.tsx:187; `toMatchObject({ songIds: ['s1'] })` :211, with `'deleted'` ticked | PASS |
| D14 | 15: close a setlist vote | `counts, lists and sends only the kept songs that are still there` at VoteClosePanel.test.tsx:56; `toHaveBeenCalledExactlyOnceWith(['One'])` :79 | PASS |
| D15 | 15: task | `shows no choice in their place, and saves none` at TaskForm.test.tsx:153; `assigneeId: null, songId: null, sessionId: null` from :166 | PASS |
| D16 | 15: bar | `saves a bar %s` at gone-choices.test.tsx:68; `objectContaining({ ownerMemberId })` :82, null once the owner left | PASS |
| D17 | 15: gear item | `puts an item held by a member who left back to find, and saves it so` at GearItemSheet.test.tsx:83; `toEqual({ status: 'to_find', memberId: null })` :87 | PASS |
| D18 | 15: gear on the stage | `shows every item again once the member it filters by has left` at site/src/routes/sessions/SessionGearPage.test.tsx:471; the three rows are back :479 | PASS |
| D19 | 15: new practice | `creates a practice %s` at gone-choices.test.tsx:89; `objectContaining({ preparedConcertId })` :104 | PASS |
| D20 | 15: take from a file | `queues a take for a session %s` at TakeUploadForm.test.tsx:122; `objectContaining({ sessionId })` :131 | PASS |
| D21 | 15: after a concert sign-up | `has a visitor name no member who left, and send nothing in their place` at gone-choices.test.tsx:108; `send` is disabled again, then `comingForMemberId: BASSIST.id` :135 | PASS |
| D22 | 15: a list not read yet drops nothing | `keeps every pick while the list is unread` in found-row.utils.test.ts; `toEqual(['song-3'])`. The task, bar, practice, take, gear and picker tests each have an unread case | PASS |
| D23 | 15: a deleted song keeps the changes of the member closing | `keeps the changes of the member closing the vote when a scored song is deleted` at SetlistVotePage.test.tsx:126; `toEqual(['1So What0'])` :133 | PASS |
| D24 | 15: a new score keeps the changes and shows the new points | `keeps those changes when another member scores a song, and shows the new points` :136; `toEqual(['1So What5', '2Take Five3'])` :142 | PASS |
| D25 | 15: the panel follows the ranking until a change | `follows the ranking until the member changes the proposal` :145; `toEqual(['1So What5'])` :152 | PASS |
| D26 | 16: a late vote or retraction, and any other refusal | `tells the visitor of %s made over %j and refused as %s: %s` at site/src/routes/vote/VotePage.test.tsx:329; `toBe(said)` :342 | PASS |
| D27 | 16: a late song request | `tells the visitor that the vote is closed when a song is asked for too late` :346; `toBe('The vote is closed.')` :370 | PASS |
| D28 | 16: in French | `says that the vote is closed in French too` :373; `toBe('Le vote est clôturé.')` :387 | PASS |
| D29 | Decided: a cleared note or break name refuses nothing | `finds none in a note cleared since, because a close erases it too` at api/src/setlists/voting.core.test.ts; `toStrictEqual([])` :80, and :75 for the label | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `closeVote` status check (api/src/setlists/voting.service.ts:204) | Check-then-write | `claimSetlistWithin` updates the setlist row and returns its status, so the second close waits and reads `locked`. Concurrent test D08 | PASS |
| E02 | `closeVote` → `removeEntriesSeenWithin`, `removeBreaksSeenWithin` | Check-then-write | The conflict is judged on the rows the `DELETE … RETURNING` gives back, not on an earlier read. A note under way is waited for, then judged. Concurrent test D05 | PASS |
| E03 | `closeVote` → `listItemsWithin` → `writeItemOrderWithin` | Check-then-write | The positions are read after the setlist is claimed. Adding a song, adding a break and reordering claim the same row (setlist-entry.service.ts:70, :217 and setlist-break.service.ts:62). Concurrent test D06 | PASS |
| E04 | `insertProposalWithin` (api/src/setlists/voting.repository.ts:124) | Check-then-write | Runs under the claims of the setlist and of each song. The concurrent deletion of a song is held by `refuses a %s naming a song being deleted, and keeps no trace of the song`, passed in C02 | PASS |
| E05 | Module-level state in the changed api files | Per-process state | The revision adds only constants, `PLAIN_ENTRY` and `LEFT_BY_A_CLOSE` | PASS |

## Blocking findings

- A01 — a song added while the closing panel is open is erased in silence once the phone has refreshed, because the close names what the phone holds at the press and not what its author saw.
- A02 — a note written while the closing panel is open is erased in silence for the same reason, where the spec asks for `change-conflict`.
- D01 — no test plays a change that reaches the phone while the closing panel is open.

## Non-blocking findings

- A03 — a close from a phone that has not read the entries sends `itemsSeen: []` and leaves the old songs beside the kept ones.
- B01 — the invariant on a changed break or order names a test that covers only the fields of a song.

## Notes

- A01 and A02 read "saw" as the vocabulary defines it: what a member had on screen. If the operator means "what the phone held at the press", the spec and `VOCABULARY.md` have to say so, and `docs/standards/04-backend-architecture.md` still forbids a change that wins in silence. Would naming the items when the panel opens be enough?
- The probes refreshed the phone with `invalidateQueries()` on every list. The live socket calls the same method with a filter (site/src/lib/live-invalidation.setup.ts). No real socket was opened.
- The races ran on local Postgres. Their behaviour on Aurora DSQL is not measured here.

## Verdict: FAIL
