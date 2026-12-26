# Invariants of pragma, in `api/src/spotify`

The rules the terms of [the vocabulary](../../../VOCABULARY.md) hold in this folder,
and the test that holds each one. A `Held by` file name sits in this folder, and a path
is relative to `apps/pragma/`.

## Spotify connection

- Connecting the account never puts its token in an answer or a wide event.
Held by: `spotify.controller.test.ts` › writes the decision on the wide event, and no secret, name or state there or in an answer
- Exporting a setlist never puts the account's token in the answer or the wide
  event.
Held by: `api/src/setlists/setlist-spotify-playlist.controller.test.ts` › asks about the songs never asked, leaves out the ones Spotify lacks, and answers the dates
