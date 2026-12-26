---
status: done
summary: A signed-in member can export a setlist through PUT /api/setlists/:id/spotify-playlist, which creates or updates one public playlist in the band's Spotify account.
artifacts:
  - apps/pragma/domain/spotify-playlist.core.ts
  - apps/pragma/domain/isrc.core.ts
  - apps/pragma/api/src/setlists/setlist-spotify-playlist.controller.ts
  - apps/pragma/api/src/setlists/setlist-spotify-playlist.service.ts
  - apps/pragma/api/src/setlists/setlist-spotify-playlist.repository.ts
  - apps/pragma/api/src/setlists/setlist-spotify-playlist.core.ts
  - apps/pragma/api/src/setlists/setlist-spotify-playlist.controller.test.ts
  - apps/pragma/api/src/spotify/spotify-account.adapter.ts
  - apps/pragma/test/spotify-utils.ts
next:
  kind: validate
---

# implementation-04

Slice 4 is done. No answer is needed from the operator.

## Two limits of the ratified design

- **A setlist remembers one playlist, not one per account.** Connecting the first account back finds its playlist only when the setlist was not exported to the second account meanwhile. The plan's test expected `update` after an export to both accounts, which the single `spotify_playlist_id` column cannot give. After both exports, a return to the first account creates a second playlist there (inferred from the columns). The tests cover each of the two possible orders.
- **A refusal after the creation leaves a playlist on Spotify.** When Spotify creates the playlist and then refuses its songs, pragma keeps nothing, as the spec asks for a 502. The empty playlist stays in the band's account, and the next tap creates another one.

## What the next slices inherit

- Slice 5: `test/spotify-utils.ts` now holds the playlists of the fake (create, rename, replace, add, 404 on an unknown one). The dev server's fake can follow the same answers. The rename answers with an empty body.
- Slice 7 reads `selectSpotifyTrackId`, `listSongsOffSpotify` and `selectPlaylistAction` from `domain/spotify-playlist.core.ts`. `listSongsOffSpotify` lists a song played twice once.
- Slice 7: the `songs` of the answer are every song of the catalogue Spotify answered about, not only those of the setlist. The pass also asks about songs outside the setlist, and an export that ended in 502 announces nothing. A full list repairs a cache that missed those answers.
- Slice 7 adds `buildSpotifyPlaylistAddress`. It is not written here, because nothing would call it.
- Slice 8 writes the invariant of the race. Its test is in `setlist-spotify-playlist.controller.test.ts` › creates one playlist when two members export the setlist at the same moment.

## Choices the plan did not spell out

- `asSearchableIsrc` and `selectResolvableIsrc` moved from `songs/spotify.core.ts` to `domain/isrc.core.ts`, because the shared rule needs them on both sides.
- All Spotify calls of an export share one budget of 18 s, 2 s under the 20 s of the API. Each call also keeps its own 4 s. A claim lives 20 s from the start of its request.
- A song of the setlist that got no answer ends the export in 502 even when a member pasted a track address for it, as the spec's error case is written.
- The Sentry report of `spotify-refused` and the wide event name the step that refused: `connection`, `lookup` or `playlist`.
- A setlist deleted during its export answers 404.

## Gates

- Core tests on the change, with coverage: 162 files, 2006 tests passed, 100 % on the gated files.
- Back-end tests on the change: 63 files, 748 tests passed. A later simplification of `spotify-account.adapter.ts` was followed by the export and Spotify files alone, 44 tests passed.
- Mutation: 604 of 604 killed, after two survivors in `spotify-account.adapter.ts` were removed.
- Typecheck, oxlint and oxfmt: clean.
- No real Spotify account was used. The playlist calls are proven against a fake only.
