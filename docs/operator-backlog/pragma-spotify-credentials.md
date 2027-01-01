---
status: done
closed: 2026-12-26
found-in: '#588'
right: 'the Spotify developer dashboard of the account that owns the pragma app'
---

# pragma Spotify return address

One step is left: register `https://pragma-music.fr/api/spotify/callback` as a
redirect URI of the pragma app at Spotify. Until then, a member who taps
"Connecter" on the Band tab cannot come back to pragma with an approval, so no
setlist can be exported.

1. Open the app in the [Spotify dashboard](https://developer.spotify.com/dashboard).
   Its client id is `0646da0231be4747bac157e389861d07`, which is public.
2. In its settings, add the redirect URI
   `https://pragma-music.fr/api/spotify/callback` and save.

The operator registered `https://pragma.borso.fr/api/spotify/callback` before.
It names the legacy host, which production answers with a redirect to
`pragma-music.fr` (`apps/pragma/cdk/lib/constructs/production-domain.ts`).
Spotify compares the address exactly, so the legacy one can be removed.

The client id and secret need nothing more. The parameter
`/pragma/spotify-credentials` is a `SecureString` in `eu-west-3` since
2026-12-26 (measured that day with `aws ssm describe-parameters`).

## Done when

The playlist feature is deployed, and the "Spotify" row of the Band tab on
`https://pragma-music.fr` names the account a member just connected.

`APP=pragma scripts/db-read.sh <mark> "SELECT count(spotify_track_id) FROM song"` then
answers near 128, the count the ISRC search resolved on 2026-12-26 (measured).
A lower count can mean the first pass met its time budget. The next export asks
about the songs left.

## Evidence

The operator registered the address. A production read on 2026-12-26 returned
`{"exported":"1"}` for the setlists whose `spotify_playlist_exported_at` is set,
and an export only ends once Spotify has sent a member back to that address.
