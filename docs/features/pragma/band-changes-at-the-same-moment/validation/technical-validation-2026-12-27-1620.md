# Technical validation — Two members act at the same moment, and nobody is told a lost change was saved

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none, by design (the brief passes `none`)
- Branch: claude/simultaneous-writes
- Base: 12a67eb2762dd715d11aba8091476072ac15363c
- Run at: 2026-12-27T14:03:17Z
- Round: 1
- Reviewed: ed4914169fc55cb8033d9baa8e66a6c38938515c
- Touched workspaces: @borso-app/pragma

[The previous report](technical-validation-2026-12-27-1240.md) passed, so this is a round 1 on the revision made since its `Reviewed:` commit. The Pragma part of that revision is one commit, `3805eb059`. The other rows stand in the earlier reports and are left out. No merge is in the range, and no commit message dismisses a finding.

The range also holds commits of `apps/last-loop-lepin`. They belong to another spec, `edition-changed-by-two-organisers`, which has its own reports. They were not reviewed here.

0 use cases routed to /visual-validation; out of scope for this report. The Pragma part of the revision changes no file of the site.

Paths are relative to `apps/pragma/`. "Red probe" means one line of the source was broken, the named test was run alone and failed on its assertion, and the line was restored. `git status --short` was empty after the last one.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Decided | "`save_session` refuses a `seen` without a `session`, because a new session was seen by nobody" | api/src/sessions/sessions-tools.controller.ts:51 | `const creation = seen === undefined ? fields : { ...fields, seen };`, then `parseToolFields(sessionCreateSchema, creation)`. Both members of `sessionCreateSchema` are `.strict()` and know no `seen`, so the parse refuses before `createSession` | PASS |
| A02 | Decided | "An assistant names the friends each member brings to a session by member, as it reads them" | api/src/sessions/sessions-tools.controller.ts:49, :59 | `const fields = await resolveFriendsCounts(named);` for what is written, and `buildSeenUpdate(seen, sessionSeenToolInputSchema, resolveFriendsCounts)` for what was seen | PASS |
| A03 | Decided | "Several instruments are a list, a member who sits out has an empty list, and `lineupOverride` holds the line-up of that entry alone" | api/src/instruments/lineup-names.core.ts:49; api/src/setlists/setlist-tool.core.ts:88 | `onlyName !== undefined && otherNames.length === 0 ? onlyName : instrumentNames`, and `entry.lineupOverride === null ? null : nameLineup(entry.lineupOverride, names)` | PASS |
| A04 | Decided | "`GET /api/setlists/:id/votes` answers `targetSongCount` as `null` when no number of songs was set" | api/src/setlists/voting.service.ts:84 | `targetSongCount: setlist.targetSongCount,` with no default | PASS |
| A05 | Decided | "No screen reads that route" | site/src/lib/queries/setlist-change-requests.queries.ts:205 | The only call of the site on `setlists[':id'].votes` is `votes[':songId'].$put(`. The board is built from `setlists.votes.$get`, another route (site/src/lib/band/band-lists.setup.ts:98) | PASS |
| A06 | Decided | "The same file fails when a change accepts a field that no row fills, unless it says why". Closes A05 of the previous report | test/one-member-alone.test.ts:179, :185, :186 | `mastery: masteryDefaultRowSchema`, `songMastery: masteryOverrideRowSchema` and `takeComment: takeCommentUpdateSchema` are now in the compared list. Every route schema of `api/src` that accepts a `seen` is in it. Red probe: a field added to `masteryOverrideRowSchema` fails the test | PASS |
| A07 | Decided | Same sentence, "unless it says why". Closes A06 of the previous report | test/one-member-alone.test.ts:213, :475 | The false reason on the Spotify track is gone, and the row `Search a song` now sends `'song.spotifyTrackId'` over a stored track. The clip reasons read `'held by "moves a clip three times" below'`, a test that exists | PASS |
| A08 | Decided | The new reasons are true | test/one-member-alone.test.ts, `SENT_BY_NO_ROW` | "no screen scores a member on one song": the site has no call that writes `mastery.overrides`, only its `$get`. "no screen changes a comment, it is added or deleted": the site calls only `comments.$post` and `comments[':commentId'].$delete` (site/src/lib/queries/take-change-requests.queries.ts:20, :30) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Standards checklist | `sessions-tools.controller.ts`, the one changed source file, read in full against the `reviewer` bullets | No finding | PASS |
| B02 | Lint and types | `pnpm exec oxlint --type-aware apps/pragma`, and `pnpm --filter @borso-app/pragma run typecheck` | exit 0 and exit 0 | PASS |
| B03 | No type assertion beyond `as const` and `as unknown`, no `any` | `grep -nwE "any\| as "` on the four changed files | No `any`, and no assertion added by the diff | PASS |

## C. Tests pass

`scripts/pre-push-passed.sh 12a67eb2762dd715d11aba8091476072ac15363c` printed no gate and exited 1, so every run was made here.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 12a67eb2762dd715d11aba8091476072ac15363c --coverage --reporter=verbose` | 0 (5 files, 26 tests). Names `tool-coverage.test.ts` and `stale-scope-coverage.test.ts`. The coverage table is empty, 0 of 0, because the revision changes no gated file | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 12a67eb2762dd715d11aba8091476072ac15363c --reporter=verbose` | 0 (69 files, 1164 tests). Names the three changed test files: `one-member-alone.test.ts`, `sessions-tools.controller.test.ts` and `voting.controller.test.ts` | PASS |
| C03 | @borso-app/pragma | `vitest run` of `setlists-tools.controller.test.ts` and `sessions-tools.controller.test.ts`, which the new sentences of the spec cite | 0 (16 tests) | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | none missing | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A `seen` without a `session` is refused, and no session is added | `refuses to add a session that says what its author saw, and adds none` at api/src/sessions/sessions-tools.controller.test.ts:134; `expect(refused.isError).toBe(true)` :143 and `toEqual([])` on the table :144. Red probe: dropping `seen` again fails it | PASS |
| D02 | Friends are named by member, written and seen | `takes the friends of each member by name, and as the assistant read them` at sessions-tools.controller.test.ts:102; `expect(accepted.isError).toBe(false)` :129, `expect([late.isError, unread.isError]).toEqual([true, true])` :130 | PASS |
| D03 | Several instruments are a list, and a member who sits out has an empty list | `takes the line-up of an entry as the assistant read it, two instruments and a member sitting out included` at api/src/setlists/setlists-tools.controller.test.ts:377; `lineup: { Léa: ['Guitare', 'Chant'], Hugo: [] }` :403 | PASS |
| D04 | The line-up read is accepted as seen, and `lineupOverride` holds that entry alone | same test; `expect([first.isError, second.isError]).toEqual([false, false])` :408, and `lineupOverride: { Hugo: 'Chant' }` :411 | PASS |
| D05 | `targetSongCount` is `null` when no number was set | `reads a setlist that was never voted on as locked, with no number of songs` at api/src/setlists/voting.controller.test.ts:158; `toMatchObject({ status: 'locked', targetSongCount: null })` :170. Red probe: a default of 15 fails it | PASS |
| D06 | A mastery score typed during a save is accepted | `scores an instrument three times, twice while a save is on its way` at test/one-member-alone.test.ts:867; `expect(await readRefusedOf(3)).toEqual(NONE)`, then the three scores sent. Red probe: a wrong score named as seen fails it | PASS |
| D07 | A clip moved during a save is accepted, on both its lane and its time | `moves a clip three times, twice while a save is on its way` at test/one-member-alone.test.ts:896; `expect(await readRefusedOf(3)).toEqual(NONE)`, then `{ laneId: ID.otherLane, offsetSeconds: 3 }` among the bodies sent. Red probe: a wrong time named as seen fails it | PASS |
| D08 | A song whose stored Spotify track is cleared by another pick is saved with no refusal | `saves three times, each once the last is answered: 'a song, Search a song'`; `expect(listSentFields()).toEqual(expect.arrayContaining(listNames(typed)))`. Red probe: a draft that no longer sends the Spotify track fails it | PASS |
| D09 | A field no row fills fails the file, unless it says why | `holds every field a form may send in a row, or says why no row sends it` at test/one-member-alone.test.ts:677; `expect(accepted.toSorted()).toEqual(held.toSorted())` :687. Red probe in A06 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `createSession` from `save_session` (api/src/sessions/sessions-tools.controller.ts:52) | Check-then-write | The write is unchanged. The new refusal reads only the request, no row. The insert is held by the primary key, `.onConflictDoNothing({ target: sessionTable.id })` (sessions.repository.ts:113). The prepared concert is claimed in the same transaction by a conditional `UPDATE … RETURNING`, `didClaimConcertWithin` (sessions.repository.ts:153). Concurrent test of that claim, through the update route: `never leaves a practice preparing a concert deleted while the link was written` at sessions.controller.test.ts:289 | PASS |
| E02 | `patchSession` from `save_session` | Check-then-write | Not changed by this revision. Its row stands as E03 of the previous report | PASS |
| E03 | Per-process state | Module-level variables | The grep for a module-level `Map`, `Set` or `let` in `api/src/sessions/*.ts` prints nothing | PASS |

## Blocking findings

None.

## Non-blocking findings

None.

## Notes

- `save_session` is the only assistant tool that refuses a `seen` when it creates. Read in the code, not run: `save_song` (songs-tools.controller.ts:128), `save_task` (tasks-tools.controller.ts:50), `save_setlist` (setlists-tools.controller.ts:137) and the gear tool (gear-items-tools.controller.ts:29) create the row and drop the `seen` in silence. The spec names only `save_session`, so this is no finding. Should the reason it gives, "a new session was seen by nobody", hold for them too?
- The list of schemas in `one-member-alone.test.ts` is still written by hand. It is complete today. A new schema that accepts a `seen` would not fail the test until someone adds it.
- The tests ran on local Postgres, not on Aurora DSQL.

## Verdict: PASS
