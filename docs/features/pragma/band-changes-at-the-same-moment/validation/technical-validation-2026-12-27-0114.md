# Technical validation — Two members act at the same moment, and nobody is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design (Tier 1)
- Branch: claude/simultaneous-writes
- Base: 07c9e8fe4fb534e90301f601faf33c8ed265bc36
- Run at: 2026-12-27T01:45:00Z
- Round: 1
- Reviewed: 213085cb306897a3c540b603815d17f3c765c573
- Touched workspaces: @borso-app/pragma (reviewed here), @borso-app/last-loop-lepin (not reviewed here)

The branch also changes `apps/last-loop-lepin`, which has its own spec, `docs/features/last-loop-lepin/edition-changed-by-two-organisers/spec/spec.md`. This report covers only `apps/pragma`. The spec has the short form, so rows A and D come from its *Behaviours* and *Data shapes*, and the files come from the diff. 0 use cases routed to /visual-validation; out of scope for this report. The base is the tip of `origin/main` merged into the branch, so the diff holds nothing the merge brought.

Paths are relative to `apps/pragma/`. "Probe" means a temporary edit run in this worktree and then restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 1 | A vote being written as the round settles counts | api/src/audience/audience.repository.ts:144, audience.service.ts `settleIfDue` | `.for('update'); return await listVotesOfRoundWithin(executor, roundId);` then `settleRound({ round, votes, now })` inside the transaction | PASS |
| A02 | 2 | A vote or retraction during settlement is refused as `round-closed` | api/src/audience/audience.repository.ts:171-180, audience.service.ts `castVote`, `retractVote` | `isNull(votingRoundTable.settledAt))).for('key share')` and `if (write === 'round-settled') return refuse('round-closed');` | PASS |
| A03 | 3 | The round settles and no entry is left without a song | api/src/setlists/setlists.service.ts:199 | `if (!(await didClaimSongWithin(executor, songId))) return;` | PASS |
| A04 | 4 | A vote for an improvement being deleted is refused, none left | api/src/improvements/improvements.repository.ts:160-180, :123 | `.for('update'); if (locked.length === 0) return false;` The deletion removes the improvement, then its votes, in one transaction | PASS |
| A05 | 5 | The announcement of a concert being deleted is `not-a-concert` | api/src/concert-registrations/concert-registrations.service.ts:277 | `if (updated === null) return refuse('not-a-concert');` | PASS |
| A06 | 6 | Close or score naming a song being deleted is `song-not-found`, nothing left | api/src/setlists/voting.service.ts:159, :200 | `if (!(await didClaimSongWithin(executor, vote.songId))) return false;` and `if (!(await didClaimEverySongWithin(executor, params.songIds)))`, both before the write | PASS |
| A07 | 7 | `save_setlist` names the setlist it created | api/src/setlists/setlists-tools.controller.ts `runSetlistCreate` | `if (filled.kind !== 'ok') return { kind: 'refused', body: { error: filled.kind, setlistId } };` | PASS |
| A08 | 8 | An entry naming a gone song is refused alone, in a batch or by a change | api/src/setlists/setlist-entry.service.ts:62, :176 | `if (!(await didClaimEverySongWithin(executor, songIds))) return { kind: 'song-not-found' };` in both | PASS |
| A09 | 9 | Several entries removed at once, gap closed, not found when none is there | api/src/setlists/setlist-entry.service.ts `removeEntriesAndCompact` | `const deletion = await deleteEntriesWithin(executor, setlistId, entryIds); await compactItemsWithin(executor, setlistId); return deletion;` | PASS |
| A10 | 10 | Taking a score off a gone song is accepted | api/src/setlists/voting.service.ts `WRITE_BY_INTENT.remove` | `await deleteVoteWithin(...); return true;` with no claim | PASS |
| A11 | 11 | An empty announcement is `empty-update` | api/src/concert-registrations/concert-registrations.controller.ts:186 | `if (Object.keys(changes).length === 0) return context.json({ error: 'empty-update' }, 400);` | PASS |
| A12 | 12 | The phone reads again when the list was read since the change was made | site/src/lib/band/band-collections.setup.ts:153, band-lists.core.ts:91, confirmed-changes.utils.ts:26 | `return !isReadSince(queryClient.getQueryState(queryKey), madeAt);` and `cancelQueries({ ...lists, predicate: isFirstRead })` then `invalidateQueries(lists)` | PASS |
| A13 | 13 | A row deleted offline never comes back while the next change leaves | site/src/lib/band/band-collections.setup.ts:106 | `await collection.utils.writeDelete(key);`, no longer skipped when the query cache lacks the row | PASS |
| A14 | 14 | A list read during a confirmation drops its tag | site/src/lib/band/confirmed-changes.utils.ts:40 | `return isCurrent ? kept : { ...kept, etag: null };` | PASS |
| A15 | Data shapes | Votes and close answer `404 song-not-found` | api/src/setlists/setlists.controller.ts:117, :141 | `if (outcome.kind === 'song-not-found') return context.json({ error: outcome.kind }, 404);` | PASS |
| A16 | Data shapes | Entry `POST` and `PUT` answer `404 song-not-found` | api/src/setlists/setlists.controller.ts, the `/:id/entries` routes | `if (appended.kind !== 'ok') return context.json({ error: appended.kind }, 404);` and the same for `updated`. An HTTP probe got both answers | PASS |
| A17 | Data shapes | No table or column changes | diff | No `*.schema.ts` and no migration in `git diff --name-status` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <changed pragma .ts files>` | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | `grep -nw any` and a grep of `as` on the changed files | Only `expect.any(...)`, test titles and prose match; no assertion outside `as const` | PASS |
| B03 | Standard 04, one wide event: "the id of each object touched, before the first read that can refuse", and blueprint `service-crud-update` ("The controller … never inspects the request body a second time") | read in full | `if (Object.keys(changes).length === 0) return context.json({ error: 'empty-update' }, 400);` at api/src/concert-registrations/concert-registrations.controller.ts:186. The other pragma slices decide this in the service (for example api/src/bars/bars.service.ts:107). `PATCH` with `{}` is refused before `patchAnnouncement` runs, so its event has no `concert.id`. Introduced: this branch; Fix size: one file plus its controller | FAIL (non-blocking) |
| B04 | Standards checklist, the other `reviewer` bullets | each changed source file and `INVARIANTS.md` read against them | No other finding. Each new `Held by:` names a test that asserts its rule | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 07c9e8fe4fb534e90301f601faf33c8ed265bc36 --coverage --reporter=verbose` | 0; 131 files, 1811 tests, coverage 100 % | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 07c9e8fe4fb534e90301f601faf33c8ed265bc36 --reporter=verbose` | 0; 69 files, 841 tests | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

Every changed test file of the feature is named in one of the two logs.

## D. Test coverage of spec

The "fails without it" cells were measured by removing the named line and running the test.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 1. The late vote counts | `counts a vote still being written when the round settles` at api/src/audience/audience.controller.test.ts:781; `expect(settled?.round?.winningSongId).toBe(vote.songId)` :791. Fails without either row lock | PASS |
| D02 | 2. Vote refused during settlement, result stands | `refuses a %s sent while the round settles` (vote) :797; `toEqual({ kind: 'refused', reason: 'round-closed' })` :808, winner :807. Fails without `key share` | PASS |
| D03 | 2. Retraction refused, result stands | same test, retraction case, :807-808. Fails without `key share` | PASS |
| D04 | 3. The round settles, no entry without a song | `settles a round whose winner is being deleted, and appends no entry without a song` :811; `select().from(setlistEntryTable)).toEqual([])` :823. Fails without the song claim | PASS |
| D05 | 4. Vote on a deleted improvement refused, none left | `answers 404 to a vote for an improvement being deleted, and keeps no vote` at api/src/improvements/improvements.controller.test.ts:249; `toEqual([200, 404])` :260 and an empty vote table. Fails without the lock | PASS |
| D06 | 5. Announcement refused as `not-a-concert` | `refuses the announcement of a concert being deleted` at api/src/concert-registrations/concert-registrations.controller.test.ts:897; `toEqual([200, 422])` :913 and `toBe('not-a-concert')`. Fails without the null check | PASS |
| D07 | 6. Close refused, vote stays open, no entry | `refuses a %s naming a song being deleted, and keeps no trace of the song` (close) at api/src/setlists/voting.controller.test.ts:456; `toEqual([200, 404])` :476, no entry :478, `status: 'voting'` :481. Fails without the claim | PASS |
| D08 | 6. Score refused, no score | same test, score case; empty `setlistVoteTable`. Fails without the claim | PASS |
| D09 | 7. The refusal names the setlist, which is empty | `names the setlist it created when one of its songs is being deleted` at api/src/setlists/setlists-tools.controller.test.ts:337; `body: { error: 'song-not-found', setlistId: setlist?.id }` :351, no entry :353. Fails without the claim | PASS |
| D10 | 8. Gone song refused alone, in a batch and by a change; nothing written | `refuses a song that is gone whichever way it comes in, and writes nothing` at api/src/setlists/setlist-entry.service.test.ts:48; three `'song-not-found'` :58-60, then `listEntries` holds only the first entry unchanged. Fails without the claim | PASS |
| D11 | 9. Entries still there removed, gap closed | `removes the entries still there in one call, and closes the gap` :67; `toStrictEqual([[second, 0], [third, 1]])` | PASS |
| D12 | 9. None there is not found | same test; `removeEntriesAndCompact(setlistId, [first], actor)).resolves.toBe('not-found')` | PASS |
| D13 | 10. Score taken off a gone song | `takes the score off a song that is gone without a refusal` at api/src/setlists/voting.controller.test.ts:486; `.status).toBe(200)` | PASS |
| D14 | 11. Empty announcement | `refuses an announcement that changes nothing` at api/src/concert-registrations/concert-registrations.controller.test.ts:885; `toEqual({ error: 'empty-update' })` :894 and status 400 | PASS |
| D15 | 12. Another member edits: list being read, just read, first read | `shows what the server holds when another member %s and the answer to the change comes %s` at site/src/lib/band/band-changes.test.ts:373; `toMatchObject(server.songs)` :394. All three cases fail when `confirm` always answers "up to date" | PASS |
| D16 | 12. Another member deletes: list being read, first read | same test, two cases; both fail under the same edit | PASS |
| D17 | 12. Another member deletes, and the list had just been read | (none found) The `it.each` table at site/src/lib/band/band-changes.test.ts:366 has no `['deletes the row', 'after a read']`. Case to add: `song-1` is edited, another member deletes it, the `GET` is answered, then the `PUT`; the list must not hold `song-1`. The probe that added it passed, so the behaviour is right today | FAIL (non-blocking) |
| D18 | 13. A row deleted offline never comes back | `never brings back a deleted row while the next change made with no network leaves` :401; `toEqual(['Next'])` :420, :424. Fails when `writeDelete` is again skipped for a row the cache lacks | PASS |
| D19 | 14. The tag is dropped | `drops the tag of a read during which a change was confirmed` at site/src/lib/band/confirmed-changes.utils.test.ts:111; `toEqual({ etag: null, rows: ['Creep'] })` :117 | PASS |
| D20 | Data shapes. `404 song-not-found` on votes and close | api/src/setlists/voting.controller.test.ts:476-477, over HTTP | PASS |
| D21 | Data shapes. `404 song-not-found` on `POST /entries` and `PUT /entries/:entryId` | (none found over HTTP) D10 asserts the service outcome only. If the controller answered 409 to `POST /api/setlists/:id/entries` with an unknown `songId`, no test would fail. The probe got 404 and `{ error: 'song-not-found' }` on both routes, so the behaviour is right today | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `recordVoteUnlessSettled`, `deleteVoteUnlessSettled` (api/src/audience/audience.repository.ts) | Check-then-write | `FOR KEY SHARE` on the unsettled round, in the write's transaction; duplicates by `onConflictDoNothing`. Concurrent tests D01 to D03 | PASS |
| E02 | `settleIfDue` (api/src/audience/audience.service.ts) | Check-then-write | `FOR UPDATE` on the round, votes read after it, then `hasClaimedRoundForSettlement`, an `UPDATE … WHERE settled_at IS NULL RETURNING`. Concurrent tests D01 to D04 | PASS |
| E03 | `appendSongUnlessGoneWithin` (api/src/setlists/setlists.service.ts:199) | Check-then-write | Song claimed by `UPDATE … RETURNING` (api/src/songs/song-update.repository.ts:74). Concurrent test D04 | PASS |
| E04 | `didUpsertVote`, `deleteImprovement` (api/src/improvements/improvements.repository.ts) | Check-then-write | `FOR UPDATE` on the improvement. Concurrent test D05 | PASS |
| E05 | `patchAnnouncement` → `updateConcertAnnouncement` | Check-then-write | The `UPDATE … RETURNING` decides, and no row back is the refusal. Concurrent test D06 | PASS |
| E06 | `scoreSong`, `closeVote` (api/src/setlists/voting.service.ts) | Check-then-write | Setlist and songs claimed in the transaction. Concurrent tests D07, D08 | PASS |
| E07 | `appendEntriesOnceWithin` (api/src/setlists/setlist-entry.service.ts), used by `appendEntry`, `addEntries`, `addEntriesWithoutNotice` | Check-then-write | Setlist and songs claimed in the transaction. Concurrent test D09, through `save_setlist` | PASS |
| E08 | `patchEntry` (api/src/setlists/setlist-entry.service.ts:176) | Concurrent proof | The claim holds: a probe that sent `PUT /entries/:entryId { songId }` during the deletion of that song got 404 and left the entry on its former song. No test in the repository fires the two at once; D10 patches to a song already gone. If the claim moved out of the transaction, the two requests could leave an entry naming a deleted song, and no test would fail. Case to add: that probe | FAIL (non-blocking) |
| E09 | `removeEntriesAndCompact` → `deleteEntriesWithin` | Check-then-write | Setlist claimed first, and the count of deleted rows decides the answer | PASS |
| E10 | `deleteVotesOfMember`, `deleteVotesOfSong` (api/src/setlists/voting.repository.ts) | Check-then-write | No decision is read first; each runs in the transaction of the deletion | PASS |
| E11 | Module-level state in the changed api files | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` finds nothing added by the diff | PASS |

On Aurora DSQL, `FOR UPDATE` and `FOR KEY SHARE` on one row conflict at commit in both orders, as the matrix of [the AWS page the spec cites](https://docs.aws.amazon.com/aurora-dsql/latest/userguide/working-with-concurrency-control.html) says (read during this review). `getDatabase` retries the losing transaction whole.

## Blocking findings

None.

## Non-blocking findings

- B03 — the empty announcement is refused in the controller, so its wide event carries no `concert.id`, where the other slices decide it in the service.
- D17 — no test for a row deleted by another member when the list had just been read.
- D21 — no HTTP test of `404 song-not-found` on the two entry routes.
- E08 — no concurrent test of an entry changed to a song being deleted.

## Notes

- `recordVoteUnlessSettled`, `deleteVoteUnlessSettled` and `didUpsertVote` carry `@FollowsBlueprint repository-owned-transaction-losing-a-race-quietly`, whose text describes a transaction opened by an insert the primary key can refuse. These open with a row lock. Would a blueprint of their own serve the next author better?
- The races were run on local Postgres. The DSQL behaviour is read from its documentation, not measured here.

## Verdict: PASS
