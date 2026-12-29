# Plan for source tracks on a song (mashups and inspired songs)

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible. The plan named the risk and the mitigation was missed, or the plan did not name it, or the defect comes from elsewhere.

Goal: a song holds an ordered list of source tracks picked from the Deezer search, shows a cover composed from theirs, counts an estimated duration in a setlist and exports its source tracks to Spotify. The smallest change that meets it is one JSON list column on `song`, one pure domain module, one cover atom and one form field shared by the add and edit screens.

Decisions come from the spec's *Questions, Options and Decisions* table, numbered Q1 to Q15 in its row order. ADRs: [ADR-2026-09-15T2023](../../../../adr/2026-09-15T2023-spotify-track-ids-resolved-by-isrc-at-link-time.md) (its revision of 2026-12-26 is the lookup pass this plan extends) and [ADR-2026-10-24T0932](../../../../adr/2026-10-24T0932-one-catalogue-song-per-deezer-track-by-unique-index.md) (untouched, see Q5).

## Where the live workspace contradicts the spec

Three points, each settled here because the spec's intent is unambiguous. None changes what the operator approved. The spec's *Database changes* block has since been corrected to the first row's statement.

| Spec text | Live workspace (read 2026-12-26) | What the plan does |
|---|---|---|
| `ALTER TABLE song ADD COLUMN source_tracks text NOT NULL DEFAULT '[]'` | DSQL refuses a constraint on `ADD COLUMN`. Measured: `pnpm exec tsx scripts/check-migration-sql-dsql-lint.ts` on a stub of that line exits 1 with `add_column_constraint`. | The column is `text`, nullable. A null reads as an empty list, as `isrcs` and `tags` do. Every write stores a list, so the spec's metric `source_tracks <> '[]'` still counts the right songs. |
| "A tap on a row opens the existing listen dialog" | No listen dialog exists. `grep -rn ListenDialog apps/pragma/site/src` prints nothing. The song page header draws `ListenRow`, a row of Deezer and Spotify buttons built by `selectSongListenLinks`. | A tap opens the existing `Sheet` titled "Écouter" holding the existing `ListenRow`, built for that track. This is the approved choice "a tap on a source track opens its listening" with the parts that exist. Flagged as an assumption for the reviewer. |
| The form sends every 400 case itself | `PUT /api/songs/:id` and `save_song` are partial saves, so a save can name one side only. | The write holds "source tracks or an own track, never both" for partial saves too (rows Q8b and Q8c). |

## Data shape

```ts
// domain/source-track.core.ts
export const SOURCE_TRACKS_MAX = 12;
export interface SourceTrack {
  readonly deezerTrackId: string;
  readonly deezerAlbumId: string | null;
  readonly title: string;
  readonly artist: string;
  readonly durationSeconds: number | null;
  readonly isrcs: readonly string[];
  readonly spotifyTrackId: string | null;   // written by the lookup pass only
  readonly spotifyCheckedAt: string | null; // ISO instant of Spotify's answer
}
export type SourceTrackInput = Omit<SourceTrack, 'spotifyTrackId' | 'spotifyCheckedAt'>;
export type CoverShape = 'one' | 'halves' | 'tall-and-quarters' | 'grid';
export interface CoverTiles {
  readonly shape: CoverShape;
  readonly tiles: readonly { readonly deezerAlbumId: string | null; readonly title: string }[];
  readonly hiddenCount: number; // 0, or the tracks behind "+N"
}

sumSourceDurations(tracks): number | null            // null when no track has a duration
resolveEstimatedDuration(typed: number | null, tracks): number | null   // the typed value, else the sum
isDurationTyped(durationSeconds: number | null, tracks): boolean        // stored value differs from the sum
projectCoverTiles(tracks): CoverTiles                   // 1, 2, 3, 4 tiles, or 3 and hiddenCount = n - 3
hasBothTrackKinds({ deezerTrackId, sourceTracks }): boolean
hasRepeatedTrack(tracks): boolean
keepSpotifyAnswers(stored: SourceTrack[], written: SourceTrackInput[]): SourceTrack[]
  // a written track keeps the stored answer of the same deezerTrackId with equal isrcs, else both fields null

// domain/spotify-playlist.core.ts
listSpotifyTrackIds(song): string[]                  // source tracks' ids in order, else its own through selectSpotifyTrackId
interface OffSpotifyTrack { key: string; songId: string; songTitle: string; trackTitle: string | null } // null: the song itself
listTracksOffSpotify(entries, songs): OffSpotifyTrack[]   // replaces listSongsOffSpotify

// api/src/songs/spotify-lookup-pass.core.ts
interface LookupTarget { songId: string; askedDeezerTrackId: string | null; isrcs: readonly string[]; isSourceTrack: boolean }
listLookupTargets(songs, firstSongIds): LookupTarget[]    // replaces listSongsToAsk
interface AnsweredSong { id; spotifyTrackId; spotifyCheckedAt; sourceTracks: SourceTrack[] }  // gains sourceTracks

// Song on every read: sourceTracks: SourceTrack[]
// POST /api/songs, PUT /api/songs/:id, save_song: sourceTracks?: SourceTrackInput[]
```

`song.source_tracks` is `text`, nullable, holding the JSON of `SourceTrack[]`. Migration `apps/pragma/api/src/database/migrations/0042_song_source_tracks.sql` is one statement, `ALTER TABLE "song" ADD COLUMN IF NOT EXISTS "source_tracks" text;`.

## How each spec decision becomes code

Paths are relative to `apps/pragma/`. A new file is marked NEW with the blueprint it follows. Its test follows `test-pure-unit` for a `.core.ts` or `.utils.ts`, `test-component-render` for a component, `test-back-e2e` for a controller test.

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Q1 | One mechanism, no kind chosen | No `kind` column or field anywhere. `domain/source-track.core.ts` NEW (`core-decision`, with `projectCoverTiles` marked `core-projection`) holds the type, the cap and every rule of the *Data shape* block. | Gate 7, greps a and b. |
| Q2, Q12 | The duration is the sum until a member types, stored in `duration_seconds` | `resolveEstimatedDuration` and `isDurationTyped` in `domain/source-track.core.ts`. No second column. The edit form starts as typed when `isDurationTyped(song.durationSeconds, song.sourceTracks)`. | `domain/source-track.core.test.ts`: sum of three, a track with no duration adds nothing, no duration at all gives null, a typed value survives add, remove and reorder, an emptied field gives the sum back. |
| Q3 | The form asks the estimated duration beside "Ajouter" | `site/src/components/organisms/SongSourceTracksField.tsx` NEW (`organism-presentational`, controlled, holds only whether its search sheet is open). Draft transitions in `site/src/components/organisms/source-tracks-field.core.ts` NEW (`core-view-projection`): `addTrack`, `removeTrack`, `orderTracks`, `typeDuration`, each returning `{ sourceTracks, durationSeconds, isDurationTyped }`. Each form clears its own-track fields in `applySourceTracksToDraft` and `applySourceTracks`. The field shows once a source track is there. Its text is `site/src/components/molecules/EstimatedDurationField.tsx` NEW (`molecule-presentational`): the numeric keypad of an iPhone has no colon, so `maskDurationText` writes `530` as `5:30`, and `parseDurationText` in `song-duration.utils.ts` reads `5:30` as 330 and `5` as five minutes. | `source-tracks-field.core.test.ts` and `song-duration.utils.test.ts` at the 100% gate. Visual validation step 2 types 5:30. |
| Q4 | The export sends every source track in order, in the song's place | `listSpotifyTrackIds` in `domain/spotify-playlist.core.ts`. `projectPlaylistContent` in `api/src/setlists/setlist-spotify-playlist.core.ts` flat-maps it per entry. `missingCount` becomes `listTracksOffSpotify(...).length`. | `setlist-spotify-playlist.controller.test.ts`: a setlist of a three-track song then a one-track song sends four URIs in that order. A source track with a dated absence is left out, the other two are sent, and `spotify_playlist.missing_count` is 1. |
| Q4 | The "absents de Spotify" list names a source track with its song | `listTracksOffSpotify` replaces `listSongsOffSpotify` in the domain, in `site/src/routes/setlists/setlist-header.core.ts` and in `site/src/components/organisms/SongsOffSpotifySheet.tsx`, whose row shows `trackTitle` with `songTitle` under it, or the song title alone. Keys `setlist.spotify.leftOut*` keep their wording, which names no "song". | Gate 7, grep c. `SongsOffSpotifySheet.test.tsx` shows both row kinds. |
| Q5 | A source track is not a catalogue song. ADR-2026-10-24T0932 is untouched | No row is inserted for a source track. A song with source tracks stores `deezer_track_id` null, which the unique index `song_deezer_track_id_unique` ignores. No lookup of other songs on save. | `songs.controller.test.ts`: a save succeeds when a source track is another song's own Deezer track, and when it is a source track of another song. |
| Q6 | Add and edit screens both | `SongSourceTracksField` is mounted in `site/src/components/organisms/SongEditForm.tsx` (identity panel, in `SongIdentityFields.tsx` NEW, `organism-presentational`) and in `site/src/components/organisms/AddSongForm.tsx`. `SongDraftState` and `payloadFromDraft` in `site/src/routes/catalog/song-draft.core.ts`, and `AddSongDraft` and `buildNewSongPayload` in `site/src/routes/catalog/add-song.core.ts`, gain `sourceTracks` and, for the add draft, the typed duration. | `song-draft.core.test.ts` and `add-song.core.test.ts`: the payload carries the list in order, and never a `deezerTrackId` beside a non-empty list. Visual validation steps 1 and 3. |
| Q7 | Cap of 12, "Ajouter" leaves at the twelfth | `SOURCE_TRACKS_MAX` in the domain. `songs.schema.ts` puts `.max(SOURCE_TRACKS_MAX)` on the list. `SongSourceTracksField` hides the add control when `tracks.length >= SOURCE_TRACKS_MAX`. | `songs.schema.test.ts` refuses 13. `songs.controller.test.ts` answers 400 on 13. `SongSourceTracksField.test.tsx` shows no add control at 12. |
| Q8a | A save naming both is refused with 400. One Deezer track twice is refused with 400 | `sourceTracks` joins `songFieldShape` in `api/src/songs/songs.schema.ts`, with `.refine(!hasRepeatedTrack)`. The cross-field rule `hasBothTrackKinds` is a refinement applied last on `songCreateInputSchema`, `songUpdateInputSchema` and `songSaveToolInputSchema`, each built from an unrefined base, because `.omit()` throws on a refined object (measured, see risk register). | `songs.schema.test.ts` refuses both cases on the three schemas. `songs.controller.test.ts` answers 400 on POST and PUT. |
| Q8b | Adding a source track removes the song's own track (approved, no confirmation), also for a save that names only the list | Form: `applySourceTracksToDraft` clears `deezerTrackId`, `deezerAlbumId`, `album`, `isrcs`, `spotifyTrackId`. API: when a save names a non-empty `sourceTracks` and no `deezerTrackId`, `updateSong` in `api/src/songs/songs.repository.ts` nulls `deezer_track_id`, `deezer_album_id`, `album`, `spotify_track_id`, `spotify_checked_at` and empties `isrcs` in the same UPDATE. `withResolvedSpotifyTrack` in `songs.service.ts` asks nothing for such a save. | `songs.controller.test.ts`: a PUT of `sourceTracks` alone on a song with an own track answers a song with no own track. `song-draft.core.test.ts`: the first add clears the five fields, removing the last track clears nothing more and the form shows the own-track search again. |
| Q8c | A save naming only an own track on a song that holds source tracks is refused, claimed by the write | `updateSong` adds `(source_tracks IS NULL OR source_tracks = '[]')` to its WHERE when the save names a non-null `deezerTrackId` and no `sourceTracks`. The same WHERE holds for a save naming only the album, the ISRCs or the Spotify track of an own track. Zero rows on an existing song gives `patchSong` the arm `{ kind: 'holds-source-tracks' }`, which `songs.controller.ts` answers as 400 `song-holds-source-tracks` and `runSongUpdate` in `songs-tools.controller.ts` as a refusal. The form never sends it. | `songs.controller.test.ts`: the PUT answers 400 and the stored list is unchanged. A row under *Source track* in `api/src/songs/INVARIANTS.md` names the test. |
| Q9 | Composed cover, grid mosaic, wherever a song's cover shows | `site/src/components/molecules/SongCover.tsx` NEW (`molecule-presentational`, because it composes `AlbumCover` and reads a domain rule, sizes from the existing `album-cover.variants.ts`). Props `title`, `deezerAlbumId`, `sourceTracks`, all required, so a forgotten call site fails the typecheck. An empty list draws `AlbumCover`. Otherwise a square grid chosen by `projectCoverTiles(...).shape`, each tile an image with the tint fallback of `AlbumCover`, and a "+N" tile when `hiddenCount > 0`. Every place that draws a catalogue song's cover uses it, and the row types that feed them gain `sourceTracks` (`catalog-page.core.ts`, `session-page.core.ts`, `practice-mode.core.ts`, `setlist-editor.utils.ts` and the organisms that pass rows on). | Gate 7, grep d. `SongCover.test.tsx` covers 0, 1, 2, 3, 4 and 6 tracks and a failed image. Visual validation reads the catalogue row at 40 px. |
| Q9 | The list sits inline on the song page, Info tab | `site/src/components/organisms/SongSourceTracks.tsx` NEW (`organism-presentational`, holds which track's listen sheet is open). Mounted in `SongDetail.tsx` between the energy card and the lineup, only when the list is not empty. Heading row "Sons d'origine" with the song's `durationSeconds`, hidden when the list holds one track of that same duration, as board A draws "Pragma Struck". The list is the tab's one scrolling element (`min-h-0 flex-1 overflow-y-auto`). The lineup takes its height first (`grow-9`), so the source tracks give way before it does. The Info tab already fills the screen (`song-view-tab.core.ts`). A tap on a row opens `Sheet` with `ListenRow` for `selectSongListenLinks({ title, artist, deezerTrackId, spotifyTrackId, links: [] })`. The header of a song with source tracks offers its stored links only, never a Spotify search for its title, because listening comes from the source tracks (Q8) and board A draws no listen button there. | `SongSourceTracks.test.tsx`: rows in order with title, artist and duration, the heading duration rule, a tap shows a Deezer link to that track. Visual validation step 3 and a 12-track song at 375 px where the document does not scroll. |
| Q10 | The term is "source track", "son d'origine" on screen | `VOCABULARY.md` gains *Source track* (lives in `api/src/songs/`, rules in `domain/source-track.core.ts`, not to be confused with an **inspiration** nor a **Deezer track**). The *Deezer track* entry stops naming a "listen dialog" and names the listen row. i18n keys under `catalog.sourceTracks.*` in `site/src/i18n/fr.json` and `en.json`: title, add, estimated duration, remove, drag handle, already added, search sheet title. | Gate 7, grep e. `site/src/i18n/i18n-parity.core.test.ts` passes. |
| Q11 | Stored in `song.source_tracks`, a JSON list | Migration `0042_song_source_tracks.sql` NEW. `sourceTracks: text('source_tracks')` in `songTable`. `sourceTrackRowSchema` in `songs.schema.ts`. `songs.repository.ts` adds the column to `PROJECTION`, `rowToSong`, `encodeInsert` and `encodeUpdate`. An insert writes each track with both Spotify fields null. | The two DSQL checks of the pre-flight gates pass on the migration. `songs.controller.test.ts`: a created song reads back its list in order, and a song created before the column reads `[]`. |
| Q11 | A save keeps the Spotify answer of a track it keeps | When a save names `sourceTracks`, `updateSong` runs in one transaction: `didClaimSongWithin`, read the stored list, `keepSpotifyAnswers`, write. The claim is a row lock on Postgres and a write conflict on DSQL, where `database/client.ts` retries the transaction whole. | `songs.controller.test.ts`: after the pass answered, a reorder keeps each track's `spotifyTrackId`, and a save racing the pass ends with the answer stored or the track still to ask, never a wrong id. |
| Q13 | The lookup pass of ADR-2026-09-15T2023 also asks about source tracks, once each | `listLookupTargets` in `api/src/songs/spotify-lookup-pass.core.ts` lists the own track of a song without source tracks and each source track with no id, no date and a resolvable ISRC, setlist songs first. `spotify-lookup-pass.repository.ts` gains `recordSourceTrackAnswer` (`repository-conditional-claim`): one transaction that claims the song, reads the list and writes the answer on the track of that `deezerTrackId` only if it still has no answer and the same ISRCs. `spotify-lookup-pass.service.ts` routes each answer by `isSourceTrack` and returns `AnsweredSong` with `sourceTracks`. An `unanswered` lookup writes nothing. No lookup at save time for a source track. `preparePlaylist` uses the same target list to decide `spotify-refused: lookup`. | `spotify-lookup-pass.service.test.ts`: each source track gets an id or a dated absence, a second pass asks none of them, a failed lookup leaves the date empty and is asked again. `spotify_lookup.asked`, `found` and `absent` count source tracks. |
| Q13 | The answers reach the open screens | `listAnsweredSongs` in `setlist-spotify-playlist.core.ts` keeps a song when it or one of its source tracks has an answer. `useExportSetlistToSpotify` in `site/src/lib/queries/setlist-spotify-playlist.queries.ts` merges each answer over the kept song with `mergeAnsweredFields`. `buildOptimisticSong` and `mergeSongUpdate` in `song-cache.core.ts` draw the list with `keepSpotifyAnswers`. | `song-cache.core.test.ts`: an optimistic save keeps the answers of kept tracks. `setlist-spotify-playlist.queries.test.tsx`: an export answer replaces the kept list. |
| Q14 | Order changed by drag, with `@dnd-kit/sortable` | `SongSourceTracksField` follows `InstrumentsList.tsx`: `DndContext`, `SortableContext`, `useLongPressDragSensors` from `molecules/drag-sensors.hook.ts`, a drag `IconButton` and a remove `IconButton` per row. No new dependency. | `SongSourceTracksField.test.tsx` moves a row with the keyboard sensor and removes one. Visual validation step 2 drags with `scripts/phone.sh drag`. |
| Q15 | `save_song` takes `sourceTracks`, `get_song` returns them | `songSaveToolInputSchema` gains the field through the shared shape. Zod strips the extra keys of a `search_deezer` hit, so a hit is a valid item. `projectSongForTool` in `song-tool.core.ts` returns `sourceTracks` as title and artist when not empty, and the full save shape with `detail`. One clause in the `save_song` description. | `songs-tools.controller.test.ts`: a `search_deezer` hit passed to `save_song` is stored, and `get_song` with `detail` returns an item `save_song` accepts back. `api/src/mcp/tool-budget.test.ts` passes without a raised budget. |
| Edge | A track with a version shows it after its title | `nameTrackVersion` in `domain/source-track.core.ts`, called by `addTrack` for the forms and by `sourceTrackHitsSchema` for `save_song`. The title is stored whole, so every screen and the off-Spotify list read the same name. | `source-track.core.test.ts`, `source-tracks-field.core.test.ts`, `songs-tools.controller.test.ts`. |
| Edge | A track already in the list is shown as added and cannot be added twice | The search sheet is the existing `SongSearch` with a new optional prop `addedDeezerTrackIds`. A hit in it shows "Ajouté" and is disabled. The sheet stays open after a pick, and closes on the twelfth. On the edit form the hits of the song's own search open over the fields and close on a pick, so the page does not scroll. | `SongSearch.test.tsx`: an added hit is disabled. Visual validation step 1 picks three tracks without reopening. |
| Edge | The source list is the form section's one scrolling element at 375 px | `'identity'` joins `SECTIONS_FILLING_THE_SCREEN` in `song-edit-page.core.ts`. The list takes `min-h-0 flex-1 overflow-y-auto`, the other fields `shrink-0`. `AddSongPage.tsx` gets `data-fits-screen` the same way. With source tracks the own-track search (`SongSearch` on edit, the title hits on add through `shouldSearchMusicServiceFor`) is hidden. | Visual validation at 375 px with 12 tracks: `document.scrollingElement.scrollHeight === clientHeight`, title, artist, status and origin in view. `site/src/screens-fit.test.tsx` passes. |
| Edge | A cover Deezer fails to serve leaves its tile tinted | Each tile of `SongCover` holds its own failed flag and falls back to `selectCoverColor(title)`. | `SongCover.test.tsx` fires `error` on one tile and the others keep their image. |
| Edge | The three existing songs are not changed by the release | No backfill statement in the migration, no script. | The migration file holds one statement. |
| Edge | Songs a phone kept before this release open without a crash | `fillFieldsAddedSince` in `site/src/lib/band/band-lists.core.ts` names the fields a row gained since a phone kept it. `fillKeptRows` in `site/src/lib/queries/persisted-query.core.ts` applies it to every kept list of the band, the copy handed over from the earlier version included. `fillStoredChange` in `waiting-changes.core.ts` applies it to a change waiting on the disk, and `showAgain` in `band-changes.setup.ts` to a refused change sent again. | `persisted-query.core.test.ts`, `waiting-changes.core.test.ts`, `band-changes.test.ts`, and `band-without-network.test.tsx` opens the catalogue with no network on a copy kept before source tracks. |
| Error | Offline, the save is kept and sent later | The list travels in the change `useCreateSong` and `useUpdateSong` keep. `describeSongBody` and `selectSourceTracks` in `site/src/lib/queries/change-request-body.core.ts` send it without the answers of Spotify, and only when it changed. The "Ajouter" of the source tracks needs the network, so it is greyed with the offline icon. | `change-requests.queries.test.tsx` and `change-request-body.core.test.ts` read the bodies sent. `needs-network.test.tsx` greys the control. |
| Analytics | `song.source_track_count`, `song.duration_typed` on the save's wide event | `createSong` and `patchSong` in `songs.service.ts`, read from the written row with `isDurationTyped`. | `songs.controller.test.ts` reads both fields on the request's event. |
| Analytics | `spotify_playlist.track_count` and `missing_count` count source tracks | `preparePlaylist` already emits both from `projectPlaylistContent`. | The controller test of row Q4. |
| Zero-defect | A stored list that no longer parses reads as empty and tags `song.source_tracks_unread` | `rowToSong` parses with `sourceTrackRowSchema.safeParse` after a guarded `JSON.parse`, and calls `addWideEventFields`. `auth/account-handling.repository.ts` is the precedent of a repository tagging the event. | `songs.controller.test.ts`: a row whose column holds `not json` answers 200 with `sourceTracks: []` and the tag. |
| Pattern coherence | No dependency added. Two form patterns already coexist, `@tanstack/react-form` in `SongEditForm` and a `useState` draft in `AddSongForm` | `SongSourceTracksField` is controlled (`value`, `onChange`), so it serves both. `AddSongForm` moves to `useForm` after the technical validation, because source tracks made its draft seven fields. The search reuses `SongSearch`, and no fourth search surface is added. | `git diff 2f73031fc -- apps/pragma/package.json pnpm-lock.yaml` prints nothing. Against local `main` it prints 6 lockfile lines on the base already (measured), so the plan's start commit is the reference. |
| Out of scope | Mashup filter or badge, start and end second per track, a track not on Deezer, filling the three songs by script, a composed cover on the playlist | (out of scope) | None of these appears in the diff. |

## Risk register

| Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|
| The spec's migration SQL is copied as written and the preview deploy fails on DSQL, while local Postgres accepts it | high | The plan's statement carries no constraint. Gates 2 and 3. | CI runs both DSQL checks. A slipped one fails the preview deploy at the migration step. |
| The cross-field refinement is put on a schema another schema derives from with `.omit()`, which throws at import time (measured on zod 4.6.7: `.omit() cannot be used on object schemas containing refinements`) | medium | Row Q8a applies the refinement last, on the exported route schemas. | Every API test fails at import, and the typecheck fails on the derived schema. |
| A member save and the lookup pass write `source_tracks` of one song at the same moment, and one overwrites the other | medium | Both writes are read-merge-write transactions that claim the song row first (rows Q11 and Q13). The merge is keyed by `deezerTrackId` and ISRCs, so a lost answer leaves the track to ask again and never a wrong id. | `songs.controller.test.ts` race test. In production, `spotify_lookup.asked` staying above 0 on repeated exports of an unchanged setlist. |
| A partial save leaves a song with both an own track and source tracks | medium | Rows Q8b and Q8c hold the rule inside the UPDATE, not from a read. | The two controller tests. `APP=pragma scripts/db-read.sh "SELECT count(*) FROM song WHERE deezer_track_id IS NOT NULL AND source_tracks IS NOT NULL AND source_tracks <> '[]'"` reads 0. |
| A setlist of mashups needs more lookups than one export's 10 s pass can ask | low | Answers are stored as they come, so the next export continues. The ADR measured 40 lookups in 2.8 s. The time for 12 tracks times many songs is unknown. | The export answers `spotify-refused` with `spotify_playlist.refused_step: lookup`, and `spotify_lookup.unanswered` is on the same event. |
| The `save_song` schema grows the tool list past `TOOL_LIST_CHARACTERS_MAX` (19,000, current size unknown) | low | One list of one object shape, one clause of description. If it trips, shorten the description. Raising the budget is the operator's call. | `api/src/mcp/tool-budget.test.ts` fails. |
| The identity section or the add page scrolls as a whole on a short phone once it holds 12 tracks and the keyboard | medium | Row *Edge, one scrolling element*. | Visual validation at 375 px. A device-only gap (the iOS keyboard) goes under *Validation* in the pull request. |
| A song cover call site keeps `AlbumCover` and shows initials for a mashup | low | `SongCover` has required props, and the grep of row Q9 names the files allowed to keep `AlbumCover`. | The grep. Visual validation of catalogue, setlist, session and vote screens. |
| The edit form treats a stored duration equal to the sum as typed, or the reverse, after a reorder | low | One rule, `isDurationTyped`, shared by the form and the wide event. | `song.duration_typed` on the save event, and the unit tests of row Q2. |
| The listen sheet is not what the operator pictured under "existing listen dialog" | low | It reuses the listen row he already sees on the song page. Named at the top of this plan. | The pull request's *Validation* shows the sheet's screenshot. |

## Pre-flight gates

Each was run on commit `2f73031fc` on 2026-12-26, on the tree as it stands or on a stub. Commands run from `apps/pragma/` unless a path says otherwise.

1. `pnpm build`.
   Output on the base: `✓ built in 10.16s`.
2. From the repository root, `pnpm exec tsx scripts/check-migration-sql-dsql-lint.ts apps/pragma/api/src/database/migrations/0042_song_source_tracks.sql`.
   On a stub holding the plan's statement: `1 migration(s) pass`, exit 0. On a stub holding the spec's statement: `add_column_constraint: ADD COLUMN 'source_tracks' with inline DEFAULT or NOT NULL constraint is not supported in DSQL`, exit 1.
3. From the repository root, `scripts/gates/migration-sql-dsql-compat.gate.ts apps/pragma/api/src/database/migrations/0042_song_source_tracks.sql`.
   On the plan's stub: exit 0. This script does not catch the spec's statement (exit 0 on it, measured), so gate 2 is the one that holds that risk.
4. `pnpm exec vitest run --project core domain/source-track.core.test.ts domain/spotify-playlist.core.test.ts api/src/songs/spotify-lookup-pass.core.test.ts api/src/songs/songs.schema.test.ts api/src/songs/song-tool.core.test.ts api/src/setlists/setlist-spotify-playlist.core.test.ts site/src/routes/catalog/song-draft.core.test.ts site/src/routes/catalog/add-song.core.test.ts site/src/lib/queries/song-cache.core.test.ts site/src/components/organisms/source-tracks-field.core.test.ts site/src/components/molecules/SongCover.test.tsx site/src/components/organisms/SongSourceTracks.test.tsx site/src/components/organisms/SongSourceTracksField.test.tsx site/src/components/organisms/SongSearch.test.tsx site/src/components/organisms/SongsOffSpotifySheet.test.tsx site/src/components/molecules/song-duration.utils.test.ts site/src/screens-fit.test.tsx site/src/i18n/i18n-parity.core.test.ts`.
   Run on the 13 of these 18 files that exist on the base: `Test Files 13 passed (13)`, `Tests 152 passed (152)`. The five absent ones are the tests of the new files.
5. `DATABASE_URL=$(../../scripts/local-postgres.sh start pragma) pnpm exec vitest run --project back-e2e api/src/songs/songs.controller.test.ts api/src/songs/spotify-lookup-pass.service.test.ts api/src/setlists/setlist-spotify-playlist.controller.test.ts`.
   On the base: `Test Files 3 passed (3)`, `Tests 57 passed (57)`.
6. `DATABASE_URL=$(../../scripts/local-postgres.sh start pragma) pnpm exec vitest run --project back-e2e-assistants api/src/mcp/tool-budget.test.ts api/src/songs/songs-tools.controller.test.ts`.
   On the base: `Test Files 2 passed (2)`, `Tests 11 passed (11)`. These two files sit in the `back-e2e-assistants` project, not in `back-e2e`.
7. Five greps, each with the count measured on the base and the count expected after.

   ```sh
   # a. the field exists: 0 lines on the base, more than 0 after
   grep -rn "sourceTracks" api site domain --include=*.ts --include=*.tsx | wc -l
   # b. no kind of song is stored or chosen: 0 on the base, 0 after
   grep -rni -e songKind -e isMashup api site domain --include=*.ts --include=*.tsx | wc -l
   # c. the off-Spotify list is by track: 9 on the base, 0 after
   grep -rn "listSongsOffSpotify" api site domain | wc -l
   # d. files still drawing a single cover: 17 on the base, 11 after
   grep -rln "AlbumCover" site/src --include=*.tsx | grep -v "\.test\."
   # e. the vocabulary names no listen dialog: 1 on the base, 0 after
   grep -c "listen dialog" VOCABULARY.md
   ```

   After the change, grep d prints exactly `atoms/AlbumCover.tsx`, `molecules/SongCover.tsx`, `molecules/InspirationCard.tsx`, `molecules/SongSearchHits.tsx`, `organisms/AddSongForm.tsx` (for its search hits), `organisms/InspirationForm.tsx`, `organisms/InspirationPickerSheet.tsx`, `organisms/RegistrationFollowUpSheet.tsx`, `organisms/SongSearch.tsx` (for its search hits), `organisms/SongSourceTracks.tsx` and `organisms/SongSourceTracksField.tsx` (one source track per row), each under `site/src/components/`. None of them draws a catalogue song's cover.
8. `/technical-validation docs/features/pragma/mashup-and-inspired-songs/spec/spec.md`.
9. `/visual-validation docs/features/pragma/mashup-and-inspired-songs/spec/spec.md`, on `scripts/dev-server.sh start pragma`, at 375 px and 1280 px: the four happy-path steps, the cap at 12, a track shown as added, the one scrolling list on the form and on the Info tab, a tap opening the listen sheet. The Spotify export is walked on the local server's fake Spotify, as the spec says.

## Implementation slices

In order. Each leaves the tree green.

1. **Domain rules of a source track, and the vocabulary**: `domain/source-track.core.ts`, the changes of `domain/spotify-playlist.core.ts` with its two readers kept compiling, `VOCABULARY.md`.
2. **API: store source tracks on a song and refuse the three bad saves**: the migration, `songs.schema.ts`, `songs.repository.ts`, `songs.service.ts`, `songs.controller.ts`, the assistant tool input and projection, the wide-event fields, `api/src/songs/INVARIANTS.md`, their tests.
3. **API: the lookup pass and the playlist export read source tracks**: `spotify-lookup-pass.*`, `setlist-spotify-playlist.core.ts` and `.service.ts`, `api/src/setlists/INVARIANTS.md`, their tests.
4. **Site: the composed cover everywhere a song's cover shows, and the off-Spotify list by track**: `SongCover.tsx`, the row types and call sites, `song-cache.core.ts`, `setlist-header.core.ts`, `SongsOffSpotifySheet.tsx`.
5. **Site: the "Sons d'origine" block of the song page with its listen sheet**: `SongSourceTracks.tsx`, `SongDetail.tsx`, the i18n keys it reads.
6. **Site: the source list, the search sheet and the estimated duration on the add and edit forms**: `source-tracks-field.core.ts`, `SongSourceTracksField.tsx`, `SongSearch.tsx`, `song-duration.utils.ts`, both forms, both draft cores, `song-edit-page.core.ts`, `AddSongPage.tsx`, the i18n keys.

## Open questions / unknowns

- None blocks implementation. The three points where the workspace contradicts the spec are settled at the top of this plan, and the listen sheet is the one a reviewer may want the operator to see.

## Missing technical skills

- A skill for a DSQL schema change (what `ADD COLUMN` accepts, which of the two checks catches which form). The spec carried a statement the linter refuses.
- A skill for a no-scroll screen that holds one scrolling list (`data-fits-screen`, `min-h-0 flex-1`, what `screens-fit.test.tsx` holds and what only a browser shows).
