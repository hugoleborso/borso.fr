---
status: done
summary: The domain rules of a source track and the by-track Spotify rules are written and tested, both readers still compile, and the vocabulary names the source track.
artifacts:
  - apps/pragma/domain/source-track.core.ts
  - apps/pragma/domain/source-track.core.test.ts
  - apps/pragma/domain/spotify-playlist.core.ts
  - apps/pragma/domain/spotify-playlist.core.test.ts
  - apps/pragma/api/src/setlists/setlist-spotify-playlist.core.ts
  - apps/pragma/site/src/routes/setlists/setlist-header.core.ts
  - apps/pragma/VOCABULARY.md
  - docs/features/pragma/mashup-and-inspired-songs/plan/plan.md
---

# implementation-01

Slice 1 is done. Nothing a member sees changes yet.

## What the next slices must know

- **Two adapters must go.** Songs carry no `sourceTracks` yet, so `projectPlaylistContent` (slice 3) and `listSongsLeftOut` (slice 4) each build `songsAsOwnTracks` with an empty list. Left in place, they ignore every source track. `grep -rn songsAsOwnTracks apps/pragma` must print nothing after slice 4.
- Slice 2 adds the `## Source track` section to `api/src/songs/INVARIANTS.md`, and with it the line ``Invariants: `api/src/songs/INVARIANTS.md` `` to the vocabulary entry. The commit refuses that line while the section is missing.
- `listCoverTiles` is named `projectCoverTiles`. The lint rule `borso(verb-promises-match-return-type)` refuses a `list…` that returns an object. The plan is renamed to match, the spec still shows the old name.
- `isDurationTyped` answers false for a song without source tracks, where the plan's comment says only "stored value differs from the sum". Such a song has no sum to differ from, and its own track's duration must not stay when a member adds the first source track.
- `SpotifyCheckedSong.sourceTracks` is required, so a reader that forgets it fails the typecheck.
- A song with source tracks never falls back to its own or its pasted Spotify track, even when Spotify has none of its source tracks.

## Gates

Run on the slice's working tree.

- Core tests of the changed files: 423 passed, coverage 100%.
- `test:e2e --changed`: 752 passed in 64 files. One unit test was added after that run, and no source file changed.
- `scripts/mutate-changed.sh`: 220 mutants killed, none survived.
- `oxlint --type-aware`, `oxfmt --check` and the typecheck are clean. `knip` reported no unused export.
