# Visual validation — A mashup or an inspired song shows the tracks it is made from

- Spec: [`../spec/spec.md`](../spec/spec.md)
- App: pragma, at http://localhost:5174/ (`scripts/dev-server.sh start pragma --built`, commit `796daacb9`)
- Run at: 2026-12-26T15:01:39Z
- Tooling: agent-browser 0.45.1
- Design: board A of `Main.dc.html`. No rendered board was given, so layout was judged from its markup.
- Evidence base for PASS and UNVERIFIABLE rows: `https://screenshots-pr-<n>.preview.borso.fr/2026-12-26-1439/`, written `P/` below.
- Evidence base for FAIL rows: `https://raw.githubusercontent.com/hugoleborso/borso.fr/refs/heads/screenshots/claude/pragma-mashup-songs/docs/features/pragma/mashup-and-inspired-songs/validation/visual-validation-2026-12-26-1439/`, written `F/` below.

## Test data

The scripts that create these rows are in the work folder `<scratchpad>/visual-validation-01/`: `seed-songs.js`, `seed-spotify.js`, `seed-own.js` and `seed-plain.js`, each run in the signed-in page with `ev.sh`. Source tracks come from the local server's own Deezer search.

| Field, list or state | Bound, and the file that holds it | Values |
|---|---|---|
| Song title | 256, `SONG_TEXT_FIELD_MAX_LENGTH` in `apps/pragma/domain/input-limits.core.ts`, `maxLength` in `AddSongForm.tsx` | "Mashup Sexion d'Assaut", "Pragma Struck", 256 characters in ordinary words, 256 W, one 256-letter word |
| Song artist | 256, same constant | empty, "Pragma", the same three 256-character values |
| Source track title | 256, `sourceTrackInputSchema` in `apps/pragma/api/src/songs/songs.schema.ts` | Deezer titles, "Infinity Repeating (2013 Demo) [feat. Julian Casablancas+The Voidz]", 256 in words, one 256-letter word, 256 W, « ⚽ https://example.com/une/adresse/longue » repeated to 250 |
| Source track artist | 256, same schema | Deezer artists, the same four long values |
| Source track list | 12, `SOURCE_TRACKS_MAX` in `apps/pragma/domain/source-track.core.ts` | 0, 1, 2, 3, 4, 5, 11, 12 tracks |
| Estimated duration | 5 digits in the field, so 999:59, `DURATION_DIGITS_MAX` in `song-duration.utils.ts`. The API takes up to 86 400 s, `SONG_DURATION_MAX_SECONDS` in `songs.schema.ts` | the sum, 5:30 typed, 999:59, emptied |
| Source track duration | nullable, `songs.schema.ts` | known, null on one of three, null on the only track |
| Source track cover | `deezerAlbumId` nullable | served, null, an album id Deezer does not serve (`999999999999999`) |
| Source track on Spotify | fake Spotify of `apps/pragma/api/src/__test/` | found, ISRC the fake lacks (`ZZPRG2600004`), no ISRC |
| Own Deezer track | one or the other, `hasBothTrackKinds` | a song with an own track that then takes a source track, a source track that is another song's own track, a source track that is another song's source track |
| Network | — | online, offline during the search and the save |
| Locale, theme, motion | `fr` and `en`, light and dark, reduced motion | each |

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Result | Composed cover: one source track draws its cover | Catalogue row and song header of a one-track song | `P/r1-catalog-covers-375.png`, `P/uc3-d-pragma-struck-saved.png` | PASS |
| 02 | Result | Two draw two halves | Measured the tiles of "T02 deux sons": two images of 20 × 40 in a 40 × 40 cover | `P/r1-catalog-covers-375.png` | PASS |
| 03 | Result | Three draw one tall half and two quarters | Measured "Mashup Sexion d'Assaut": 20 × 40, then 20 × 20 twice | `P/uc2-d-catalog-row.png` | PASS |
| 04 | Result | Four draw a 2x2 grid | Measured "T04 quatre sons": four tiles of 20 × 20 | `P/r1-catalog-covers-375.png` | PASS |
| 05 | Result | Five or more draw the first three and a "+N" tile | 5 tracks read "+2", 11 read "+8", 12 read "+9", over a darkened fourth cover as on board A | `P/r1-catalog-covers-375.png`, `P/r1-catalog-covers-375-b.png`, `P/r2-song-12-tracks-375.png` | PASS |
| 06 | Result | Composed cover, wherever a song's cover shows: catalogue, song page header, setlist row, setlist "add songs" sheet | Opened each with a three-track song | `P/uc2-d-catalog-row.png`, `P/uc2-c-after-save.png`, `P/uc4-e-setlist-two-songs.png`, `P/uc4-d-add-songs-sheet.png`, `P/i6-catalog/1280x720.png` | PASS |
| 07 | Result | Composed cover, wherever a song's cover shows: the other screens that draw one (home, sessions, practice mode, vote, scene mode) | Not walked in this run | none | UNVERIFIABLE |
| 08 | Result | Song page, Info tab: a "Sons d'origine" block lists the source tracks in order, each with its cover, title, artist and duration | Saved the mashup, read the block: Tout donner 3:23, Wati by Night 4:09, Ma direction 4:23 | `P/uc2-c-after-save.png` | PASS |
| 09 | Result | The estimated duration on the block's heading row | Heading row reads 5:30 (typed), 7:24 (sum), 999:59. With one track and no typed duration the heading row shows none and the row shows it, as board A draws "Pragma Struck" | `P/uc2-c-after-save.png`, `P/ec2-a-no-duration-track-page.png`, `P/uc3-d-pragma-struck-saved.png` | PASS |
| 10 | Result | A tap on a row opens the existing listen dialog for that track | Clicked, then tapped by real touch, "Wati by Night": sheet "Écouter" with `https://www.deezer.com/track/5639255` | `P/r2-listen-dialog.png`, `P/touch-a-listen-sheet.png` | PASS |
| 11 | Result | Form, Identité section: a "Sons d'origine" list with a drag handle and a remove button per row | Add form and edit form with three and one track. Buttons "Déplacer <titre>" and "Retirer <titre>" on each row | `P/uc1-c-three-tracks-375.png`, `P/uc3-c-edit-one-source.png` | PASS |
| 12 | Result | An "Ajouter" control that opens the existing Deezer search | Clicked "Ajouter": sheet "Ajouter un son d'origine" with the search | `P/uc1-b-search-sheet.png` | PASS |
| 13 | Result | A "Durée estimée" field on the same row as "Ajouter" | Both forms, 375 and 1280 | `P/uc1-c-three-tracks-375.png`, `P/i3-add-form-12/1280x720.png` | PASS |
| 14 | Result | Setlist: the song counts its estimated duration | New setlist with the two songs reads "2 morceaux · 10 min" (330 s + 292 s). With a third of 589 s it reads "20 min" | `P/uc4-e-setlist-two-songs.png`, `P/uc4-i-after-export.png` | PASS |
| 15 | Result | The export sends its source tracks | Connected the local fake Spotify, ran "Créer la playlist", read the fake's playlist | `GET /api/__test/spotify/playlists` returned five uris, in the order of row U4 | PASS |
| 16 | Result | Every text exists in `fr` and `en` | English session: "Source tracks", "Add", "Estimated duration", "Move …", "Remove …" on screen. "Add a source track" and "Added" read in `en.json`, not on screen | `P/en-edit-form-375.png`, `P/en-song-page.png` | PASS |
| U1 | Use case | Add a song titled "Mashup Sexion d'Assaut", tap "Ajouter", pick three tracks. "Durée estimée" shows the sum | Picked Wati by Night 4:09, Ma direction 4:23, Tout donner 3:23. Field reads 11:55 | `P/uc1-c-three-tracks-375.png` | PASS |
| U2 | Use case | Drag the third track first, type 5:30, save. The catalogue row shows the mosaic in the new order | Keyboard drag on the handle, typed 5:30, saved. Row and page show Tout donner first | `P/uc2-drag.gif`, `P/uc2-b-reordered-530.png`, `P/uc2-d-catalog-row.png` | PASS |
| U3 | Use case | Open "Pragma Struck", edit, add "Thunderstruck" as its one source track, save. Cover and 4:52 | Song shows The Razors Edge cover and the row reads 4:52. API reads `durationSeconds: 292` | `P/uc3-d-pragma-struck-saved.png` | PASS |
| U4 | Use case | A setlist holding both counts 5:30 and 4:52. Its export puts the three tracks, then Thunderstruck | "10 min" for 622 s. Playlist uris: FR7U61400984, FR7U61000024, FR7U61200003 (Tout donner, Wati by Night, Ma direction), then AUAP09000014 (Thunderstruck) | `P/uc4-e-setlist-two-songs.png`, playlist read of row 15 | PASS |
| E1 | Edge | "Durée estimée" follows the sum until a member types. Then adding, removing or reordering leaves it. Emptying brings the sum back | 8:17 for two tracks. Typed 5:30, reordered, removed, added: 5:30 each time. Emptied with Backspace and left the field: 8:32, the sum of the two tracks left | `P/ec1-a-typed-kept.png`, `P/ec1-c-emptied-by-keys.png` | PASS |
| E2 | Edge | A source track with no duration adds nothing to the sum | Three tracks, the first with no duration: heading 7:24 = 4:23 + 3:01, and the field reads 7:24 on edit | `P/ec2-a-no-duration-track-page.png`, `P/ec2-b-no-duration-track-edit.png` | PASS |
| E3 | Edge | Adding the first source track removes the own track, album, ISRCs and Spotify track. Removing the last brings the own-track search back | Saved an own track: API held `deezerTrackId 92722900`, album, one ISRC, a Spotify id. Added a source track: the search left the form. Removed it: the search came back. Saved with the source track: API reads `deezerTrackId null, album null, isrcs [], spotifyTrackId null` | `P/ec3-b-own-track-saved.png`, `P/uc3-c-edit-one-source.png`, `P/ec3-d-last-source-removed.png` | PASS |
| E4 | Edge | The twelfth source track hides "Ajouter" | Picked a twelfth on an 11-track song: the sheet closed and "Ajouter" left. Removing one brought it back | `P/ec4-twelfth-hides-add.png`, `P/ec4-add-form-12.png`, `P/i4-search-sheet/1280x720.png` | PASS |
| E5 | Edge | A track already in the list is shown as added in the search and cannot be added twice | Hit reads "Ajouté" and its button is disabled | `P/ec5-added-in-search.png` | PASS |
| E6 | Edge | A track that is a catalogue song of its own, or a source track of another song, can still be added | "Get Lucky" (own track of a catalogue song) and "Wati by Night" (source of the mashup) were offered, picked and saved: API lists both | `P/ec6-own-track-of-another-song-offered.png`, `P/ec6-saved-with-shared-tracks.png` | PASS |
| E7 | Edge | The source list is the form section's one scrolling element at 375 px. Title, artist, status and origin stay in place | 12 rows on both forms at 375 × 553: only the list scrolls, the four fields stay | `P/i2-edit-form-12/375x553.png`, `P/i3-add-form-12/375x553.png` | PASS |
| E8 | Edge | A source track Spotify lacks, or with no ISRC, is left out. "absents de Spotify" names it with its song. The others are exported | Song of three: Lithium exported, Dumb (ISRC the fake lacks) and Breed (no ISRC) listed under "Absents de Spotify" with "T03 absents Spotify" | `P/ec8-absent-from-spotify.png`, `P/uc4-i-after-export.png` | PASS |
| E10 | Edge | A cover Deezer fails to serve leaves its tile tinted | Tracks with no album id and with an unserved album id: tinted tiles in the mosaic, initials on a tint in the row | `P/ec2-a-no-duration-track-page.png`, `P/r1-catalog-covers-375.png` | PASS |
| E11 | Edge | The three existing songs are not changed. A member adds their source tracks from the edit screen | A song with no source track keeps its initials tile, and its edit screen offers "Ajouter". The three production rows are not in the local database | `P/uc3-a-pragma-struck-before.png`, `P/uc3-b-edit-empty.png` | PASS |
| X3 | Error | Offline: the save is kept and sent later. The search needs the network | Offline search: "La recherche n'a pas répondu. Réessaie dans un instant." Offline save: "Hors ligne · 1 modification en attente d'envoi". Back online: API holds the song with its source track | `P/err3-a-search-offline.png`, `P/err3-b-saved-offline.png`, `P/err3-c-back-online.png` | PASS |
| Q1 | Q.O.D. | No kind is chosen | The add form has no kind control | `P/uc1-a-add-song-empty.png` | PASS |
| Q2 | Q.O.D. | The own Deezer track is removed without a confirmation | Row E3: no dialog between the pick and the list | `P/uc3-c-edit-one-source.png` | PASS |
| Q3 | Q.O.D. | A source track is not in the catalogue | Catalogue search "Thunderstruck" lists no song | `P/qod-source-track-not-in-catalogue.png` | PASS |
| Q4 | Q.O.D. | The order is changed by drag | Real touch, long press then drag, at 375 × 812: Ma direction moved from third to first. Same by keyboard under reduced motion | `P/touch-drag.gif`, `P/touch-b-after-drag.png`, `P/reduced-motion-mid-drag.png` | PASS |
| R1 | Reachability | A source track can be created from the screens that list it | Created from the add-song form and from the edit-song form | rows U1 and U3 | PASS |
| D1 | Seen | The keyboard focus ring of a source-track row on the song page is cut on its left and right | Focused "Wati by Night" by keyboard. Outline 3 px at 2 px offset on a button spanning 16 to 359, inside a list clipped at 16 to 359 | `F/d-focus-ring-source-row.png` | FAIL |
| D2 | Seen | A source-track row with a title at its bound cannot be seen whole | 256-character titles: the row grows past 500 px inside a list window of 44 to 72 px, so cover, handle, remove button and duration are off screen while the title's start shows | `F/d-long-song-page/375x812.png`, `F/d-long-edit-form/412x720.png` | FAIL |
| D3 | Seen | A catalogue row with a title at its bound is taller than the screen | 256 W as title and artist at 375 × 812: the cover and the status sit below the fold of their own row | `F/d-catalog-row-256W.png` | FAIL |
| I1 | Invariant | No scroll: catalogue | Six screens, 20 songs: only the list scrolls | `P/i6-catalog/montage-phones.png`, `P/i6-catalog/montage-wide.png` | PASS |
| I2 | Invariant | No scroll: song page, Info tab | 12 tracks and ordinary titles fit on the four screens that must fit. With a 256-character title and artist the page scrolls: 831 px in 553, 875 in 812, and 1275 in 812 with 256 W | `F/d-song-page-256W.png`, `F/d1-long-title-375x553-after-scroll-attempt.png`, `F/d-long-song-page/montage-phones.png` | FAIL |
| I3 | Invariant | No scroll: add-song form | 12 rows, six screens: only the source list scrolls. No box overlaps the floating button | `P/i3-add-form-12/montage-phones.png`, `P/i3-add-form-12/montage-wide.png` | PASS |
| I4 | Invariant | No scroll: edit-song form | 12 rows and an ordinary title fit. With a 256-character title the page scrolls: 843 px in 553 at 375 wide, 766 in 720 at 1280 wide, and the fields leave the screen | `F/d-long-edit-form/montage-phones.png`, `F/d-long-edit-form/1280x720.png` | FAIL |
| I5 | Invariant | No scroll: "Ajouter un son d'origine" sheet | Six screens with 25 hits: only the hit list scrolls | `P/i4-search-sheet/montage-phones.png`, `P/i4-search-sheet/montage-wide.png` | PASS |
| I6 | Invariant | No scroll: "Écouter" sheet | Six screens | `P/i5-listen-sheet/montage-phones.png` | PASS |
| I7 | Invariant | No scroll: setlist editor and its "Absents de Spotify" sheet | Seen at 375 × 812 only, not shot on the six screens | `P/ec8-absent-from-spotify.png` | UNVERIFIABLE |
| I8 | Invariant | No unnecessary or long text: add and edit forms | "Titre", "Interprète", "Statut", "Origine", "Sons d'origine", "Durée estimée", "Sur Deezer", "Donne un titre au morceau." (two lines at 375) | `P/uc1-a-add-song-empty.png`, `P/uc1-c-three-tracks-375.png` | PASS |
| I9 | Invariant | No unnecessary or long text: song page | "Sons d'origine", "Énergie de base", "Lineup par défaut", "Pas encore de lineup", "Dans aucune setlist pour l'instant" | `P/uc2-c-after-save.png` | PASS |
| I10 | Invariant | No unnecessary or long text: the two sheets | "Ajouter un son d'origine", "Chercher un morceau", "Ajouté", "Chargement…", "La recherche n'a pas répondu. Réessaie dans un instant." (two lines at 375), "Écouter" | `P/ec5-added-in-search.png`, `P/err3-a-search-offline.png`, `P/r2-listen-dialog.png` | PASS |
| I11 | Invariant | No unnecessary or long text: setlist | "2 absents de Spotify", "Playlist à jour !", "Absents de Spotify" | `P/uc4-i-after-export.png`, `P/ec8-absent-from-spotify.png` | PASS |

No element passed the right edge at 320, 375, 390, 412, 667 or 1280 px, in `fr` on the catalogue, the add form and the search sheet, and in `en` on the edit form (`overflow.js`, empty list each time). Dark mode drew the edit form and the song page with no drift (`P/dark-edit-form.png`, `P/dark-song-page.png`). `agent-browser errors` printed nothing at the end of the run.

The spec's 400 refusals and its lookup-pass line are what a server sends, so they carry no row here.

## Notes

- **07, UNVERIFIABLE.** The cover atom is shared, and four surfaces were checked. Home, sessions, practice mode, the vote page and scene mode also draw song covers and were not opened with a song that has source tracks.
- **D1, FAIL.** The row button is as wide as its list, and the list clips what passes its box. Only the top and bottom lines of the ring show, and the first row loses its top line too. The handle and remove buttons of the form's rows sit inside the row and keep their ring.
- **D2, FAIL.** The title and artist of a source-track row wrap with no limit. The API accepts 256 characters for each (`sourceTrackInputSchema`), and the assistant's `save_song` can write them. At that length a row is taller than the list that holds it on every screen checked, so no scroll position shows the row's title start together with its cover, duration or remove button. A real Deezer title of 68 characters, "Infinity Repeating (2013 Demo) [feat. Julian Casablancas+The Voidz]", was not shot on its own.
- **D3, FAIL.** The catalogue row wraps title and artist with no limit and centres the cover and the status on the row's height. With 256 W the row passes the 812 px screen. With 256 characters in words it takes about 520 px and still fits. A song with no source track behaves the same, so the cause is the row, older than the mosaic.
- **I2, FAIL.** The header's title and artist wrap with no limit and push the tabs and the Info tab down. The page then scrolls, which the hook reported as "the page scrolls down: 1275 px in 812 px, 170 px of it one list". A song with a 256-character title and no source track scrolls too (1237 px in 812), so the cause is the header, older than the "Sons d'origine" block. `scripts/browser/screens.ts` printed "scrolls nowhere" for the same page at 375 × 553, which the kaizen log records.
- **I4, FAIL.** The edit header repeats the title in its back link and in its heading, both unwrapped to any length. At 375 × 553 and 390 × 650 the Identité fields start below the fold and the page scrolls to reach them. Same age as I2.
- **I7, UNVERIFIABLE.** The setlist header gained the "absents de Spotify" line and its sheet. Both were seen at 375 × 812 with two absent tracks, and were not shot on the six screens or with a long list.
- Question: board A writes the first source track as "Tout donner (Pilule violette)", and the app writes "Tout donner". The Deezer hit carries "(Pilule violette)" as a separate version label, which the row drops. Two versions of one song, such as "Thunderstruck" and its live recording, then read the same in the list. Should the row show the version label?
- Question: the spec's test strategy says the Spotify export is not walked because no local server holds a Spotify connection. The local server has a fake Spotify (`/api/__test/spotify/connection`), and rows 15, U4 and E8 were walked on it. Should the spec say so?

## Verdict: FAIL
