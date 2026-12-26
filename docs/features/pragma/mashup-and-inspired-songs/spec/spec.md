# A mashup or an inspired song shows the tracks it is made from

## Perspectives confronted

- [x] **Client / business**: the operator chose one mechanism for both needs. Any song takes source tracks, one makes an inspired song, two or more a mashup (2026-12-26).
- [x] **Product**: the operator answered what the duration is (the sum, asked as an estimated duration on the creation screen, editable), what the Spotify export does (every source track, in order) and that a song holds source tracks or its own Deezer track, never both (2026-12-26).
- [x] **Tech-lead**: the operator answered both record questions. A source track is part of its song and is not a catalogue song, and the add-song and edit-song screens create it (2026-12-26).
- [x] **Developer**: the operator set the cap at 12 source tracks (2026-12-26). Every rule below is a pure function with a unit test, a controller test, or a row the visual validator walks.
- [x] **Designer**: the operator saw four boards and chose A, the grid mosaic with the list inline on the form (2026-12-26).

## Why

The band plays mashups and songs written on top of a published one. pragma knows a song as one Deezer track, so these songs are second-class today.

- **Operator's ask (2026-12-26):** a "mashup" kind of song, made of as many tracks as wanted picked from the search, in an order, shown with a cover composed from theirs. The same for a song that has an inspiration, such as "Pragma Struck" for "Thunderstruck".
- **Gemba (production read, 2026-12-26):** the catalogue holds three such songs as plain rows: "Mashup : Tout donner / Wati by Night / Ma direction", "Killing Me Softly / Mourir sur scène" and "Pragma Struck". None has a Deezer track, a cover, a duration or a Spotify track. Each shows initials on a colour, counts for nothing in a setlist's duration and is left out of the Spotify playlist.
- **Output metric:** a setlist's duration and its playlist are right when it holds a mashup. The operator observes it at the next concert's setlist.
- **Input metrics:** songs with at least one source track (`scripts/db-read.sh`, `source_tracks <> '[]'`), and of those the ones with a `duration_seconds`. The three songs above reach both once a member fills them.

## Result

Mockups: https://claude.ai/artifact/CGpK4Ec4RxYjaUGFBLJvEw, board A "Mosaïque en grille", chosen by the operator on 2026-12-26.

- **Composed cover**, wherever a song's cover shows. One source track draws its cover. Two draw two halves. Three draw one tall half and two quarters. Four draw a 2x2 grid. Five or more draw the first three and a "+N" tile.
- **Song page**, Info tab: a "Sons d'origine" block lists the source tracks in order, each with its cover, title, artist and duration, and the estimated duration on the block's heading row. A tap on a row opens the existing listen dialog for that track.
- **Add-song and edit-song form**, Identité section: a "Sons d'origine" list with a drag handle and a remove button per row, an "Ajouter" control that opens the existing Deezer search, and a "Durée estimée" field on the same row as "Ajouter".
- **Setlist**: the song counts its estimated duration, and the export sends its source tracks.

Audience: signed-in members. Every text exists in `fr` and `en`.

## Use cases / edge cases

Happy path:
1. A member opens "Ajouter un morceau", types the title "Mashup Sexion d'Assaut", taps "Ajouter" under "Sons d'origine" and picks three tracks from the Deezer search. "Durée estimée" shows the sum of the three.
2. The member drags the third track first, types 5:30 in "Durée estimée" and saves. The catalogue row shows the mosaic of the three covers, in the new order.
3. The member opens "Pragma Struck", taps edit, adds "Thunderstruck" as its one source track and saves. The song shows the Thunderstruck cover and a duration of 4:52.
4. A setlist holding both songs counts 5:30 and 4:52 in its duration. Its Spotify export puts the three tracks, then Thunderstruck, where the two songs stand.

Edge cases:
- "Durée estimée" follows the sum until a member types in it. From then on adding, removing or reordering a source track leaves it alone. Emptying the field brings the sum back.
- A source track with no duration on Deezer adds nothing to the sum.
- A track Deezer gives a version shows it after its title, as board A writes "Tout donner (Pilule violette)", so a song and its live recording read apart.
- Adding the first source track to a song that has its own Deezer track removes that track, its album, its ISRCs and its Spotify track from the form. Removing the last source track brings the Deezer search for the song's own track back.
- The twelfth source track hides "Ajouter".
- A track already in the list is shown as added in the search and cannot be added twice.
- A track that is a catalogue song of its own, or a source track of another song, can still be added. One track per catalogue song stays the rule for a song's own track only.
- The source list is the form section's one scrolling element at 375 px. Title, artist, status and origin stay in place.
- A source track Spotify lacks, or that has no ISRC, is left out of the playlist. The setlist's "absents de Spotify" list names it with its song. The song's other source tracks are exported.
- The existing lookup pass asks Spotify about source tracks as it does about songs, once each.
- A cover Deezer fails to serve leaves its tile tinted, as a single cover falls back today.
- The three existing songs are not changed by the release. A member adds their source tracks from the edit screen.

Error cases:
- A save naming both source tracks and an own Deezer track: 400.
- A save with more than 12 source tracks, or the same Deezer track twice: 400.
- Offline: the save is kept and sent later, as any song save. The search needs the network.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Is an inspired song the same thing as a mashup of one track? | One mechanism, source tracks on any song · two kinds chosen at creation · an inspiration on top of a mashup | One mechanism. Any song takes source tracks from the search. One makes it an inspired song, two or more a mashup, and no kind is chosen (operator, 2026-12-26). |
| What duration does a song with source tracks count for in a setlist? | Sum of its source tracks, editable · the sum, fixed · typed by hand only | The sum of its source tracks as soon as they are added, and a member can type another duration in its place (operator, 2026-12-26). |
| Where does a member give that duration? | A field on the form · only on the song page afterwards | The screen that adds source tracks asks for the estimated duration right there, prefilled with the sum (operator, 2026-12-26, "il faut vite demander dans l'interface de création de mashup ou d'inspiration la durée estimée"). |
| What does the Spotify export put in the playlist for a song with source tracks? | Every source track in order · the first only · mashups only · nothing (no change) | Every source track, in order, in the song's place. A source track Spotify does not have is the only one listed as off Spotify (operator, 2026-12-26). |
| Must a source track be a song of the band's catalogue? | Attached to the song only · a catalogue song · either | Attached to the song, taken from the Deezer search. It is not in the catalogue, takes no vote and enters no setlist on its own (operator, 2026-12-26). |
| Which screens add and order source tracks? | Add and edit · edit only · the song page itself | The add-song and edit-song screens both (operator, 2026-12-26). |
| How many source tracks can one song hold? | 12 · 30 · 6 | 12, and the add control leaves at the twelfth (operator, 2026-12-26). |
| Can a song with source tracks keep a Deezer track of its own? | One or the other · both, source tracks first · both, own track first | One or the other. Adding a source track on the form removes the song's own Deezer track, so cover, estimated duration, listening and playlist always come from the source tracks (operator, 2026-12-26). |
| How is the composed cover drawn, and where does the list sit? | A grid mosaic, list inline · B diagonal strips, a "Sons" tab · C fanned sleeves, a sheet · D first cover and a count pill | A. It is the one that still reads as several songs at the catalogue's 40 px (operator, 2026-12-26). |
| What is the thing called? | inspiration · source track | **Source track**, "son d'origine" on screen. **Inspiration** already names a YouTube passage (`VOCABULARY.md`). A new entry goes in the vocabulary. |
| Where is it stored? | a `song_source_track` table · a JSON list column on `song` | `song.source_tracks`, a JSON list as `links`, `charts` and `isrcs` are. It is read and written with its song, ordered, capped at 12, and nothing else references one. |
| Where is the estimated duration stored? | a second column · `song.duration_seconds` | `duration_seconds`. Every screen that sums a setlist already reads it. Whether a member typed it is the form's state, not a stored fact. |
| How does a source track get its Spotify id? | at export · the existing lookup pass | The pass of ADR-2026-09-15T2023, which now also lists source tracks never asked. Each keeps its track id or the date of Spotify's answer inside the list. |
| How is the order changed? | arrows · drag | Drag, with `@dnd-kit/sortable`, already a dependency of the app (`apps/pragma/package.json`). |
| Assistant tool | a new tool · the existing one | `save_song` takes `sourceTracks`, filled from `search_deezer` hits, and `get_song` returns them. |

**Approved** by the operator on 2026-12-26, after a re-read that named the five visible choices he had not made himself: a tap on a source track opens its listening, the "+N" tile from five tracks, no track twice, the own Deezer track removed without a confirmation, and the three existing songs left for a member to fill.

**Out of scope:** a filter or a badge for mashups in the catalogue, a start and end second per source track, a source track that is not on Deezer, filling the three existing songs by script, and a composed cover on the Spotify playlist.

## Architectural choices

No new ADR. No dependency, secret or cross-cutting structure is added. The column follows the JSON list columns `song` already has, and Spotify ids of source tracks are resolved under [ADR-2026-09-15T2023](../../../../adr/2026-09-15T2023-spotify-track-ids-resolved-by-isrc-at-link-time.md) as revised on 2026-12-26. [ADR-2026-10-24T0932](../../../../adr/2026-10-24T0932-one-catalogue-song-per-deezer-track-by-unique-index.md) is untouched: its unique index covers `deezer_track_id`, which a song with source tracks leaves empty.

## Changes

### Types / domain model

```ts
// domain/source-track.core.ts
const SOURCE_TRACKS_MAX = 12;

interface SourceTrack {
  deezerTrackId: string;
  deezerAlbumId: string | null;
  title: string;
  artist: string;
  durationSeconds: number | null;
  isrcs: string[];
  spotifyTrackId: string | null;    // written by the lookup pass only
  spotifyCheckedAt: string | null;  // ISO date of Spotify's answer
}

// Song, on every read: sourceTracks: SourceTrack[]   (the form shows an empty list)
// POST /api/songs, PATCH /api/songs/:id: sourceTracks?: Omit<SourceTrack, 'spotifyTrackId' | 'spotifyCheckedAt'>[]
//   400 when sourceTracks is not empty and deezerTrackId is not null, past 12, or one deezerTrackId twice
// durationSeconds: unchanged field. The form shows the sum of the source tracks until a member types.

sumSourceDurations(tracks): number | null          // null when no track has a duration
listCoverTiles(tracks): { deezerAlbumId: string | null }[] and a hidden count   // 1, 2, 3, 4 tiles, or 3 and "+N"
listSpotifyTrackIds(song): string[]                // its source tracks' ids in order, else its own
```

### Database changes

```sql
ALTER TABLE "song" ADD COLUMN IF NOT EXISTS "source_tracks" text;
```

DSQL refuses `NOT NULL` and `DEFAULT` on `ADD COLUMN`, so the column is nullable. A null reads as an empty list, and every save that names the list stores one.

### Records

No table is created. A source track is part of its song, created from the add-song and edit-song screens (operator, 2026-12-26).

### Files to change

`ls` and `rg` find the exact set at plan time. By layer:

```
apps/pragma/domain/source-track.core.ts            // NEW: the type, the cap, the sum, the cover tiles
apps/pragma/domain/spotify-playlist.core.ts        // UPDATE: a song exports its source tracks, and lists the ones off Spotify
apps/pragma/api/src/songs/                         // UPDATE: schema, repository, service, lookup pass, tool input, INVARIANTS.md
apps/pragma/api/src/setlists/                      // UPDATE: playlist content from several tracks per entry
apps/pragma/api/src/database/migrations/           // NEW: the column
apps/pragma/site/src/components/atoms/AlbumCover   // UPDATE: draws one to four tiles
apps/pragma/site/src/components/organisms/         // UPDATE: SongEditForm, AddSongForm, SongDetail; NEW: the source list
apps/pragma/site/src/routes/catalog/song-draft.core.ts   // UPDATE: draft, payload, own track removed
apps/pragma/site/src/i18n/{fr,en}.json             // UPDATE
apps/pragma/VOCABULARY.md                          // UPDATE: Source track
```

### Test strategy

- **Unit tests** on `source-track.core.ts`, the changed `spotify-playlist.core.ts`, the lookup pass rule and the draft rules, at the gates' 100%.
- **Controller tests** hold the new invariants: a save with source tracks and an own track is refused, the cap, no track twice, a source track may be another song's own track, the pass asks about each source track once, the export sends source tracks in order and counts the missing ones.
- **Visual validation** walks the four happy-path steps and the edge cases a screen shows, at 375 px and 1280 px, on the local server where the Deezer search answers. It drives input metrics only. It walks the Spotify export on the fake Spotify of the local server (`/api/__test/spotify/connection`). No preview holds a Spotify connection, and the controller tests hold the content of the playlist.
- **Technical validation** reviews the diff against this spec.

## Production strategy

### Analytics

**Input metrics:**
- The song save's wide event gains `song.source_track_count` and `song.duration_typed` (whether the saved duration differs from the sum).
- The export's wide event keeps `spotify_playlist.missing_count`, which now counts source tracks, and gains `spotify_playlist.track_count`.
- The lookup pass's wide event counts source tracks in its `asked`, `found` and `absent`.

**Output metric:** the operator checks the next concert's setlist duration and playlist by eye. No automated gate.

### Zero-defect strategy

- A stored `source_tracks` that no longer parses reads as an empty list and tags the request's wide event `song.source_tracks_unread`, so the song still opens.
- The 400s above are refusals of the schema. The form cannot send one, so each is a defect of the form when it shows in the logs.
- A failed Spotify lookup leaves `spotifyCheckedAt` empty, so a source track is asked again and never marked absent by an error.
