# Technical validation — source tracks through the band without network (merge `7ca0c8836`)

Two blocking findings need a fix. Both are in what the merge wrote by hand, and neither loses a stored song.

- Spec: the two plans stand in for it. [`mashup-and-inspired-songs/plan/plan.md`](../../pragma/mashup-and-inspired-songs/plan/plan.md) and [`the-whole-band-without-network/plan/plan.md`](../../pragma/the-whole-band-without-network/plan/plan.md), with `apps/pragma/api/src/songs/INVARIANTS.md`.
- Plan: the same two files.
- Branch: `claude/lessons-from-pr-597`, read in the worktree `worktree-agent-a1ee9360ae20ee3af`
- Base: 10fb037841d401fb5e1eea81bb793f235a7fcb4d
- Run at: 2026-12-26T17:25:09Z
- Round: 1
- Reviewed: 127b2139a29d0ec3c13322cb0c00bace697931af. `git diff 7ca0c8836 HEAD --stat -- apps/pragma` prints nothing, so the files read are the merge's.
- Touched workspaces: `@borso-app/pragma` (site only)

Scope. `git diff 10fb03784 7ca0c8836 -- apps/pragma/site/src` prints 115 files, all of PR 597's site work. The integration alone is the difference between an automatic merge and the merge commit: `git merge-tree --write-tree 7385f3d5e 10fb03784` gives tree `c12d63dc4`, and `git diff --stat c12d63dc4 7ca0c8836` prints 30 files, 27 under `apps/pragma/site/src`. Those are the files reviewed. No file under `api/` or `domain/` is among them.

0 use cases routed to `/visual-validation`. This review opened no browser.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Mashup plan, Edge "Songs a phone kept before this release open without a crash" | The kept list of songs gets an empty list, the earlier copy included | `site/src/lib/queries/persisted-query.core.ts:41-46`, `site/src/lib/band/band-lists.core.ts:65-74` | `if (readBandListName(queryKey) !== 'songs') return state.data;` then `rows: kept.data.rows.map((row) => fillFieldsAddedSince('songs', row))`. `restoreKeptReads` runs `reopenKeptReads` on both the kept copy and `takeOverEarlierCopy()` (`query-client.setup.ts:102-105`) | PASS |
| A02 | Same row | A change waiting on the disk is filled | `site/src/lib/band/waiting-changes.core.ts:40-49`, `change-storage.adapter.ts:52-55` | `text: fillStoredChange(record.text)` on every record `readDisk` lists. The stored shape matches the library's: `collectionId: registryKey`, `modified` a plain object (`@tanstack/offline-transactions` `TransactionSerializer.ts` `serializeMutation`) | PASS |
| A03 | Same row | A refused change sent again is filled | `site/src/lib/band/band-changes.setup.ts:235-240` | `const modified = fillFieldsAddedSince(mutation.collection, mutation.modified);` | PASS |
| A04 | Mashup plan, Error "Offline, the save is kept and sent later" | The list travels without Spotify's answers, and on an update only when it changed | `site/src/lib/queries/change-request-body.core.ts:78-91`, `catalog-change-requests.queries.ts:20-35` | `json: { ...song.changes, ...selectSourceTracks(song) }`. `changes` holds only what `collection.update` saw change | PASS |
| A05 | Same row | "Ajouter" needs the network | `site/src/components/organisms/SongSourceTracksField.tsx:147-152` | `<Button icon="plus" variant="secondary" needsNetwork …>` | PASS |
| A06 | Mashup plan, Q13 "The answers reach the open screens" | The export answer replaces the kept list | `site/src/lib/queries/setlist-spotify-playlist.queries.ts:41-42` | `const answers = songs.map((song) => ({ ...song, sourceTracks: [...song.sourceTracks] }));` then `mergeAnsweredFields('songs', answers)` | PASS |
| A07 | Offline plan, risk register line 171: "A request function keeps its body for a given transaction. A changed one gets a new name" | `createSong` keeps its body for a change kept before the merge | `site/src/lib/queries/change-request-body.core.ts:78-85`, `site/src/lib/band/band-lists.core.ts:73` | A `createSong` kept by the build of `10fb03784` sent `{...row, defaultLineup}`. The same change now sends that body plus `"sourceTracks":[]`, under the same key and the same request name. Probe output: `PROBE2 same body: false`. The API hashes the raw body (`idempotent-writes.middleware.ts:41-47`) and answers `422 idempotency-key-reused` (`:103-105`). See the failing case under *Blocking findings* | FAIL (blocking) |
| A08 | Offline plan, Behaviour 9 "Only the changed fields leave" | An update names `sourceTracks` only when they changed | `catalog-change-requests.queries.ts:30-34` | Test case "updateSong on a song" sends every field and the body read is `{ artist: 'John Coltrane' }` (`change-requests.queries.test.tsx:361-366`) | PASS |
| A09 | `api/src/songs/INVARIANTS.md` "never both", "12 at most, and never one twice" | The site cannot build a refused list, and the API refuses one | `site/src/components/organisms/source-tracks-field.core.ts:53-54`, `api/src/songs/songs.schema.ts:158-161`, `:227-233`, `api/src/songs/song-source-tracks.core.ts:31-36` | `if (isHeld \|\| isSourceTrackListFull(sourceTracks)) return draft;`. A save naming source tracks clears the own track on the server (`isSourced ? { ...save, ...NO_OWN_TRACK } : save`), so an update that only names the list is accepted on a song that took an own track meanwhile | PASS |
| A10 | Offline plan, Behaviour 11 "the name noted when the change was made and the typed text", and the product invariant "No unnecessary text, and never a long one" | A refused song change shows what the member typed | `site/src/lib/typed-texts.core.ts:4-27` | `sourceTracks` and `spotifyCheckedAt` are in no list of fields that are not typed, so a refused change that names source tracks prints each track's title and artist and the date of Spotify's answer. Probe output: `PROBE1 ["Thunderstruck","AC/DC","2026-12-26T10:00:00.000Z","Highway to Hell","AC/DC"]` | FAIL (blocking) |
| A11 | Conflict resolutions | `AddSongForm`, `SongSearch`, `song-cache.core`, `song-page.core`, `persisted-query.core` keep both sides | `AddSongForm.tsx:65-70`, `SongSearch.tsx:61-69` | `useSongSearch(isSearching && isOnline ? searchedTitle : '')` keeps main's offline rule over the branch's `shouldSearchOwnTrackFor`. `pickHit` and `isOnline ? debouncedQuery : ''` both stand. Typecheck exit 0 | PASS |
| A12 | Mashup plan, Q13, as the merge rewrote it | `mergeSpotifyAnswers` leaves for `mergeAnsweredFields` | `site/src/lib/queries/song-cache.core.ts` (no such export), `band-collections.setup.ts:156-162` | `return kept === undefined ? [] : [{ ...kept, ...answer }];` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 13 source files and 11 test files the merge wrote | exit 0, no output | PASS |
| B02 | No `any`, assertions limited to `as const` and `as unknown` | `grep -nw any` and a grep for `as <Type>` on the same files | `any` appears only in test titles and `expect.any(String)`. No assertion | PASS |
| B03 | Standards checklist: "`reviewer` checks that a derived type is derived" (`03-typing.md:132`) and "a limit or a rule written in a site does not restate one" (`02-purity-and-core-files.md:291`) | read in full | `const sentSourceTracks = z.array(z.object({ deezerTrackId: z.string(), …` at `site/src/lib/queries/change-request-body.core.ts:11-20` repeats field for field `sourceTrackSchema` at `site/src/routes/catalog/song-draft.core.ts:44-51`; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |
| B04 | Standards checklist: "`reviewer` checks that each test named under a rule asserts that rule" (`01-naming.md:339`) | read in full | `it('leaves to the server a list it cannot read'` at `change-request-body.core.test.ts:174` asserts `selectSourceTracks(unreadable)` is `{}`. The request still sends the raw list, because `{ ...song.changes, ...{} }` keeps `changes.sourceTracks`. Probe output: `PROBE3 {"sourceTracks":"none"}`. The title is true of the request and the assertion is not about the request; Introduced: this branch; Fix size: one file | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm run typecheck` in `apps/pragma` | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm exec vitest run --project core --reporter=verbose` on `band-lists.core.test.ts`, `waiting-changes.core.test.ts`, `band-changes.test.ts`, `change-request-body.core.test.ts`, `change-requests.queries.test.tsx`, `setlist-spotify-playlist.queries.test.tsx`, `persisted-query.core.test.ts`, `song-cache.core.test.ts`, `query-client.setup.test.tsx`, `SongSearch.test.tsx`, `SongSourceTracksField.test.tsx`, `AddSongPage.test.tsx`, `needs-network.test.tsx`, `band-without-network.test.tsx`, `SongDetailPage.test.tsx` | 0, 15 files, 450 tests | PASS |
| C03 | @borso-app/pragma | e2e | not run: no api/ or domain/ file changed by the merge commit | PASS |
| C04 | @borso-app/pragma | every `*.utils.ts` touched has its test | the merge commit wrote no `*.utils.ts` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | A kept list of songs without the field opens with an empty list | `it('gives no source track to a song kept before songs had them, and keeps the others')` at `persisted-query.core.test.ts:90`, and `it('fills the songs of the list the phone reopens')` at `:112`, `expect(reopened?.state.data).toEqual({ etag: null, rows: [FILLED_SONG] })` | PASS |
| D02 | The copy of the earlier version opens the catalogue with no network | `it('shows the songs an earlier version kept before a song had source tracks')` at `routes/band-without-network.test.tsx:477`, `expect(readBand().collections.songs.toArray.map(({ sourceTracks }) => sourceTracks)).toEqual([[], [], []])` | PASS |
| D03 | A change waiting on the disk without the field is drawn after a restart | `it('draws with no source track a song changed before songs had them, after a restart')` at `band-changes.test.ts:146`, `toMatchObject({ title: 'One', sourceTracks: [] })`. The fake server's songs hold no `sourceTracks` (`fake-band-server.test-utils.ts`, `FakeSong`) and `reopen` puts the list back raw, so only the fill of `change-storage.adapter.ts:52-55` makes it pass. Unit: `waiting-changes.core.test.ts:58` | PASS |
| D04 | A refused change without the field is drawn when sent again | `it('draws with no source track a song refused before songs had them, when it is sent again')` at `band-changes.test.ts:157`, `toMatchObject({ title: 'Zombie', sourceTracks: [] })` | PASS |
| D05 | A create sends its source tracks without Spotify's answers | `it('creates a song with its source tracks, without the answers of Spotify')` at `change-request-body.core.test.ts:155`, `expect(body.sourceTracks).toStrictEqual([sent])`. Through the hook: case "a new song made of source tracks" at `change-requests.queries.test.tsx:370` | PASS |
| D06 | An update sends the list only when it changed | `it('sends the changed source tracks of a song, and nothing of them when they did not change')` at `change-request-body.core.test.ts:167`, `expect(selectSourceTracks(renamed)).toStrictEqual({})`. Through the hook: `change-requests.queries.test.tsx:397` | PASS |
| D07 | "Ajouter" is greyed with no network | case `'the search of a source track on Deezer'` at `needs-network.test.tsx:152` | PASS |
| D08 | An export answer replaces the kept list | `it('replaces the source tracks of a song with the ones Spotify answered about')` at `setlist-spotify-playlist.queries.test.tsx:138`, `expect(readRows('songs')).toStrictEqual([{ ...mashup, sourceTracks: [answered] }, OTHER_SONG])` | PASS |
| D09 | A song with source tracks saved with no network, then edited before the first send, leaves as a create then an update | (none found). The parts are held apart: the two bodies by D05 and D06 with the network on, the order of two waiting changes by `band-changes.test.ts` "shows the changes made with no network after a restart, and sends each once in order when it returns", and a row made then changed with no network by `kept-writes.test.tsx:240`, on a task. No test keeps a song that holds source tracks while the network is cut and reads what leaves at the return | FAIL (non-blocking) |
| D10 | A change kept before a release leaves with the body it was first sent with | (none found). `it('creates with none a song an earlier version drew before songs had them')` at `change-request-body.core.test.ts:161` asserts the opposite, `expect(body.sourceTracks).toStrictEqual([])` on a row that had no such field | FAIL (blocking), same finding as A07 |
| D11 | A refused change shows only what the member typed | (none found). `typed-texts.core.test.ts` names no source track | FAIL (blocking), same finding as A10 |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Database writes in the merge commit | Any write path | None. `git diff --stat c12d63dc4 7ca0c8836` lists no file under `apps/pragma/api` or `apps/pragma/domain` | PASS |
| E02 | `PUT /api/songs/:id` with `sourceTracks`, which the waiting update reaches (`api/src/songs/song-update.repository.ts:87-105`) | Can a waiting update overwrite Spotify answers recorded meanwhile | No. `if (!(await didClaimSongWithin(transaction, id))) return null;` then `sourceTracks: sourceTracks && keepSpotifyAnswers(stored.sourceTracks, sourceTracks)`. The answer of a kept track is read from the stored row inside the claim, by `deezerTrackId` and equal ISRCs (`domain/source-track.core.ts:104-118`). What the site sends or strips changes nothing, because the API's schema drops both Spotify fields anyway (`songs.schema.ts:129-136`). Concurrent test: `it('keeps a Spotify answer written while the save waits for the song')` at `api/src/songs/songs.controller.test.ts:1132`, not run here | PASS |
| E03 | `known` map of `openChangeStorage` (`change-storage.adapter.ts:36`), per tab, older than the merge | Per-process state | The fill runs on each `readDisk`, which every `keys()` calls, so a record another tab wrote is filled when this tab lists it. No rule is stated for the application | PASS |
| E04 | Module-level state the merge adds | Per-process state | `FIELDS_ADDED_SINCE_KEPT` (`band-lists.core.ts:65`) is a constant table whose entries build a new list per call. Test `it('gives each song a list of its own')` at `band-lists.core.test.ts:132` | PASS |

## Blocking findings

- A07, D10 — `site/src/lib/queries/change-request-body.core.ts:78-85`. Failing case: a phone on the build of `10fb03784` creates a song, the `POST /api/songs` reaches the API and its answer is lost. The phone loads the build of `7ca0c8836` before the retry. The retry carries the same idempotency key and a body that gained `"sourceTracks":[]`, the API answers `422 idempotency-key-reused`, and `judgeAnswer` (`change-verdict.core.ts:56-57`) takes 422 for a refusal. The member reads "The server refused a change." about a song the server holds, and "send again" is offered only after a 500 (`told-refusals.core.ts:71`). If the first send died before writing, the song is not created. Exposure today is small (measured on commit dates: 57 minutes between the two merges; when each build reached a phone is not verified). The lasting defect is the mechanism: `describeSongBody` spreads the filled row, so each field later added to `FIELDS_ADDED_SINCE_KEPT` changes the body of every waiting `createSong` again. The plan's own rule is a new request name for a changed body.
- A10, D11 — `site/src/lib/typed-texts.core.ts:4-27`. Failing case: a member reorders the source tracks of a mashup with no network, and another member deletes the song. At the return the `PUT` answers 404 and the notice (`RefusedChangeNotice.tsx:33-52`) lists, as the typed text, the title and the artist of each source track and each `spotifyCheckedAt` as `2026-12-26T10:00:00.000Z`. Twelve tracks give up to 36 lines. The same happens for a change older than 14 days, or set aside after eight 500 answers. `title` and `artist` of a source track are picked from Deezer, never typed.

## Non-blocking findings

- B03 — the shape of a sent source track is written twice in the site, in `change-request-body.core.ts:11-20` and `song-draft.core.ts:44-51`.
- B04 — `change-request-body.core.test.ts:174` asserts the helper returns `{}`, while the request still carries the unreadable list.
- D09 — no test keeps a song with source tracks with the network cut, edits it, and reads the two requests that leave.

## Answers to the three questions

1. **Created offline, then edited offline before the first send.** Inferred from the code and the tests of each part, not run as one test (D09). The create is one transaction whose body is the row as drawn at the save, source tracks without Spotify fields, `deezerTrackId: null`. The edit is a second transaction whose body is the changed fields. The library runs one transaction at a time, oldest first (`KeyScheduler.ts`, `pendingTransactions.sort` by `createdAt`, one `activeTransactionId`). Both bodies pass `songCreateInputSchema` and `songUpdateInputSchema`. "The same track twice after a concurrent edit" cannot happen: the API takes the list whole and never merges two lists (`song-update.repository.ts:102`), and the form refuses a held track. The refusals that can happen are a 404 when the song was deleted meanwhile, a 404 on the edit when the create itself was refused, and the 422 of A07. In each the optimistic row is taken back, the songs list is read again, and the member reads one notice per refused change, with the texts of A10. A change made before the app was closed also raises the "refused after a restart" alert.
2. **Spotify answers under a waiting update.** No overwrite, verified by reading (E02). The server merges under the song's claim and keeps the stored answer of every track the update keeps with the same ISRCs. A track whose ISRCs differ from the stored ones loses its answer, by design.
3. **A song without `sourceTracks` reaching a component.** No path found. List read: the API always answers the field (`rowToSong`), and a 304 returns the kept list, already filled. Kept list and earlier copy: A01. There is no single read: `useSong` reads the collection. Waiting change: A02, for every mutation type, and a restored optimistic row is the filled `modified`. Refused change sent again: A03. Confirmed row: `selectAnsweredFields` keeps the answered fields that `modified` owns, and `modified` is filled on each of the three ways in, so the server's list lands. A change handed over from the outbox of the earlier version draws no row and confirms none (`change-runner.setup.ts:218-219`).

## Notes

- Is last-save-wins on the whole list accepted? A waiting update names the list as the member saw it. Case: Ada reorders [A, B] with no network, Bob adds C, Ada's phone returns, and the song holds [B, A]. C is gone and nobody is told. The offline spec puts "merging two edits of one text" out of scope and says nothing of a list.
- Is a typed duration meant to survive another member's waiting edit? Case: the song holds [A, B, C] with the sum, 600. Bob types 330. Ada, whose phone still shows 600, removes C with no network. Her update names `durationSeconds: 400`, because the sum moved on her phone, and the server stores 400. `resolveSavedDuration` keeps a typed duration only when the save names none. This comes from PR 597's form, which sends the sum, and the merge only lengthens the time an edit can wait.
- Blueprint shapes were not printed with `scripts/blueprint.sh show` for the five `@FollowsBlueprint` markers the merge added. Lint and the commit hook passed them.
- No test was mutated to see it fail, because the brief forbids any file change. D03 rests on reading the harness.
- The API tests named in E02 and in `INVARIANTS.md` were read, not run.
- Probes and logs: `/tmp/claude-0/s/649708092418/scratchpad/post-merge-review/probe.ts`, `vitest.log`, `typecheck.log`, `oxlint.log` in the same folder.

## Verdict: FAIL
