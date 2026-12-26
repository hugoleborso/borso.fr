---
status: done
summary: The Info tab of a song lists its source tracks in order with the estimated duration, and a tap on one opens its Deezer and Spotify links.
artifacts:
  - apps/pragma/site/src/components/organisms/SongSourceTracks.tsx
  - apps/pragma/site/src/components/organisms/SongSourceTracks.test.tsx
  - apps/pragma/site/src/components/organisms/SongDetail.tsx
  - apps/pragma/site/src/components/molecules/SongLineupChips.tsx
  - apps/pragma/site/src/lib/listen-links.utils.ts
  - apps/pragma/site/src/routes/catalog/song-page.core.ts
  - docs/features/pragma/mashup-and-inspired-songs/plan/plan.md
---

# implementation-05

Slice 5 is done. The forms cannot create a song with source tracks yet, so the ones seen here were saved through the API.

## What a reviewer should look at

- **The header of a song with source tracks no longer offers a Spotify search for its title.** It keeps the links a member stored. The spec says listening always comes from the source tracks, and board A draws no listen button there. The plan did not name it, and its row Q9 now does.
- **The listen sheet is titled "Écouter" and does not name the track,** as the plan says. A track with no Spotify id yet opens a Spotify search for that track.
- **A song with no stored duration shows none on the heading row,** even when its tracks have one, because a setlist counts nothing for it either.

## What differs from the plan

- The classes the plan gave the list let the page scroll with 12 tracks. The block now takes the height left after the lineup, and never less than one row.
- On a phone window under 608 px high, the rows and the gaps of the tab are tighter. Without that, a two-line title made the page scroll by 24 px at 375 x 540.

## Seen in the browser

Local server, in French, with 1, 3 and 12 source tracks and covers from Deezer.

- At 375 x 812, 375 x 667, 375 x 540, 320 x 640 and 1280 x 800 the page does not scroll, and the list does when it is longer than its room.
- At 320 x 640 with a three-line title and four members, the lineup scrolls in its own box too, as it does today on a song without source tracks.
- At 812 x 375 the page scrolls, as it did before for any song: 585 px of content on a plain song, 629 px with the block.
- A real touch on the second track opened the sheet with that track's links.

## Gates

- Core tests: 1145 passed. Coverage of the changed files 100%.
- `scripts/mutate-changed.sh`: 121 mutants killed, none survived.
- `oxlint --type-aware`, `oxfmt --check` and the typecheck are clean.
- `test:e2e` not run, because no `api/` or `domain/` file changed.
