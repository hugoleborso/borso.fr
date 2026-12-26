---
status: done
summary: Two of the five failed rows and both questions of the first visual validation are fixed, and the three rows about 256-character names are dismissed under behaviour 44 of the screens-fit spec.
artifacts:
  - apps/pragma/domain/source-track.core.ts
  - apps/pragma/api/src/songs/songs.schema.ts
  - apps/pragma/site/src/components/atoms/TrackName.tsx
  - apps/pragma/site/src/components/molecules/ListRow.tsx
  - apps/pragma/site/src/components/organisms/SongDetailHeader.tsx
  - apps/pragma/site/src/components/organisms/SongSourceTracks.tsx
  - apps/pragma/site/src/components/organisms/SongSourceTracksField.tsx
  - apps/pragma/site/src/components/organisms/source-tracks-field.core.ts
  - scripts/hooks/checks/screen-fits.core.ts
  - docs/features/pragma/mashup-and-inspired-songs/spec/spec.md
  - docs/features/pragma/mashup-and-inspired-songs/plan/plan.md
---

# implementation-09

## Fixed

- **D1, the cut focus ring.** `ListRow` draws its ring inside the row, on every screen that uses it. The rows of the song page also have 6 px on each side, so the ring does not cross the duration.
- **D2, a long source-track name.** The name stays whole, in a smaller size past 40 characters. Cover, handle, duration and remove button stand beside its first line, so they show together with the start of the title.
- **Question 1, the version label.** The row reads "Tout donner (Pilule violette)", as the approved board A writes it. The version is stored in the title, from the forms and from `save_song`. It is left out when both together pass 256 characters. A track saved before this change keeps its title.
- **Question 2.** The spec and the plan say the Spotify export is walked on the local fake Spotify.

## Found while checking

- **The song page scrolled by 18 px at 375 x 553** with 12 source tracks and a title and an artist of 60 characters, which behaviour 44 of the screens-fit spec forbids. The header is tighter on a phone window under 608 px high, for every song.
- **`scripts/browser/screens.ts` and the screen hook said that page did not scroll.** They counted the hidden rows of a list that scrolls in its own box. They now count its box only.

## Dismissed

- **D3, I2 and I4, names of 256 characters.** Behaviour 44 of `docs/features/pragma/screens-fit/spec/spec.md` says a name past 60 characters shows whole and the page may then scroll, and that the field limits stay. The same spec refuses a clamp on a name.

## Not checked

- **07 and I7** stay open for the next visual run. No code of this round changes what they ask.
- **The new ring on the other screens that use `ListRow`.** It was seen on the song page only.

## Seen in the browser

Local server, in French, with 12 source tracks, one named with 68 characters and one with 256, on a song whose title and artist have 60. The song page and the edit form do not scroll at 375 x 553, 390 x 650, 412 x 720 and 1280 x 720. The ring was read on a focused row at 375 x 812. "Tout donner" was picked from a real Deezer answer on the add form.

## Gates

- Core tests: 1189 passed, coverage of the gated files 100%. `screens-fit.test.tsx`: 22 passed. The scan's tests: 15 passed.
- `test:e2e --changed`: 796 of 797 passed. The one failure was the `save_song` test, which expected titles without their version. With its expectation corrected, the two song controller files pass, 65 tests.
- `scripts/mutate-changed.sh`: 155 mutants killed, none survived.
- `oxlint --type-aware`, `oxfmt --check` and the typecheck are clean.
