---
status: done
summary: The database holds the Spotify connection and the export columns, and every setlist and song read answers its Spotify fields.
artifacts:
  - apps/pragma/api/src/database/migrations/0041_spotify_playlist.sql
  - apps/pragma/api/src/spotify/spotify.schema.ts
  - apps/pragma/domain/spotify-playlist.core.ts
  - apps/pragma/api/src/setlists/setlists.repository.ts
  - apps/pragma/api/src/songs/songs.repository.ts
  - apps/pragma/cdk/lib/stack.ts
next:
  kind: validate
---

# implementation-01

Slice 1 is done. No answer is needed from the operator.

## What the next slices inherit

- Slice 2: `SongPersistedShape` and `SongInsertShape` leave out `spotifyCheckedAt`, because no save writes it yet. Take it out of `SongColumnNoSaveWrites` and encode it in `encodeInsert` and `encodeUpdate` when a lookup dates its answer.
- Slice 3: `spotify` sits in `SLICES_HOLDING_NO_BAND_DATA` of `derived-read-roots.test.ts`. The plan's own edit needs `spotify` among `UNANNOUNCED_API_ROOTS`, and `stale-scope-coverage.test.ts` refuses a root no route serves. Move it to `SLICE_API_ROOTS` when the router is mounted.
- Slice 4: `domain/spotify-playlist.core.ts` exists. It holds `SetlistSpotifyPlaylist` and the rule that reads the three stored columns as one playlist or none.

## Choices the plan did not spell out

- The block of `spotify_connection` on previews and for the reader role ships with the table, so no commit holds the table unblocked. The pre-commit hook asks for the same name in ADR-2026-08-09T1654, so that record names it too.
- The fold of the three columns is a tested domain function that the repository mapper calls. A `.core.ts` file with a type alone has no test, and the lint refuses it.
- `setlistSpotifyPlaylistSchema` refuses a blank name.
- The setlist list answers `spotifyPlaylist` too, since the spec says every setlist read.

## Gates

- Core tests on the change, with coverage: 100 % on the gated files. A first run failed on `derived-read-roots.test.ts`, fixed as said above.
- Back-end tests on the change: 66 files, 713 tests passed.
- Mutation: 140 of 140 killed.
- Typecheck, oxlint and oxfmt: clean. Knip printed configuration hints only.
- `psql` on the local database lists `spotify_connection` with its six columns.
