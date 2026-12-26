---
status: done
summary: Spotify now answers found, absent or unanswered about a song, each answer is dated, and a bounded pass asks about the songs never asked.
artifacts:
  - apps/pragma/api/src/songs/spotify.core.ts
  - apps/pragma/api/src/songs/spotify.adapter.ts
  - apps/pragma/api/src/songs/spotify-lookup-pass.core.ts
  - apps/pragma/api/src/songs/spotify-lookup-pass.service.ts
  - apps/pragma/api/src/songs/spotify-lookup-pass.repository.ts
  - apps/pragma/api/src/songs/songs.service.ts
  - apps/pragma/api/src/songs/songs.repository.ts
next:
  kind: validate
---

# implementation-02

Slice 2 is done. No answer is needed from the operator.

## What the next slices inherit

- Slices 3 and 4 call `runSpotifyLookupPass({ firstSongIds, now, options })` from `songs/spotify-lookup-pass.service.ts`. No route calls it yet. It adds the four `spotify_lookup.*` fields to the wide event itself, so the caller does not.
- Its `songs` lists only the songs it stored an answer for in this run. Slice 4 reads the setlist's songs again after the pass. A setlist song with a searchable ISRC, no track and no date is one Spotify did not answer about.
- Slice 3 reads the credential through `readSpotifyCredentials`, re-exported by `songs.service.ts`. It answers null when none is configured and when the parameter store refuses. The second case also adds `spotify.failure` to the wide event.
- Slice 5 has to make the two Spotify addresses of `spotify.adapter.ts` come from the environment. They are still constants.
- Slice 8 writes the invariants. Their tests are in `spotify-lookup-pass.service.test.ts` and `songs.controller.test.ts`.

## Choices the plan did not spell out

- The pass stops at the first unanswered lookup, not only at a 429, because `SpotifyLookup` gives no reason for a missing answer. The three other lookups of that batch are still stored. The cost is that a song Spotify always fails on holds back the songs behind it. The songs of the setlist go first.
- The time budget also aborts the calls in flight, through one signal the pass hands to the adapter. Without it, one hanging call could outlive the 20 s of the API.
- Lookups that start together share one token request. Four at a time would otherwise ask for four tokens on a cold start.
- The date is also cleared when a save changes the ISRCs, or empties a stored Spotify track, and Spotify gives no new answer. The song edit form sends every field, so a form opened before the pass can write an empty track back. The date left behind would then say that Spotify lacks the song.
- The pass writes only on a song that still has no Spotify track, so it never replaces one a member named meanwhile.
- `songs.service.ts` re-exports `readSpotifyCredentials` and not `lookUpSpotifyTrack`, which no slice of the plan reads from there.

## Gates

- Core tests on the change, with coverage: 8 files, 242 tests passed, 100 % on the gated files.
- Back-end tests on the change: 60 files, 704 tests passed.
- Mutation: 202 of 202 killed.
- Typecheck, oxlint and oxfmt: clean. Knip printed configuration hints only.
- `grep -rn "resolveSpotifyTrackId" apps/pragma --include=*.ts` prints nothing.
