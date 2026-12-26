---
status: open
found-in: 'claude/happy-hamilton-ysc8kj'
right: 'AWS write on SSM Parameter Store in eu-west-3, and the Spotify developer dashboard of the account that owns the pragma app'
---

# pragma Spotify credentials

pragma reads its Spotify client id and secret from one SSM parameter,
`/pragma/spotify-credentials`. The parameter does not exist: `aws ssm
describe-parameters` returned nothing under `/pragma` (measured 2026-12-26).
Until it does, no song gains a Spotify track, and the "Spotify" line of the
Band tab reads "Indisponible". Every stage reads the same parameter, so one
write covers production and the previews
(`docs/knowledge/spotify-credentials-for-pragma.md`).

The Spotify app exists. Its client id is `0646da0231be4747bac157e389861d07`,
which is public. The client secret is on the app's page of the Spotify
dashboard and goes nowhere but the parameter.

1. In the AWS console, switch the region to Europe (Paris), `eu-west-3`.
2. Open Systems Manager, then Parameter Store, then *Create parameter*.
3. Name: `/pragma/spotify-credentials`.
4. Tier: Standard. Type: SecureString, with the default key.
5. Value: `<client id>:<client secret>`, the two joined by one colon, with no
   space and no line break.
6. Create the parameter.
7. In the Spotify dashboard, open the app's settings and add the redirect URI
   `https://pragma-music.fr/api/spotify/callback`. The one registered today,
   `https://pragma.borso.fr/api/spotify/callback`, names the legacy host, which
   production answers with a redirect to `pragma-music.fr`
   (`apps/pragma/cdk/lib/constructs/production-domain.ts`). Spotify compares the
   address exactly, so the legacy one can be removed.

No deploy is needed. A warm Lambda picks the parameter up when it is recycled.

## Done when

`aws ssm describe-parameters --region eu-west-3 --parameter-filters
"Key=Name,Values=/pragma/spotify-credentials"` lists one parameter of type
`SecureString`.

Once the playlist feature is deployed and the account connected from the Band
tab, `APP=pragma scripts/db-read.sh "SELECT count(spotify_track_id) FROM song"`
answers near 128, the count the ISRC search resolved on 2026-12-26 (measured).
