# Technical validation — A mashup or an inspired song shows the tracks it is made from

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: worktree-wf_639c551b-894-7
- Base: 9e288ee22ddaa0252a1b4c6b5595a5df020af03e
- Run at: 2026-12-26T14:28:51Z
- Round: 1
- Reviewed: 6858ead2458cca7fe17fb7b5361cc5aeb1c355cf
- Touched workspaces: @borso-app/pragma, the root `lint-rules/`

No blocking finding. One non-blocking finding is listed below.

The previous report, [`technical-validation-2026-12-26-1341.md`](./technical-validation-2026-12-26-1341.md), is a round 1 that passed. This report is therefore round 1 on the revision made since, the diff `9e288ee22...6858ead24` (4 commits, no merge). The rows of the earlier report that this revision does not touch stand there and are left out here. Only the claims the revision changes or adds have a row.

0 use cases routed to /visual-validation in this revision. The routed case of the earlier report ("the source list is the form section's one scrolling element at 375 px") still stands there. The revision changes nothing a browser alone can show, except that the add-song draft now lives in the form library, which the visual validator's walk of happy-path steps 1 and 2 exercises.

All paths below are relative to `apps/pragma/` unless they start with `docs/` or `lint-rules/`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | Database changes | `ALTER TABLE "song" ADD COLUMN IF NOT EXISTS "source_tracks" text;`, nullable, a null reads as an empty list | api/src/database/migrations/0042_song_source_tracks.sql:7, docs/features/pragma/mashup-and-inspired-songs/spec/spec.md:117 | The spec's statement and the migration's are now the same text. The earlier report's A17 was that the two differed | PASS |
| A02 | Q8 | One or the other: a save naming only the album, the album id, the ISRCs or the Spotify track of an own track is refused on a song that holds source tracks | api/src/songs/song-source-tracks.core.ts:38-57, api/src/songs/song-update.repository.ts:61, :69 | `if (save.sourceTracks !== undefined) return false;` `return OWN_TRACK_FIELDS.some((field) => (save[field] ?? '').length > 0);` then `.where(and(eq(songTable.id, id), isSourcedSongRefused ? holdsNoSourceTrack() : undefined))` | PASS |
| A03 | Q8 | A save that empties those fields, or names none, is still taken on a song that holds source tracks | api/src/songs/song-source-tracks.core.ts:56 | `(save[field] ?? '').length > 0` is false for `null` and `[]`. A probe run in this worktree and then removed sent `PUT { album: null, isrcs: [], spotifyTrackId: null, title: 'Renamed' }` to a song with one source track: 200, list kept | PASS |
| A04 | Q2, edge "Emptying the field brings the sum back" | A save emptying the duration of a song that holds source tracks stores their sum, on every path | api/src/songs/song-update.repository.ts:89-104, api/src/songs/song-source-tracks.core.ts:60-65 | `return save.sourceTracks !== undefined \|\| save.durationSeconds === null;` and `{ ...otherUpdates, sourceTracks: sourceTracks ?? stored.sourceTracks }` passed to `resolveSavedDuration` | PASS |
| A05 | Plan Q8c | "The same WHERE holds for a save naming only the album, the ISRCs or the Spotify track of an own track" | api/src/songs/song-update.repository.ts:51-53, :69 | `return or(isNull(songTable.sourceTracks), eq(songTable.sourceTracks, '[]'));` | PASS |
| A06 | Plan, Pattern coherence | "`AddSongForm` moves to `useForm`" | site/src/components/organisms/AddSongForm.tsx:54-60, :172 | `const form = useForm({ defaultValues: startAddSongDraft(initialTitle), onSubmit: async ({ value }) => { await addSong(value); }, });` and `onClick={() => void form.handleSubmit()}` | PASS |
| A07 | Plan gate 7d | 11 files still import `AlbumCover`, the ones the plan lists | `grep -rln "AlbumCover" site/src --include=*.tsx`, tests left out | Prints 11 files, exactly the plan's list: `AlbumCover`, `SongCover`, `InspirationCard`, `SongSearchHits`, `AddSongForm`, `InspirationForm`, `InspirationPickerSheet`, `RegistrationFollowUpSheet`, `SongSearch`, `SongSourceTracks`, `SongSourceTracksField` | PASS |
| A08 | Product invariant (no scroll but one list), `docs/standards/08-styling.md` | The scroll rule reads a `*_CLASS_BY_*` record, and the two scroll areas of the song search name their list | lint-rules/class-strings.js:5, site/src/components/organisms/SongSearch.tsx:31, :34 | `const CLASS_CONSTANT_PATTERN = /(?:(?:CLASS\|CLASSES\|CLASS_NAME)(?:_BY_[A-Z_]+)?\|ClassName)$/u;` and `// eslint-disable-next-line borso/no-vertical-scroll-container -- the search hits, the one list of a sheet whose body does not scroll` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 8 changed `.ts`, `.tsx` and `.js` files | exit 0, no output | PASS |
| B02 | Lint clean in every app, since the commit says "the rule now reads those records in every app" | `pnpm exec oxlint --type-aware` on the 112 files under `apps/` and `packages/` that `grep -rlE '_(CLASS\|CLASSES\|CLASS_NAME)_BY_'` lists | exit 0, no output. The widened pattern breaks no other app's lint | PASS |
| B03 | Type assertions limited to `as const` and `as unknown`, no `any` | `grep -nw any` and `grep -nE '\bas [A-Za-z<{(\[]'` on the changed files | 0 lines for `any`. The only assertions are `as const` (song-source-tracks.core.ts:44, SongSearch.tsx:28, :36). The other hits are prose in test titles. `pnpm --filter @borso-app/pragma run typecheck` exits 0 | PASS |
| B04 | Standards checklist: "`reviewer` checks that a submit button disabled until the form is complete has a line beside it saying what is missing, as `FormGapsNote` does" (06) | read in full | `disabled={!canAddSong(draft) \|\| createSong.isPending}` at site/src/components/organisms/AddSongForm.tsx:171, with no line beside it. `canAddSong` is `draft.title.trim().length > 0` (site/src/routes/catalog/add-song.core.ts:73). Commit `5b6f0419a` states the choice: the title is the page's one required field, and a new sentence is the operator's call; Introduced: pre-existing; Fix size: one file | FAIL (non-blocking) |
| B05 | Standards checklist: "`reviewer` checks that a form goes through `useForm` rather than a chain of `useState`" (06) | read in full | The draft is `useForm` (AddSongForm.tsx:54). The two `useState` left (:48-49) hold the debounced search text and the refusal notice, neither a form field. This closes the earlier report's B04 | PASS |
| B06 | Standards checklist: "the reason on a disable comment is a claim about that line which a reader can check" (12) | read the two added disables | `list` is used once, inside a `Sheet` under `<div data-fits-sheet className="flex min-h-0 flex-1 flex-col">` (SongSourceTracksField.tsx:169-170), and `SHEET_BODY_CLASS` lays a body holding `[data-fits-sheet]` out as a flex column (molecules/sheet.variants.ts:24-26), so the body fits and the hits are its one list. `dropdown` is used once (SongIdentityFields.tsx:39) and is `absolute inset-x-0 top-full z-10`, so it lies over the page. This closes the earlier report's B03 | PASS |
| B07 | Standards checklist: "a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" and "each test named under a rule asserts that rule" (01) | read `api/src/songs/INVARIANTS.md` in full, and the three tests it newly names | "So is a save naming only the album, the ISRCs or the Spotify track": `expect(refused.status).toBe(400); expect(await readSong(mashup.id)).toEqual(mashup);` (api/src/songs/songs.controller.test.ts:1066-1067). "Two saves at once": `expect(await readSong(song.id)).toMatchObject({ deezerTrackId: null, sourceTracks: [THUNDERSTRUCK] });` (:1105-1108). "brings their sum back": `durationSeconds: THUNDERSTRUCK.durationSeconds,` (:1181). The three titles match the text under each rule | PASS |
| B08 | Standards checklist: "a repository returns rows, arrays and counts rather than a shape it derived" and "a multi-table write is wrapped in one transaction owned by the service" (04) | read `song-update.repository.ts` in full, `scripts/blueprint.sh show repository-conditional-claim` | `updateSong` returns `Promise<SongRow \| null>` (:87) and writes one table. The blueprint's description lets "the caller put the claim and the work it authorises in one transaction". The two decisions are pure functions in `song-source-tracks.core.ts`, marked `// @FollowsBlueprint core-decision` | PASS |
| B09 | Standards checklist: "a size in the page's flow is built on `svh`, never `dvh`" (08) | read in full | `max-h-[40dvh]` at SongSearch.tsx:35 is unchanged and sits on the `absolute … z-10` dropdown, an overlay | PASS |
| B10 | Standards checklist: derived types, Zod on untrusted input, `.core.ts` against `.utils.ts`, negated booleans, comments, test names (01, 02, 03, 10) | read every changed source file in full | `OwnTrackSave` is built from `typeof OWN_TRACK_FIELDS` (song-source-tracks.core.ts:46-51). `isOwnTrackOnlySave` and `isSaveMergedWithStoredTracks` are not negated. No added comment restates code. Each new test title states the behaviour and the condition. No finding | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:core --changed 9e288ee22ddaa0252a1b4c6b5595a5df020af03e --coverage --reporter=verbose` | 0. `Test Files 18 passed (18)`, `Tests 445 passed (445)`, coverage 100% on the four measures. The run names `api/src/songs/song-source-tracks.core.test.ts`, `site/src/routes/catalog/AddSongPage.test.tsx`, `site/src/components/organisms/SongSearch.test.tsx`, `site/src/components/organisms/SongSourceTracksField.test.tsx` and `site/src/components/organisms/SongEditForm.test.tsx` | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed 9e288ee22ddaa0252a1b4c6b5595a5df020af03e --reporter=verbose` | 0. `Test Files 64 passed (64)`, `Tests 787 passed (787)`. The run names `api/src/songs/songs.controller.test.ts` and each of the 8 new cases, among them `keeps the source tracks alone when a save of 'an own track' waits for a save of the other kind` | PASS |
| C03 | root `lint-rules/` | `pnpm exec vitest run lint-rules/no-vertical-scroll-container.test.js lint-rules/no-arbitrary-tailwind-value.test.js lint-rules/no-raw-interactive-element.test.js --reporter=verbose`, the three tests of the rules that import `class-strings.js`, which no workspace imports | 0. `Test Files 3 passed (3)`, `Tests 76 passed (76)`, among them `invalid > const BODY_CLASS_BY_LAYOUT = { list: "min-h-0 overflow-y-auto", none: "shrink-0" };` | PASS |
| C04 | @borso-app/pragma | Every `*.utils.ts` has a sibling `*.utils.test.ts` or `.test.tsx` | 0 missing | PASS |
| C05 | @borso-app/pragma | Lockfile and catalog | `git diff 9e288ee22...HEAD --stat -- pnpm-lock.yaml pnpm-workspace.yaml` prints nothing, so no full core run is owed | PASS |

## D. Test coverage of spec

Rows are the claims of category A that carry behaviour. The use cases of the spec that the revision does not touch keep their rows in the earlier report.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Q8: a save naming only the album, the album id or the Spotify track of an own track is refused on a song that holds source tracks, and the song is unchanged | `it.each(…)('refuses %o alone on a song that holds source tracks, and takes it on one that holds none')` at api/src/songs/songs.controller.test.ts:1058, cases `{ album: 'Discovery' }`, `{ deezerAlbumId: '302127' }`, `{ spotifyTrackId: … }`. `expect(refused.status).toBe(400); expect(await readSong(mashup.id)).toEqual(mashup);` (:1066-1067) | PASS |
| D02 | Q8: the same for a save naming only the ISRCs | `it.each(…)('is a save that names %o and says nothing of source tracks')` at api/src/songs/song-source-tracks.core.test.ts:53, case `{ isrcs: ['USQX91300108'] }`, `expect(isOwnTrackOnlySave(ownTrack)).toBe(true);` (:54). The controller case sends the ISRCs with a Spotify track (`{ isrcs: [ISRC], spotifyTrackId: NAMED_SPOTIFY_TRACK_ID }`), never alone. A probe run here and then removed sent `PUT { isrcs: [ISRC] }` alone to a song with one source track: 400, song unchanged | PASS |
| D03 | Q8: the same save is taken on a song that holds no source track | Same controller test, `expect((await put(plain.id, ownTrack)).status).toBe(200); expect(await readSong(plain.id)).toMatchObject(ownTrack);` (:1068-1069) | PASS |
| D04 | Q8: a save that empties the own-track fields is not an own-track save | `it('is not a save that empties the own track or names none of it')` at song-source-tracks.core.test.ts:58, `expect(isOwnTrackOnlySave({ deezerTrackId: null, album: null, isrcs: [] })).toBe(false);` (:59) | PASS |
| D05 | Q8: an own track named together with an emptied duration is still refused, through the transaction path | Controller test :1058, case `{ deezerTrackId: HELD_DEEZER_TRACK_ID, durationSeconds: null }` (:1056), same assertions :1066-1067 | PASS |
| D06 | Q2: a save emptying the duration alone brings the sum back on a song that holds source tracks | `it('brings the sum back when a save empties the duration and names nothing else')` at songs.controller.test.ts:1171, `expect(await readSong(mashup.id)).toEqual({ ...mashup, durationSeconds: THUNDERSTRUCK.durationSeconds });` (:1179-1182), the song being created with `durationSeconds: 330` | PASS |
| D07 | Q2: the same save leaves a song with no source track without a duration | Same test, `expect((await readSong(plain.id)).durationSeconds).toBeNull();` (:1183) | PASS |
| D08 | Q2: a typed duration alone does not take the merge path | `it('is a save that names source tracks or empties the duration')` at song-source-tracks.core.test.ts:65, `expect(isSaveMergedWithStoredTracks({ durationSeconds: 330 })).toBe(false);` (:68) | PASS |
| D09 | Happy 1 and 2 through the add form, now on `useForm`: the picked tracks, the order and the duration reach the save | `it('creates a mashup from the tracks picked, with no Deezer track of its own')` at site/src/routes/catalog/AddSongPage.test.tsx:115, `expect(saved).toEqual({ id: expect.any(String), title: 'Get Lucky', …` (:128), run in C01 against the new form | PASS |
| D10 | The scroll rule reports a scroll area written in a `*_CLASS_BY_*` record | `invalid` case `const BODY_CLASS_BY_LAYOUT = { list: "min-h-0 overflow-y-auto", none: "shrink-0" };` at lint-rules/no-vertical-scroll-container.test.js:80, `errors: [{ messageId: 'verticalScroll', data: { token: 'overflow-y-auto' } }],` (:81) | PASS |

## E. Scale

Write paths found with `git diff 9e288ee22...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'`. The diff touches one, `song-update.repository.ts`.

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `updateSong` → `writeSongWithin` for a save naming any own-track field and no source tracks (api/src/songs/song-update.repository.ts:55-72) | Check-then-write: "source tracks or an own track, never both" against a concurrent save of source tracks | Held by one conditional `UPDATE` whose `RETURNING` decides: `.where(and(eq(songTable.id, id), isSourcedSongRefused ? holdsNoSourceTrack() : undefined))` (:69). The read in `explainUnwrittenSong` (songs.service.ts:190-193) runs after the refusal and only picks 400 or 404 | PASS |
| E02 | Same rule, concurrent proof | Does a committed back-e2e test make the two kinds of save overlap? | `it.each(…)('keeps the source tracks alone when a save of $kind waits for a save of the other kind')` at songs.controller.test.ts:1087. `runWhileWaitingOnHold` (packages/shared/persistence/database/lock-waiters.adapter.ts:113-123) holds the row, starts the `PUT`, waits until Postgres shows it waiting on the lock (`await waitForLockWaiters(database, 1);`), writes the other kind, then commits. Both orders are covered: `expect(answer.status).toBe(status);` with 400 for the own track and 200 for the source tracks, then `toMatchObject({ deezerTrackId: null, sourceTracks: [THUNDERSTRUCK] })` (:1104-1108). The competing write is a statement of the holding transaction, not a second request, which makes the overlap certain where `Promise.all` only makes it likely. This closes the earlier report's E02 | PASS |
| E03 | `updateSong`, new arm: a save with `durationSeconds: null` and no source tracks (song-update.repository.ts:89-104) claims the song, reads the stored list, writes the sum | Read-merge-write against a concurrent save that changes the list | The transaction claims the row before it reads: `if (!(await didClaimSongWithin(transaction, id))) return null;` (:93), a row lock on Postgres and a write conflict on DSQL. The arm writes no list (`sourceTracks: sourceTracks && keepSpotifyAnswers(…)` is `undefined`, :102), so it cannot lose a Spotify answer. The claim is shown under overlap by `it('keeps a Spotify answer written while the save waits for the song')` at songs.controller.test.ts:1132, which enters the same transaction through the other arm. A probe run here and then removed made `PUT { durationSeconds: null }` wait while the list grew from one track to two: 200, and the stored duration was 492, the sum of the two | PASS |
| E04 | Per-process state | Does the revision add or rely on a module-level cache, counter or limit? | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on `song-update.repository.ts` and `song-source-tracks.core.ts` prints nothing (exit 1). `OWN_TRACK_FIELDS` and `NO_OWN_TRACK` are constants | PASS |

## Blocking findings

- None.

## Non-blocking findings

- B04 — the add-song button is disabled until a title is typed and no line beside it says what is missing. Pre-existing. Commit `5b6f0419a` leaves it out and names the reason: a new sentence on that screen is the operator's call.

## Notes

- Commit `6858ead24` dismisses three notes of the earlier report. Two of its reasons were checked and hold. "The merge under the song's lock belongs to the repository": row B08. "An export with more lookups than one pass asks continues at the next export, as the plan's risk register accepts": the register says "Answers are stored as they come, so the next export continues" (plan.md:113), and `it('refuses while a source track of the setlist gets no answer')` stands at api/src/setlists/setlist-spotify-playlist.controller.test.ts:358. The third, "the listen sheet is settled by the plan and shown in the pull request", has a half no command can check today: the plan does describe the sheet (row Q9), and the pull request does not exist yet. Will its body show the sheet?
- `writeDraft` (AddSongForm.tsx:65-73) copies the seven fields of `AddSongDraft` one `setFieldValue` at a time. A field later added to `AddSongDraft` and forgotten there would typecheck and be dropped on every whole-draft write. Would one `form.reset` or a loop over the draft's keys hold that by construction?
- The controller test of row D02 never sends the ISRCs alone, although `INVARIANTS.md` names that test for "only the album, the ISRCs or the Spotify track". The unit test and the probe cover it. Should the controller list gain `{ isrcs: [ISRC] }`?
- `docs/standards/08-styling.md` now says the colour rule (`borso/no-arbitrary-tailwind-value`) also reads a `*_CLASS_BY_*` record. Both rules share `CLASS_CONSTANT_PATTERN`, so it holds by construction, but only the scroll rule's test has a `_CLASS_BY_` case.
- A save naming an own-track field alone on a song that holds source tracks still asks Spotify about its ISRCs before the write refuses it (`withResolvedSpotifyTrack`, songs.service.ts:80-89, then `updateSong`). Only the assistant tool can send it. Is one wasted lookup per refused save acceptable?

## Verdict: PASS
