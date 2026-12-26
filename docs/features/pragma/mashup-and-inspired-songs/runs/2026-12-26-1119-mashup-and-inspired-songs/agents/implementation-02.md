---
status: done
summary: A song stores its ordered source tracks through the API and the assistant, the three bad saves are refused with 400, and a save keeps the Spotify answers and the typed duration.
artifacts:
  - apps/pragma/api/src/database/migrations/0042_song_source_tracks.sql
  - apps/pragma/api/src/songs/song-row.repository.ts
  - apps/pragma/api/src/songs/song-update.repository.ts
  - apps/pragma/api/src/songs/song-source-tracks.core.ts
  - apps/pragma/api/src/songs/song-values.core.ts
  - apps/pragma/api/src/songs/songs.schema.ts
  - apps/pragma/api/src/songs/songs.service.ts
  - apps/pragma/api/src/songs/song-tool-input.service.ts
  - apps/pragma/api/src/songs/INVARIANTS.md
  - apps/pragma/domain/source-track.core.ts
  - apps/pragma/site/src/lib/queries/song-cache.core.ts
---

# implementation-02

Slice 2 is done. No screen shows source tracks yet.

## What differs from the plan

- **The API also applies the sum rule.** The plan left the duration to the form. A save that names source tracks and no duration, as an assistant sends, would then keep the duration of the removed own track. `resolveSavedDuration` stores the sum, and keeps a duration a member typed. This is the spec's second decision, applied on every save.
- **`save_song` lists a source track as an open object with a `deezerTrackId`.** The full field list took the tool list to 19,438 characters, over its budget of 19,000. The description asks for whole `search_deezer` hits, and `song-tool-input.service.ts` checks every field, as it does for charts. "(up to 6)" left the `charts` sentence, because the schema already says it. The budget is unchanged, and little of it is left.
- **`songs.repository.ts` is split.** It passed the 300-line limit. `song-row.repository.ts` holds the row type, the projection and both encoders. `song-update.repository.ts` holds `updateSong` and `didClaimSongWithin`. Neither needs an exception to the import cycle rule.
- **`song-cache.core.ts` already handles `sourceTracks`,** because the site no longer compiled without it. Slice 4 has only the export answer left to do there.

## What the next slices must know

- Slice 3 claims the song with `didClaimSongWithin` and reads it with `findSongByIdWithin`, from the two new files. The save already waits on that claim, and a test holds it with a simulated answer. The race against the real pass is slice 3's to test.
- `songsAsOwnTracks` is still in both readers. The export ignores source tracks until slices 3 and 4 remove it.
- On the routes, every field of a source track is required. The form sends all six.
- `song.source_tracks_unread` holds the id of the song, not a flag.

## Gates

- Core tests of the changed files: 6783 passed, coverage 100%.
- `test:e2e --changed`: 792 passed, and the tool budget failed by 6 characters. After the fix, `api/src/mcp` and `api/src/songs` were run again: 89 passed. The other end-to-end files were not run again.
- `scripts/mutate-changed.sh`: 225 mutants killed, none survived.
- Both DSQL checks pass on the migration.
- `oxlint --type-aware`, `oxfmt --check` and the typecheck are clean.
