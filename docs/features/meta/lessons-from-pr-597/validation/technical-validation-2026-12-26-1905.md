# Technical validation — Friction inventory of PR #597

One blocking finding needs a fix. A typed duration is still replaced by the sum when it reaches the phone while the other member's form is open. One non-blocking finding and three questions are left to triage.

- Spec: [`../inventory.md`](../inventory.md), a kaizen sweep. Its `fixed:` and `dantotsu:` decisions are the claims checked.
- Plan: none, by design for a sweep.
- Branch: `claude/lessons-from-pr-597`, read in the worktree `worktree-agent-acab42dba96d3843f`
- Base: 908af918801a0bb6bfca4a5f9c90d76731c024b8
- Run at: 2026-12-26T19:05:57Z
- Round: 1
- Reviewed: c1878e834cab6dcb05ef51edde2bca91ad926b75
- Touched workspaces: `@borso-app/pragma` (site sources, api tests and `INVARIANTS.md`), `.claude/`, `docs/`

The previous report, [`technical-validation-2026-12-26-1810.md`](./technical-validation-2026-12-26-1810.md), is a round 1 that passed at `908af9188`. This is round 1 on the revision made since, the diff `908af9188...c1878e834`. The rows of the inventory that revision does not touch stand in the earlier report and are left out here.

Rows built from the revision: row 34 (new decision `fixed:`), row 25 (reworded), the two tests commit `1d11862db` adds for row 14, and the four dismissals commit `9cc8c83c9` writes about the earlier report. Rows 35 and 36 are a merge into another pull request and a question for the operator, with no code, and were skipped. `git rev-list --merges` prints no commit above the base.

0 use cases routed to `/visual-validation`. No screen changed.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Row 34 | A save names no duration when a member who saw no typed one changes the source tracks | `apps/pragma/site/src/lib/queries/change-request-body.core.ts:87-95`, `songs.queries.ts:123-126`, `catalog-change-requests.queries.ts:32` | `const isSum = row.durationSeconds === sumSourceDurations(tracks.data);` … `return { durationSeconds: wasDurationTyped ? null : undefined };`, fed by `input: isDurationTyped(songs.get(id)?.durationSeconds ?? null, songs.get(id)?.sourceTracks ?? [])` and sent as `json: selectSongChanges(song, change.input)` | PASS |
| A02 | Row 34, "a save sends a duration only when the member typed or emptied one", and commit `c1878e834`, "keep a typed duration when another member changes the tracks" | The same, when the typed duration reaches the phone after the form was built | `songs.queries.ts:123-126` | Run, probe 1. Input: the phone holds song-1 with two source tracks (292 s and 108 s) and `durationSeconds: 330`, typed by another member. A form built while the song still lasted the sum, 400, saves with one track removed, so it calls `mutateAsync({ id: 'song-1', durationSeconds: 292, sourceTracks: [PICKED_TRACK] })`. Sent body: `{ "durationSeconds": null, "sourceTracks": [...] }`, where the claim allows `{ "sourceTracks": [...] }`. The API takes the sum for that body (`songs.controller.test.ts:1194,1198`, `put(mashup.id, { durationSeconds: null, sourceTracks: [TOUT_DONNER] })` then `toBe(200)`), so the typed 330 becomes 292 and the member who saved never emptied it. Cause read: `input` is read from the list when the save runs, and the form shows the values it was built with once a field is touched (`docs/knowledge/tanstack-form-reset-values-are-replaced-at-the-next-render.md`, and `formKey` at `SongEditPage.tsx:98` holds the id alone). The form half is read, not run. Introduced: this branch narrows the case from any phone that did not hold the typed duration to a form open and touched when it arrives. Fix size: one file plus the call site, since the form knows what it showed (`isDurationTyped` in its draft, `song-draft.core.ts:129`) | FAIL (blocking) |
| A03 | Row 34 | A member who types a duration sends it, and one who takes a typed duration back to the sum sends an emptied one | `change-request-body.core.ts:91-94` | `if (!isSourced \|\| !isSum) return {};` leaves a typed value in `song.changes`, and `wasDurationTyped ? null` sends the emptied one | PASS |
| A04 | Commit `c1878e834`, "A phone on the earlier bundle, and a change it kept, still send the earlier body" | A change kept with no input is sent as the earlier build sent it | `change-request-body.core.ts:89-90` | `const isSeen = typeof wasDurationTyped === 'boolean';` and `if (!('durationSeconds' in changes) \|\| !isSeen \|\| !tracks.success) return {};` | PASS |
| A05 | Row 34 | The API keeps a typed duration against a save that names source tracks alone | `apps/pragma/api/src/songs/song-source-tracks.core.ts:74-95`, not changed by the revision | `return isNeverSourced \|\| isDurationTyped(stored.durationSeconds, stored.sourceTracks);` and `written.durationSeconds === undefined ? keptSeconds : written.durationSeconds` | PASS |
| A06 | Row 34, second half | The whole list of source tracks still wins, left as a question for the operator | none | A pure deferral. No code is claimed | PASS |
| A07 | Row 25, reworded | The routing sizes a task against the unmerged branches, and the spec names them | `.claude/skills/route/SKILL.md:24` | "`git diff --stat origin/main...origin/<branch> -- apps/<app>` per unmerged branch. The spec names that branch, so the plan gets a slice joining them" | PASS |
| A08 | Row 14, commit `1d11862db` | The setlist fill and the reads that are no band list are held by a test | `apps/pragma/site/src/lib/band/band-lists.core.test.ts:133`, `site/src/lib/queries/persisted-query.core.test.ts:102-105` | `expect(fillFieldsAddedSince('setlists', { id: 'setlist-1' })).toEqual({ id: 'setlist-1', spotifyPlaylist: null })` and `expect(fillKeptRows({ queryKey: songKeys.search('zombie'), state: { data: rowsElsewhere } })).toBe(rowsElsewhere)` | PASS |
| A09 | Commit `9cc8c83c9`, dismissal of the earlier A07 | The body a create was first sent with is not kept | `apps/pragma/site/src/lib/band/refused-changes.core.ts:22-29` | `keptMutationSchema` holds `collection`, `type`, `key`, `original`, `modified` and `changes`, and no sent body. The merge of #597 is dated `2026-12-26T17:12:35+00:00`, the hour the message names | PASS |
| A10 | Commit `9cc8c83c9`, dismissal of the earlier D12 | `scripts/browser/touch-drag.ts` has no test beside it | `scripts/browser/` | `ls scripts/browser` prints four test files, and `touch-drag.core.test.ts` is the only one of `touch-drag`. The message's "prints touch-drag.core.test.ts alone" is true of the drag files, not of the folder | PASS |
| A11 | Commit `9cc8c83c9`, dismissal of the blueprint note | `recordSourceTrackAnswer` carries the same marker with the same two arguments | `apps/pragma/api/src/songs/spotify-lookup-pass.repository.ts:31-35` | `// @FollowsBlueprint repository-conditional-claim` above `export async function recordSourceTrackAnswer(songId: string, answer: SourceTrackAnswer)` | PASS |
| A12 | Commit `9cc8c83c9`, "The note on the plan is fixed" | The routing writes the neighbouring branch into the spec | `.claude/skills/route/SKILL.md:24` | Quoted in A07 | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 4 source files and 5 test files the revision changes under `apps/pragma` | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` and a grep for `as <Type>` on the same files | `any` appears in three test titles and in `expect.any(String)`. The only assertion added is `as const` at `change-request-body.core.test.ts:235` | PASS |
| B03 | Typecheck | `pnpm exec tsc --noEmit` in `apps/pragma` | exit 0 | PASS |
| B04 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" (`01-naming.md:336`) | `apps/pragma/api/src/songs/INVARIANTS.md` read in full | "A save from the site never names a sum the form computed." at `INVARIANTS.md:61`. In this file a save is a POST or a PUT (`songs.controller.test.ts:966-967` runs both under "refuses a save naming %s"), and a create from the site names the sum: `change-requests.queries.test.tsx:381,391` sends `durationSeconds: 292` with one track of 292 s. Nothing breaks, since no typed duration exists before a create. Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" (`01-naming.md:339`) | the two rules the revision adds | `songs.controller.test.ts:1186` asserts `expect(kept).toBe(330)` after a save naming tracks alone, and `toBe(200)` after an emptied duration. `change-request-body.core.test.ts:261` asserts `expect(removed).toEqual({ sourceTracks: shorter })`. The second rule's sentence about an emptied duration is the case of A02 | PASS |
| B06 | Standards checklist: derived types (`03-typing.md:132`), untrusted input (`03-typing.md:135`), a site rule that restates an API rule (`02-purity-and-core-files.md:291`) | the 4 changed source files read in full | The hand-written `SongSavePayload` is gone from `song-draft.core.ts`, and `payloadFromDraft` is checked against the client's body at `SongEditPage.tsx:109`. The kept `input` is `unknown`, narrowed by `typeof wasDurationTyped === 'boolean'`. The sum and the typed test come from `@domain/source-track.core` on both sides | PASS |
| B07 | Standards checklist: verb table, negated booleans, comments, file names (`01-naming.md:341-361`), test names (`10-testing.md:236`) | same reading | `selectSongChanges` returns a selection of the changes. `isSeen`, `isSourced` and `isSum` are not negated. The revision adds no comment. Each new test title states a behaviour and its condition, and the back-e2e test asserts on the stored song | PASS |
| B08 | Every `*.utils.ts` has a sibling test | `git diff --name-status` of the revision | The revision adds and changes no `*.utils.ts`. The earlier report walked the workspace | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 908af918801a0bb6bfca4a5f9c90d76731c024b8 --coverage --reporter=verbose` | 0. 112 files, 1684 tests. It names the revision's own files: `change-request-body.core.test.ts` (86), `change-requests.queries.test.tsx` (181), `persisted-query.core.test.ts` (45), `band-lists.core.test.ts` (26), `song-draft.core.test.ts` (26), `SongEditForm.test.tsx` (16) | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 908af918801a0bb6bfca4a5f9c90d76731c024b8 --reporter=verbose` | 0. 2 files, 59 tests: `api/src/songs/songs.controller.test.ts` (53), with "keeps a duration one member typed when another, who never saw it, removes a source track", and `test/two-members.test.ts` (6) | PASS |
| C03 | @borso-app/pragma | `pnpm exec tsc --noEmit` | 0 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Row 34: a member who saw no typed duration removes, empties or adds source tracks, and the request names no duration | `it('leaves the sum to the server when a member who saw no typed duration changes the source tracks')` at `site/src/lib/queries/change-request-body.core.test.ts:261`. Fails on `expect(removed).toEqual({ sourceTracks: shorter })`. Through the hook: the case "source tracks whose sum the form computed" at `change-requests.queries.test.tsx:422`, whose `sent.body` is `{ deezerTrackId: null, sourceTracks: [PICKED_TRACK] }` under `expect(await Promise.all(writes.map(readSent))).toEqual([sent])` | PASS |
| D02 | Row 34: the API keeps the duration one member typed when another removes a source track | `it('keeps a duration one member typed when another, who never saw it, removes a source track')` at `api/src/songs/songs.controller.test.ts:1186`. It types 330, then saves two tracks alone. Fails on `expect(kept).toBe(330)` | PASS |
| D03 | Row 34: a typed duration is sent, alone, with tracks, with an emptied list, and typed again | `it('sends the duration a member typed')` at `change-request-body.core.test.ts:278`, `expect(sendSongChange(mashup, withTracks, wasSumSeen)).toEqual(withTracks)` | PASS |
| D04 | Row 34: a member takes a typed duration back to the sum, and the request names an emptied one | `it('sends an emptied duration when a member takes a typed one back to the sum')` at `change-request-body.core.test.ts:289`, `expect(alone).toEqual({ durationSeconds: null })` | PASS |
| D05 | Row 34: the typed duration reaches the phone after the form was built, and the save removes a track | (none found). Every test gives `sendSongChange` an input that agrees with what the member saw. The case `withTracks` at `change-request-body.core.test.ts:291-298` sends the same original, changes and input as A02, and asserts the emptied duration as the wanted body. No test builds a form, then changes the held row, then saves | FAIL (blocking) |
| D06 | Commit `c1878e834`: a change the earlier build kept leaves with the sum that build sent | `it('sends a change an earlier version kept with the sum that version sent')` at `change-request-body.core.test.ts:309`, `expect(sendSongChange(mashup, kept, undefined)).toEqual(kept)`, and through the runner the case "a change an earlier version kept, with the sum its form computed" at `change-requests.queries.test.tsx:441` | PASS |
| D07 | Row 34: a song with no source track sends its duration as it is | `it('sends the duration of a song that holds no source track as it is')` at `change-request-body.core.test.ts:300`, `expect(sendSongChange(ownTrack, unknown, wasSumSeen)).toEqual(unknown)`. Probe 2, run and deleted: an own track swapped for one of unknown duration with `sourceTracks: []` in the patch sends `{ deezerTrackId: '777', durationSeconds: null }` | PASS |
| D08 | Row 14: a setlist kept before setlists had a playlist gets none | `it('gives no playlist to a setlist kept before setlists had one')` at `site/src/lib/band/band-lists.core.test.ts:133`, `toEqual({ id: 'setlist-1', spotifyPlaylist: null })` | PASS |
| D09 | Row 14: a read that is no band list is left as kept, even when it holds `rows` | `it('leaves every other read as it was kept')` at `site/src/lib/queries/persisted-query.core.test.ts:99`, `.toBe(rowsElsewhere)` at `:103-105` | PASS |
| D10 | Row 25: one sentence in a skill | No behaviour to test. Quoted in A07 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Write paths of the revision | List every write path | `git diff --stat 908af918801a0bb6bfca4a5f9c90d76731c024b8...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The revision changes no API source | PASS |
| E02 | `updateSong` (`apps/pragma/api/src/songs/song-update.repository.ts:87-104`), not changed, now sent a body with no duration | Check-then-write | `if (!(await didClaimSongWithin(transaction, id))) return null;` claims the song before `findSongByIdWithin` reads the stored duration that `resolveSavedDuration` decides on. The race of two saves is at `songs.controller.test.ts`, "keeps the source tracks alone when a save of $kind waits for a save of the other kind", run in C02 | PASS |
| E03 | Module-level state in the changed site files | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on the 4 changed source files prints nothing, exit 1 | PASS |

## Blocking findings

- A02, D05 — a typed duration that reaches the phone while a member's edit form is open and touched is replaced by the sum when that member saves a change of the source tracks. The request carries `durationSeconds: null` for a duration the member never saw (probe 1, run). `input` is read from the list at the save (`songs.queries.ts:123-126`) and not from what the form showed.

## Non-blocking findings

- B04 — `INVARIANTS.md:61` says a save from the site never names a computed sum, and a create does (`change-requests.queries.test.tsx:381,391`).

## Notes

- The body of `updateSong` changed under its kept name. The blueprint at `catalog-change-requests.queries.ts:17` says "an entry whose body changes takes a new name". The revision keeps the property that sentence protects another way: a change kept with no input sends the earlier body (A04, D06). No `reviewer` bullet covers a blueprint's sentence, so it sits here. The branch's friction log holds the same observation at 18:36.
- Does a member who types the sum itself mean a typed duration? With a mashup lasting its sum of 600 on the phone and a typed 330 on the server, a save that removes a track and types 492, the new sum, sends no duration, and the server keeps 330. The request cannot tell a typed 492 from a computed one, since both arrive as `durationSeconds: 492` in the patch.
- Is a refused change sent again meant to read the source tracks the list holds now? A change of `{ durationSeconds: 600 }` kept with `input: true` sends `null` while the row's tracks sum to 600. Shown again after another member removed a track, the row is drawn over the held one, the sum is 492, and the same change would send `600` as a typed duration under the same key. Read from `refused-changes.setup.ts:58-73` and `change-request-body.core.ts:92`, not run.
- The form half of A02 is read from the knowledge entry and `SongEditPage.tsx:90-98`. No test in the tree renders `SongEditPage` (`ls apps/pragma/site/src/routes/catalog` holds no `SongEditPage.test.tsx`), so the probe ran from the hook down.
- The friction lines of this run went through `scripts/kaizen.sh log`, and `git status --short` in this worktree prints nothing after them, so they are not in this worktree's copy of the log.
- Probes and logs: `/tmp/claude-0/s/649708092418/scratchpad/technical-lessons-from-pr-597-2026-12-26-1905/` holds `core.log`, `e2e.log`, `oxlint.log`, `tsc.log`, `probe1.log`, `probe2.log` and the two scripts that built the probe file. The probe file was deleted, and `git status --short` printed nothing before this report was written.

## Verdict: FAIL
