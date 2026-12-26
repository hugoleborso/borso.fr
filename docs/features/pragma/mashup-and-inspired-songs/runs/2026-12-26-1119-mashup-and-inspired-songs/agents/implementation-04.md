---
status: done
summary: Every screen that draws a song's cover draws the mosaic of its source tracks, and the "Not on Spotify" list names each missing source track with its song.
artifacts:
  - apps/pragma/site/src/components/molecules/SongCover.tsx
  - apps/pragma/site/src/components/molecules/SongCover.test.tsx
  - apps/pragma/site/src/components/atoms/AlbumCover.tsx
  - apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.tsx
  - apps/pragma/site/src/lib/queries/persisted-query.core.ts
  - apps/pragma/site/src/lib/queries/song-cache.core.ts
  - apps/pragma/site/src/routes/setlists/setlist-header.core.ts
  - apps/pragma/domain/source-track.core.ts
  - docs/features/pragma/mashup-and-inspired-songs/plan/plan.md
---

# implementation-04

Slice 4 is done. A song saved with source tracks through the API now shows its composed cover. The forms cannot create one yet.

## What differs from the plan

- **`SongCover` is a molecule.** The plan put it in `atoms/`. `docs/standards/05-frontend-architecture.md` calls a component that imports an atom a molecule. The plan's paths are corrected.
- **Songs a phone kept from an earlier version are filled with an empty list.** They have no `sourceTracks`, and drawing a cover without the list throws, as the test fixtures without it showed. The phone reopens those songs before it reads the API again, or offline. `fillKeptSongs` in `persisted-query.core.ts` fills them. The plan did not name this risk, and now has a row for it.
- **The "+N" tile lies over the dimmed cover of the fourth track,** as board A draws it.
- **A tile with no cover shows its tint alone, without initials.** Two letters do not fit a 19.5 px tile. A song with one source track keeps the initials.
- `projectCoverTiles` also returns `deezerTrackId`, which keys each tile.

## What the next slices must know

- `sourceTracks` is required on the row types that feed a cover, so a test fixture of a song needs it.
- `SongCover` takes the sizes `sm`, `sheet` and `lg`. `AlbumCover` stays right for a single track, as in a row of the "Sons d'origine" list.
- `AddSongForm.tsx` still draws the picked track with `AlbumCover`. Slice 6 owns that form.
- `songsAsOwnTracks` is gone.

## Seen in the browser

On the local server with covers from Deezer, with 1 to 6 source tracks: the catalogue at 375 and 1280 px, the song page, the setlist, the song sheet, the vote list, and practice mode at 375 px and at 812 x 375. The "Not on Spotify" sheet was read on a setlist whose playlist was written straight in the local database. Not opened: the swipe card of the vote, the song picker of a setlist, the song choice of a practice, and the setlist preview of a session. A failed cover is held by a component test only.

## Gates

- Core tests: 6807 passed. Coverage of the changed files 100%.
- `test:e2e --changed`: 788 passed in 67 files.
- `scripts/mutate-changed.sh`: 843 mutants killed, none survived.
- `oxlint --type-aware`, `oxfmt --check` and the typecheck are clean. The plan's greps c and d print what it expects, with `SongCover` under `molecules/`.
