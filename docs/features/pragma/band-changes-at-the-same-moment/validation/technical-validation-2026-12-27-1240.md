# Technical validation — Two members act at the same moment, and nobody is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 22d2820df0349c1517d09f591967e72a802e5722
- Run at: 2026-12-27T12:21:20Z
- Round: 1
- Reviewed: 12a67eb2762dd715d11aba8091476072ac15363c
- Touched workspaces: @borso-app/pragma

[The previous report](technical-validation-2026-12-27-1145.md) was a round 2, so this is a round 1 on the revision made since its `Reviewed:` commit. The code of that revision is in one commit, `12a67eb27`. The other rows stand in the earlier reports and are left out. No merge is in the range, and no commit message dismisses a finding.

1 use case routed to /visual-validation; out of scope for this report. It is the scroll of the closing panel, changed by the negative margins of `VoteClosePanel.tsx:80`.

Paths are relative to `apps/pragma/`. "Probe" means a temporary back-e2e test, run in this worktree against the real API and a local Postgres, then removed. `git status --short` was empty after the last one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Decided | "The state of a setlist nobody ever voted on is read from the database as closed, so every answer, comparison, assistant tool and live message says closed" | api/src/setlists/setlists.repository.ts:30 | `` status: sql<SetlistStatus>`coalesce(${setlistTable.status}, ${SETLIST_LOCKED})`.mapWith( ``, in the one projection every read, claim and `returning` of a whole setlist uses. This fixes A01 of the previous report | PASS |
| A02 | Decided | "A phone on the version before still names it as none, and the server reads that as closed" | api/src/setlists/voting.core.ts:23 | `return seen?.status === null ? { ...seen, status: resolveSetlistStatus(seen.status) } : seen;` | PASS |
| A03 | Decided | "It names only what refuses the close, so a note, a key or a name cleared since is left out" | site/src/components/organisms/vote-close-changes.core.ts:50 | `.filter(([field]) => field in changed && !CLEARED_VALUES.has(item[field]))`, with `null` and `''`. The server lets through the same values, `LEFT_BY_A_CLOSE` at voting.core.ts:52 | PASS |
| A04 | Decided | "A text the server trims […] is trimmed by the form before it is sent. Any other text […] is sent and stored as typed" | api/src/tasks/tasks.schema.ts:21; site/src/routes/catalog/song-draft.core.ts | The sentence now matches the code, which closes A03 of the previous report. `title: titleTrimmed` beside `structureNotes: draft.structureNotes`. The texts with outer spaces in C02 are saved three times with no refusal | PASS |
| A05 | Decided | "The same file fails when a change accepts a field that no row fills, unless it says why" | test/one-member-alone.test.ts:154, :197, :623 | The test compares a list of schemas written by hand. Two rows of a member that accept a `seen` are not in it: `takeCommentUpdateSchema` (api/src/takes/takes.schema.ts) and the two mastery schemas (api/src/mastery/mastery.schema.ts). Failing case: add a field to `masteryOverrideRowSchema`, and the test still passes with no row and no reason. No defect follows today: no screen edits a comment, and a mastery score is one tap | FAIL (non-blocking) |
| A06 | Decided | same sentence, "unless it says why" | test/one-member-alone.test.ts:199, :200, :216 | Two reasons are false. (1) `'song.spotifyTrackId': 'no form changes the Spotify track of a song'`. Picking another Deezer track sets `spotifyTrackId: null` (`applyExternalIdentityToDraft`, song-draft.core.ts). Probed on a song with a stored Spotify track: the save sends `"spotifyTrackId":null` with `seen` `"stored-one"`. (2) `'clip.laneId'` and `'clip.offsetSeconds'` are "held by the drag tests of SketchPage.test.tsx", and that file drags nothing. Neither hides a refusal: three picks answered 200, 200, 200, and three moves of a clip, two of them during a save, answered 200, 200, 200 | FAIL (non-blocking) |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | the changed source files, read against the `reviewer` bullets | No finding | PASS |
| B02 | Lint and types | `pnpm exec oxlint --type-aware apps/pragma`, and `pnpm --filter @borso-app/pragma run typecheck` | exit 0 and exit 0 | PASS |
| B03 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nw any` and `grep " as "` on the changed files | Only `as const`. `any` appears only in `expect.any(String)` | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 22d2820df0349c1517d09f591967e72a802e5722` printed no gate and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 22d2820df0349c1517d09f591967e72a802e5722 --coverage --reporter=verbose` | 0 (30 files, 595 tests, coverage 100 %). Names `voting.core.test.ts`, `lineup-names.core.test.ts` and `vote-close-changes.core.test.ts` | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 22d2820df0349c1517d09f591967e72a802e5722 --reporter=verbose` | 0 (75 files, 1194 tests). Names `one-member-alone.test.ts` and `two-changes-to-one-row.test.ts`, whose case on `PUT /api/setlists/:id/vote-status` failed in the previous report and passes | PASS |
| C03 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Every answer says closed for a setlist nobody voted on | `answers the state of a setlist nobody voted on as closed, on every route that answers it` at api/src/setlists/voting.controller.test.ts:569; `expect([created, renamed, read, ...listed.setlists].map(({ status }) => status)).toEqual([` with four `'locked'` | PASS |
| D02 | A phone on the version before names it as none | `opens the vote of a setlist nobody voted on when its author saw its state as %s, …` at voting.controller.test.ts:594, with `null`; `expect(await change('voting', seen)).toBe(200)`, then `toBe(409)` once it is open | PASS |
| D03 | A member creates a setlist, then opens its vote | `creates a setlist, then opens its vote from the menu` at test/one-member-alone.test.ts:847; `toEqual([201, 200])` :860 | PASS |
| D04 | A member renames a setlist, then opens its vote | `renames a setlist nobody ever voted on, then opens its vote from the menu` at test/one-member-alone.test.ts:864; `toEqual(NONE)` :873 | PASS |
| D05 | A text sent, stored and named next are one | `saves three times, each once the last is answered: $form` :708; `toEqual(NONE)` :714, and the field is really sent, :716 | PASS |
| D06 | What is typed during a save is accepted | `saves what is typed while the last save is on its way: $form` :719; `toEqual(NONE)` :730, :734, :738 | PASS |
| D07 | What is saved at once, during a save, is accepted | `saves at once, twice while a save is on its way: $form` :690; `toEqual(NONE)` :703 | PASS |
| D08 | What was cleared since a refused close is not named | `leaves out what was cleared since, which refuses no close` at site/src/components/organisms/vote-close-changes.core.test.ts:40; `toEqual([{ title: 'So What', key: 'voting.changedSince.note' }])` :50 | PASS |
| D09 | A field no row fills fails the file, unless it says why | `holds every field a form may send in a row, or says why no row sends it` at test/one-member-alone.test.ts:623; `expect(accepted.toSorted()).toEqual(held.toSorted())` :633. It holds for the schemas it lists. A05 names those it leaves out | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `updateVoteSettings` (api/src/setlists/voting.repository.ts:143) | Check-then-write | The row is claimed first: `refuseUnseenChange(seen, settings, (await claimSetlistWithin(executor, setlistId)) ?? {});`. The claim is an `UPDATE … RETURNING`, so a second change waits and compares the new value. Concurrent test: `refuses one of two changes of one field sent at the same moment, and keeps the other` at test/two-changes-to-one-row.test.ts:570, with `Promise.all`, on `PUT /api/setlists/:id/vote-status` | PASS |
| E02 | `updateSetlistName`, `scoreSong`, `closeVote` | Check-then-write | Same claim, `claimSetlistWithin` (setlists.repository.ts). Only the type of the status they read changed. Concurrent test for the close: `applies one of two closes that saw the same setlist at the same moment, and keeps the song added since` in voting.controller.test.ts | PASS |
| E03 | `patchSession` from `save_session` (api/src/sessions/sessions-tools.controller.ts:63) | Check-then-write | The write path is unchanged. The tool now turns names into ids before it, in what is written and in what was seen. A late change is refused: `expect([late.isError, unread.isError]).toEqual([true, true])` in sessions-tools.controller.test.ts. The same row is raced by two-changes-to-one-row.test.ts:570 on `PUT /api/sessions/:id` | PASS |
| E04 | Per-process state | Module-level variables | The grep for a module-level `Map`, `Set` or `let` in the three changed API folders prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

- A05 — the test that lists every field a change accepts leaves out the comment of a take and the mastery scores, so the sentence of the spec is wider than the test.
- A06 — two of the reasons it gives are false: a song form does clear the Spotify track, and no test of `SketchPage.test.tsx` drags a clip.

## Notes

- The spec does not name three changes of this commit, so it is incomplete on them. An assistant now reads the line-up of an entry in the form it writes it, with `lineupOverride` and a member who sits out. It names the friends of a session by member. `GET /api/setlists/:id/votes` answers `targetSongCount: null` when no number was set, where it answered 15. The first two have tests. No screen reads that last route, on this branch or on `main`.
- `save_session` with a `seen` and no `session` creates the session and ignores the `seen`, where the strict schema refused it before. Is that meant?
- The probes ran on local Postgres, not on Aurora DSQL.

## Verdict: PASS
