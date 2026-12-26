---
status: done
summary: Technical validation round 1 on 9e288ee22 is PASS, with no blocking finding, no UNVERIFIABLE row, four non-blocking findings and six notes.
artifacts:
  - docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md
---

Verdict: PASS. Report: `docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md`.

## UNVERIFIABLE rows

None. `grep -n UNVERIFIABLE` on the report prints nothing.

## Non-blocking findings and notes

- A17 — the column is nullable with no default, where the spec's *Database changes* block writes `NOT NULL DEFAULT '[]'`. The plan measured that DSQL refuses the spec's form. The spec text still says the other. (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
- B03 — two new scroll areas in `SongSearch.tsx` sit in a record named `ANSWER_CLASS_BY_LAYOUT`, which the scroll lint rule does not read, so neither carries the reason the rule asks for. (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
- B04 — `AddSongForm.tsx` keeps its draft in `useState` and the branch grows it. Pre-existing, and the plan leaves it out on purpose. (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
- E02 — no committed test fires an own-track save and a source-track save at once. A probe did, on 20 songs, and the rule held in both orders. (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
- Notes 1 — A15: the spec says a tap "opens the existing listen dialog". `grep -rn ListenDialog site/src` prints nothing, and the plan flags its reading (the `Sheet` titled "Écouter" holding the existing `ListenRow`) as an assumption. Is that sheet what the operator approved under "a tap on a source track opens its listening"? The visual validator's screenshot of it answers this. (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
- Notes 2 — `PUT /api/songs/:id` with `{ durationSeconds: null }` alone, on a song holding source tracks, stores no duration (`writeSongWithin` without the transaction path), where the same save sent with the list stores the sum. The form always sends the list, so only `save_song` can reach it. Should a null duration on a sourced song resolve to the sum on every path? (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
- Notes 3 — `PUT /api/songs/:id` with `{ spotifyTrackId }`, `{ isrcs }` or `{ album }` alone is accepted on a song holding source tracks, since only a non-null `deezerTrackId` narrows the `UPDATE`. Nothing reads those columns for a sourced song (`listSpotifyTrackIds` and `SongCover` take the source tracks). Should they be refused or cleared too, so the row never holds leftovers of an own track? (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
- Notes 4 — B11: `updateSong` and `recordSourceTrackAnswer` run a domain merge (`resolveSavedDuration`, `keepSpotifyAnswers`, `applySourceTrackAnswer`) inside a repository transaction. No reviewer bullet covers a single-table read-merge-write, and `oxlint` passes. Is the repository the intended owner of that merge, or the service? (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
- Notes 5 — The plan's gate 7d expects 8 files still importing `AlbumCover`. The branch prints 11: `SongSearch.tsx`, `SongSourceTracks.tsx` and `SongSourceTracksField.tsx` beside the 8. Each draws one Deezer track, not a catalogue song. (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
- Notes 6 — A setlist of several 12-track songs can need more lookups than one export's pass asks in its budget. The plan's risk register states the time as unknown. The export then answers `spotify-refused` with step `lookup`, and the next export continues, as `it('refuses while a source track of the setlist gets no answer')` shows (setlist-spotify-playlist.controller.test.ts:358). (docs/features/pragma/mashup-and-inspired-songs/validation/technical-validation-2026-12-26-1341.md)
