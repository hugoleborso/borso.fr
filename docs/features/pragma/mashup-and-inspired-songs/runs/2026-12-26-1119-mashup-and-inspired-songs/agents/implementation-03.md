---
status: done
summary: The lookup pass asks Spotify about each source track once, and the setlist export sends them in order in the song's place and counts only the ones Spotify lacks.
artifacts:
  - apps/pragma/api/src/songs/spotify-lookup-pass.core.ts
  - apps/pragma/api/src/songs/spotify-lookup-pass.repository.ts
  - apps/pragma/api/src/songs/spotify-lookup-pass.service.ts
  - apps/pragma/api/src/songs/song-update.repository.ts
  - apps/pragma/api/src/songs/INVARIANTS.md
  - apps/pragma/api/src/setlists/setlist-spotify-playlist.core.ts
  - apps/pragma/api/src/setlists/setlist-spotify-playlist.service.ts
  - apps/pragma/api/src/setlists/INVARIANTS.md
  - apps/pragma/domain/source-track.core.ts
---

# implementation-03

Slice 3 is done. The export sends source tracks. No screen shows them yet.

## What differs from the plan

- **The answers of a batch are written one after the other.** The four lookups still run together. Two source tracks of one song write the same row, and DSQL aborts one of two such writes. The writes of songs with their own track now wait for each other too. What that costs on DSQL is not measured.
- **An answer about a song's own track is dropped when the song took source tracks meanwhile.** Without this, a song with no Deezer track could end with source tracks and a Spotify track of its own.
- **The pass returns each song once,** with its latest list, even when several of its source tracks were answered.

## What the next slices must know

- The export answer now carries `sourceTracks` for every song in it, and `spotifyCheckedAt` is null for a song that holds source tracks. `mergeSpotifyAnswers` already spreads both. Its `SpotifyAnswer` type does not name `sourceTracks`, so slice 4 adds it there.
- `songsAsOwnTracks` is left in `site/src/routes/setlists/setlist-header.core.ts` only. Slice 4 removes it.

## Seen, not changed

For a song with an ISRC and no Deezer track, a save that changes the ISRCs while Spotify answers is not noticed, so the answer about the old ISRC is stored. This was read in `hasRecordedSpotifyAnswerWithin`, not reproduced. It was there before this feature. Source tracks do compare their ISRCs. It is in the friction log.

## Gates

- Core tests of the changed files: 802 passed, coverage 100%. One unit test was added after that run, and its file was run again: 16 passed.
- `test:e2e --changed`: 788 passed in 67 files.
- `scripts/mutate-changed.sh`: 176 mutants killed, none survived.
- `oxlint --type-aware`, `oxfmt --check` and the typecheck are clean.
