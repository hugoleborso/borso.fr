---
summary: 'pragma''s Spotify credential lives in one SSM parameter every stage reads, the account connects on production only, and an empty `spotify_checked_at` means Spotify never answered about a song.'
triggers:
  paths:
    - 'apps/pragma/api/src/songs/spotify*.ts'
    - 'apps/pragma/api/src/spotify/**'
  commands:
    - 'open\.spotify\.com|api\.spotify\.com'
---

# Spotify credentials for pragma

pragma uses one Spotify application in two ways. As itself, it finds a song's
Spotify track from the ISRC Deezer returned
([ADR-2026-09-15T2023](../adr/2026-09-15T2023-spotify-track-ids-resolved-by-isrc-at-link-time.md)).
For the band's account, it writes the playlist of a setlist, with an approval a
member gives from the Band tab
([ADR-2026-12-26T0054](../adr/2026-12-26T0054-pragma-connects-spotify-with-the-authorization-code-flow.md)).
Both need the client id and secret. This page is how they are created and where
they go.

## Tell a missing credential from a missing song

- `song.spotify_checked_at` is the date Spotify answered about the song. A date
  with no `spotify_track_id` means Spotify does not carry it. No date and no
  track means Spotify has not answered about the song as it is now, or the song
  has no ISRC to ask with.
- On production, the "Spotify" row of the Band tab reads "Indisponible" when
  the credential is missing. A preview always reads so, because Spotify knows no
  preview address, so the row says nothing about the credential there.

A song still saves without the credential, and its Spotify entry in the listen
dialog opens a search.

## 1. Create the Spotify application

1. Sign in at <https://developer.spotify.com/dashboard> with the band's account.
   It needs Spotify Premium, and only its owner and five users he lists can
   connect ([access tiers](https://developer.spotify.com/documentation/web-api/concepts/access-tiers),
   read 2026-12-26).
2. *Create app*. The name and description are free text. The redirect URI is
   `https://pragma-music.fr/api/spotify/callback`. Spotify compares it exactly
   with the `SPOTIFY_REDIRECT_URI` that `apps/pragma/cdk/lib/stack.ts` sets on
   production, so any other host or path ends the connection at Spotify.
3. In the app's settings, copy the **Client ID** and reveal the **Client
   secret**.

## 2. Write the parameter

One parameter holds both halves, `<client id>:<client secret>`, because the
client id is not itself a secret and splitting them into two parameters would
double the reads for no gain. The adapter splits on the **first** colon, so a
secret containing a colon survives.

```bash
aws ssm put-parameter \
  --name /pragma/spotify-credentials \
  --type SecureString \
  --value "<client-id>:<client-secret>" \
  --region eu-west-3 \
  --overwrite
```

The name is not per-stage: every stage of pragma reads
`/pragma/spotify-credentials`, because the Spotify application is one
application and a preview asking about an ISRC is the same question production
asks. Writing the parameter once therefore covers prod and every preview.

The parameter name the Lambda looks for arrives as the
`SPOTIFY_CREDENTIALS_PARAMETER` environment variable, set by
`apps/pragma/cdk/lib/stack.ts`. The value never enters the CloudFormation
template; only the name does.

### The registered redirect URI cannot be read signed out

Only the dashboard shows which redirect URIs an application holds. Measured by
the shipping session of PR #588 on 2026-12-26: `GET https://accounts.spotify.com/authorize` with the client id
answered the same 303 to the sign-in page for a registered address, an
unregistered one and a malformed one. So a session cannot tell whether the
operator registered an address. Ask him once what the dashboard lists, and never
tell him to add one on the strength of that request.

## 3. Rotating

`put-parameter --overwrite` with the new value. No deploy, no CDK change. A warm
Lambda keeps the old credential until it is recycled. The secret also refreshes
the connected account's token, so an export can answer `spotify-refused` until
then (inferred from the code). Whether Spotify keeps an approval given under the
old secret is unknown. If it does not, a member reconnects from the Band tab.

## Running it locally

`pnpm dev` and `scripts/dev-server.sh start pragma` use a fake Spotify and need
no credential (`apps/pragma/api/src/main.dev.ts`). `SPOTIFY_CREDENTIALS` replaces
the fake, and wins over the parameter:

- `SPOTIFY_CREDENTIALS="<client-id>:<client-secret>" pnpm dev` asks the real
  Spotify about ISRCs. The Band row reads "Indisponible", because no return
  address is set.
- `SPOTIFY_CREDENTIALS= pnpm dev` runs with no credential at all.

## What to expect of the coverage

Deezer and Spotify do not carry identical catalogues. On 2026-12-26, Spotify
found 128 of the 132 production songs that had an ISRC (measured).

Existing songs need no script. A bounded pass asks Spotify about each song it
never answered about, at the end of a connection and at the start of every
playlist export. It never asks twice about a song Spotify answered about. A save
that sends the song's ISRC and no Spotify track asks again, so picking the song
again in the Deezer search does. A member can also paste the track's
`open.spotify.com/track/<id>` address in the song's listening links, and the
export uses it.
