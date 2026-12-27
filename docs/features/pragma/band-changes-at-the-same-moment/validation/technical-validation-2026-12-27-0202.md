# Technical validation — Two members act at the same moment, and nobody is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design (Tier 1)
- Branch: claude/simultaneous-writes
- Base: 213085cb306897a3c540b603815d17f3c765c573
- Run at: 2026-12-27T02:20:00Z
- Round: 1
- Reviewed: b883e63b9d28e75383e0d11ee507c498e0479ca1
- Touched workspaces: @borso-app/pragma (reviewed here), @borso-app/last-loop-lepin (not reviewed here)

[The previous report](technical-validation-2026-12-27-0114.md) passed, so this is a round 1 on the revision made since its `Reviewed:` commit. The rows on code the revision did not touch stand in that report and are left out. In `apps/pragma` the revision is one commit, `8d1f98fbb`. It answers the four non-blocking findings of that report: B03 is A01 and D01 here, D17 is D05, D21 is D04, and E08 is D02, D03 and E01.

The revision also changes `apps/last-loop-lepin` and, for that feature, `docs/standards/06-data-fetching.md`. Both belong to `docs/features/last-loop-lepin/edition-changed-by-two-organisers/spec/spec.md` and are not reviewed here.

0 use cases routed to /visual-validation; out of scope for this report. Paths are relative to `apps/pragma/`. "Probe" means a temporary edit run in this worktree and then restored.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | 11 | An announcement that changes nothing is refused as `empty-update`, and the wide event names the concert | api/src/concert-registrations/concert-registrations.service.ts:272-273 | `addWideEventFields({ 'concert.id': sessionId });` then `if (Object.keys(changes).length === 0) return refuse('empty-update');` | PASS |
| A02 | Data shapes | `PATCH …/announcement` answers `400 { "error": "empty-update" }` | api/src/concert-registrations/concert-registrations.controller.ts:44, :187-190 | `'empty-update': 400,` and `return context.json({ error: outcome.reason }, STATUS_BY_REFUSAL[outcome.reason]);` | PASS |
| A03 | 8, amended | An entry changed to a song being deleted keeps its former song, or goes with the song when the change came first | api/src/setlists/setlist-entry.service.ts, `patchEntry` (not changed by the revision) | `if (!(await didClaimEverySongWithin(executor, songIds))) return { kind: 'song-not-found' };` then `updateEntryWithin(executor, setlistId, entryId, input)` in the same transaction | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <the 6 changed pragma .ts files>` | exit 0, nothing printed | PASS |
| B02 | Type assertions and `any` | `grep -nw any` and a grep of `as` on the same files | Only `as const`, `as const satisfies` and test titles match | PASS |
| B03 | Standards checklist, every `reviewer` bullet | the 3 changed source files and `api/src/setlists/INVARIANTS.md` read in full | No finding. The two new rules of `INVARIANTS.md` are true, and each `Held by:` names a test that asserts its rule (D02, D03) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 213085cb306897a3c540b603815d17f3c765c573 --coverage --reporter=verbose` | 0; 11 files, 352 tests, `band-changes.test.ts` among them. The coverage table is empty (0/0), because the revision changes no source file the coverage gate reads | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 213085cb306897a3c540b603815d17f3c765c573 --reporter=verbose` | 0; 72 files, 853 tests, `setlists.controller.test.ts` and `concert-registrations.controller.test.ts` among them | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling `*.utils.test.ts` | none missing | PASS |

## D. Test coverage of spec

Each "fails" below was measured with a probe.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | 11. The empty announcement is refused, and its wide event names the concert | `refuses an announcement that changes nothing, and names the concert on the wide event` at api/src/concert-registrations/concert-registrations.controller.test.ts:886; `toEqual({ error: 'empty-update' })` :896 and `toContain(` `"concert.id":"${sessionId}"` `)` :897. Fails when the refusal comes before the field is added | PASS |
| D02 | 8. An entry changed to a song being deleted keeps its former song | `refuses to change an entry to a song being deleted, and keeps its former song` at api/src/setlists/setlists.controller.test.ts:741; `expect([deletion.status, change.status]).toEqual([200, 404])` :748, then the entry row still holds `songId: entry.songId` :749. Fails without the claim | PASS |
| D03 | 8. The entry goes with the song when the change came first | `deletes an entry with the song it was just changed to` :754; `expect([change.status, deletion.status]).toEqual([200, 200])` :761 and an empty `setlistEntryTable` :762. Fails without the claim, and when the claim runs in a transaction of its own | PASS |
| D04 | Data shapes. `404 song-not-found` on `POST /entries` and `PUT /entries/:entryId` | `answers 404 song-not-found to an entry added with or changed to a song that is gone` :718; `toEqual([404, { error: 'song-not-found' }])` :737 and :738. Fails when the routes answer 409 | PASS |
| D05 | 12. Another member deletes the row, and the list had just been read | `shows what the server holds when another member %s and the answer to the change comes %s`, case `['deletes the row', 'after a read']` at site/src/lib/band/band-changes.test.ts:370; `toMatchObject(server.songs)` :395. Two guards hold this case, `if (isGone) throw` (site/src/lib/band/band-collections.setup.ts:111) and the new read decided at :153. It passes with either one alone and fails without both, so the claim itself is covered | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `patchEntry` (api/src/setlists/setlist-entry.service.ts) | Concurrent proof | The song is claimed by an `UPDATE … RETURNING` in the write's transaction. D02 and D03 fire the change and the deletion at once, one test per order, and assert the statuses and the rows | PASS |
| E02 | `patchAnnouncement` → `updateConcertAnnouncement` (api/src/concert-registrations/concert-registrations.service.ts:276-277) | Check-then-write | The write decides: `if (updated === null) return refuse('not-a-concert');`. Concurrent test `refuses the announcement of a concert being deleted` at concert-registrations.controller.test.ts:902, passed in C02 | PASS |
| E03 | Module-level state in the changed api files | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` finds nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- The races were run on local Postgres. Their behaviour on Aurora DSQL is read from its documentation in the previous report, not measured.

## Verdict: PASS
