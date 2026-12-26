# A member turns a setlist into a Spotify playlist the band listens to in order

## Perspectives confronted

- [x] **Client / business**: the operator chose Spotify, one account for the whole band, public playlists followed by link, and no write to Deezer (2026-12-26).
- [x] **Product**: the operator answered how an exported setlist changes (one playlist, updated on a tap), what a song Spotify lacks does (left out, and said), and asked for the existing songs to get their Spotify id (2026-12-26).
- [x] **Tech-lead**: the operator handed every technical point to the session (2026-12-26). It took this pass: one band-level record, an authorization-code flow, three ADRs below.
- [x] **Developer**: same hand-over (2026-12-26). Every rule below is a pure function with a unit test, a controller test against a fake Spotify, or a row the visual validator walks.
- [x] **Designer**: the operator placed the three surfaces (2026-12-26): the setlist header menu beside "Copier l'ordre", a "Spotify" line on the Band tab, a short line under the setlist title.

## Why

The band rehearses a set by listening to it in order. Today a member rebuilds each setlist by hand in a music app. pragma already knows the order and which recording each song is.

- **Output metric:** members listen to the set before a practice or a concert. Not measurable in the app. The operator observes it.
- **Input metrics:** a setlist with a playlist (`spotify_playlist_id` set, read with `scripts/db-read.sh`), and `spotify_playlist.missing_count` in the export's wide event.
- **Gemba (measured 2026-12-26):** production holds 139 songs, 132 with a Deezer track and an ISRC, and none with a `spotify_track_id`. The cause is that the SSM parameter `/pragma/spotify-credentials` does not exist, so `spotify.adapter.ts` never resolved one. With a real token, the ISRC search found 128 of the 132. The four it missed are Never Gonna Give You Up, Disparate Youth, Love Is Gone and Jingle Bell Rock. 87 songs sit in at least one setlist. Of those, 80 resolve, 1 does not and 6 have no ISRC. The largest setlist holds 30 songs, and none is of the `audience_choice` kind.

## Result

No Design canvas. Step 9 asks for one when a feature is mostly front end. This one adds a menu entry, a line and a notice to screens that exist, and the work is in the API.

Setlist header menu, 375 px, after "Copier l'ordre":

```
 not connected              connected, no playlist       exported
 ┌──────────────────────┐   ┌───────────────────────┐   ┌────────────────────────┐
 │ ⧉ Copier l'ordre     │   │ ⧉ Copier l'ordre      │   │ ⧉ Copier l'ordre       │
 │ ♫ Playlist Spotify   │   │ ♫ Créer la playlist   │   │ ♫ Mettre à jour la     │
 │   Groupe › Spotify   │   │ ✎ Renommer            │   │   playlist             │
 │ ✎ Renommer           │   └───────────────────────┘   │ ✎ Renommer             │
 └──────────────────────┘                               └────────────────────────┘
   dimmed, not tappable
```

In all three states `♫` is the Spotify logo in its brand colour, in place of a menu icon. Wherever a setlist screen names Spotify, the logo sits before the words (operator, 2026-12-26, after the first release showed a music note).

In the setlist header, once exported, an icon button with no visible text (the Spotify glyph, accessible name "Playlist Spotify") sits beside the menu button. It opens the playlist on Spotify, where a member follows or shares it. Under the title of the "Morceaux" tab, and of no other tab, a count shows only when a song is left out, and a tap on it opens a list of the titles left out:

```
 ‹ Setlists   Concert du 12 janvier     ♫  ⋯
 24 morceaux · 1 h 32
 ♫ 2 absents de Spotify ›
```

The `♫` before the count is the Spotify logo too.

Band tab, last row of the menu:

```
 ♫ Spotify                      Connecter ›     nothing connected
 ♫ Spotify            Hugo B.     Changer ›     connected
 ♫ Spotify             Expiré  Reconnecter ›    180 days passed, or Spotify refused the token
 ♫ Spotify                    Indisponible      no credential parameter, dimmed
```

After a tap on create or update, the line that already says "Copié !" says the playlist is up to date, or that Spotify refused. Every text exists in `fr` and `en`.

Audience: signed-in members use the three surfaces. The playlist itself is public on Spotify, by the operator's choice.

## Use cases / edge cases

Happy path:
1. A member opens the Band tab and taps "Connecter". Spotify asks to approve, and the browser returns to the Band tab, which shows the account name.
2. The connection asks Spotify for every song that has an ISRC and was never asked. Each song keeps the track id, or the date Spotify answered that it has none.
3. On a setlist, the member taps "Créer la playlist". The band's account gains a public playlist named as the setlist, with its songs in order.
4. The member reorders the setlist and taps "Mettre à jour la playlist". The same playlist takes the new order and the new name.

Edge cases:
- Breaks are skipped. A song twice in the setlist is twice in the playlist.
- A song with no resolved track whose listening links hold a Spotify track address exports that track. The resolved id wins when both exist. No production song holds such a link today (measured 2026-12-26).
- A song with no Spotify track is left out and the others keep their order. The line under the title counts the songs Spotify was asked about and lacks, and the songs with no ISRC.
- An `audience_choice` setlist offers the same entry. It is a list of songs in an order like any other, and a kind test would be code for a case production does not hold (measured, 0 setlists).
- Another Spotify account replaces the connected one. Playlists of the first account stay there untouched. Each setlist remembers which account holds its playlist, so its entry reads "Créer" again, and connecting the first account back finds its playlists.
- Two members export one setlist at the same moment. One creates the playlist. The other is answered `export-in-progress`.
- The playlist was removed in Spotify. An update that Spotify answers 404 creates a new one in the same request (Spotify's answer here is unverified).
- A preview is never connected, because `spotify_connection` is not copied to it and Spotify knows no preview address. Its menu shows the dimmed entry.

Error cases:
- No connection, or an expired one: 409, and the menu already shows the dimmed entry.
- No song of the setlist is on Spotify: 409 `no-song-on-spotify`, and no empty playlist is created.
- Spotify does not answer about one of the setlist's songs, answers 429 or refuses a call: 502 `spotify-refused`, and nothing changes in pragma.
- The member declines at Spotify, or the `state` is forged or older than ten minutes: back on the Band tab, nothing stored.
- Offline: the export is not kept for later. It needs the network now.

## Questions, Options and Decisions

| Question | Options | Decision (date) |
| --- | --- | --- |
| Destination | Spotify, one band account · one connection per member · Deezer | Spotify, the operator's Premium account for the whole band, public playlists (operator, 2026-12-26) |
| When an exported setlist changes | automatic sync · new playlist per export · update on a tap | One playlist per setlist, updated on a tap, nothing sent without one (operator, 2026-12-26) |
| A song Spotify lacks | refuse the export · export without it | Export without it, count it under the title, a tap lists which (operator, 2026-12-26) |
| Which icon the menu entry and the count carry | a music note · the Spotify logo | The Spotify logo wherever a setlist names Spotify, as the Band row and the playlist button already show it (operator, 2026-12-26) |
| Where the account is connected | Account page · Band tab | A "Spotify" line on the Band tab, and a dimmed menu entry that points to it (operator, 2026-12-26) |
| Where a member finds the playlist's address to open or share it | a menu entry "Ouvrir la playlist" · a link under the title · shown once after each export | An icon button in the header of every exported setlist, beside the menu button, with no visible text. The operator first chose a line under the title, then corrected it to an icon button (operator, 2026-12-26) |
| The songs the ISRC does not find, and the songs with no ISRC (7 of the 87 in setlists, measured) | they stay out · a Spotify track address pasted in the song's existing links is used · a search by title and artist | The pasted address. A song with no resolved track and a `spotify` link of the form `open.spotify.com/track/<id>` exports that track. No new field, and no title search, which can pick a cover (operator, 2026-12-26) |
| Where the refresh token lives | SSM parameter the Lambda rewrites · Secrets Manager · a table | A one-row table, `spotify_connection`, added to `SECRET_TABLES_BLOCKED_ON_PREVIEW`, so no preview and no reader role sees it. `vapid_key_pair` and `calendar_feed` hold secrets the same way. SSM would give the API a write right on parameters (2026-12-26, ADR below) |
| Where Spotify sends the browser back | a site route that posts the code · an API route | `GET /api/spotify/callback`, public. The session cookie is `SameSite=Strict` (`account-handling.adapter.ts`), so it is absent on a return from Spotify. The `state` carries the member, signed with the `app_config` HMAC key as `realtime-ticket.utils.ts` signs a ticket (2026-12-26, ADR below) |
| Who may connect | any member · the operator only | Any signed-in member. pragma has no roles. Spotify itself only accepts the app owner and five users he lists |
| How existing songs get their id | a one-off script · a route someone calls · at connection and at export | One bounded pass, run at the end of a connection and at the start of every export. No operator step. A script needs production write, which no session holds (2026-12-26) |
| "Not on Spotify" against "not yet asked" | one nullable id · id plus the date of the answer | `song.spotify_checked_at`. The pass asks only songs never asked. A failed call leaves it empty, so a missing credential no longer looks like a missing song |
| Rate limit | retry in the request · stop | Four lookups at a time, stop at the first 429 or at a time budget under the API's 20 s. Spotify publishes no number. 40 lookups, four at a time, all answered 200 in 2.8 s from this sandbox (measured 2026-12-26) |
| Assistant tool | a tool for the export · none | None. Nothing goes to Spotify without a tap, and the connection is a credential. Both get a `TOOL_EXCLUSIONS` entry with that reason |
| More than 100 songs | refuse · chunk | `PUT` the first 100, `POST` the rest by 100. Two updates of such a setlist at once can interleave. Accepted, the largest holds 30 |
| Has the setlist changed since the export | track it · do not | Not tracked. The entry always reads "Mettre à jour" |

**Out of scope:** writing to Deezer. Deezer closed new developer applications (community reports of August and September 2026), and a member copies the playlist with Deezer's own "Transfer your favourites". Also out: disconnecting without replacing, deleting a playlist with its setlist, a playlist cover or description, private playlists, one connection per member.

**Spotify facts**, read on developer.spotify.com on 2026-12-26:

- Create is `POST /v1/me/playlists`, `public` defaults to true. Items are `/v1/playlists/{id}/items`, and `PUT` replaces them, 100 at most per request, as `POST` adds 100 at most ([migration guide](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide), [create](https://developer.spotify.com/documentation/web-api/reference/create-playlist), [replace](https://developer.spotify.com/documentation/web-api/reference/reorder-or-replace-playlists-items), [add](https://developer.spotify.com/documentation/web-api/reference/add-items-to-playlist)).
- The scopes are `playlist-modify-public` and `playlist-modify-private`. No scope is named `playlist-modify` ([scopes](https://developer.spotify.com/documentation/web-api/concepts/scopes)).
- A refresh token lasts 180 days from the authorization, and refreshing does not extend it. A refresh sometimes returns a new one, and the old one then stops working ([refreshing tokens](https://developer.spotify.com/documentation/web-api/tutorials/refreshing-tokens)).
- `redirect_uri` must match a registered address exactly, and `state` is checked on return ([code flow](https://developer.spotify.com/documentation/web-api/tutorials/code-flow), [redirect URIs](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri)).
- A Personal app serves its owner, who needs Premium, and five users he lists ([access tiers](https://developer.spotify.com/documentation/web-api/concepts/access-tiers)). No limit is published, and a 429 carries `Retry-After` ([rate limits](https://developer.spotify.com/documentation/web-api/concepts/rate-limits)).
- `GET /v1/me` returns `display_name` and `account_id` ([profile](https://developer.spotify.com/documentation/web-api/reference/get-current-users-profile)).
- Unverified, because no call ran as a user: that `PUT` takes `uris` in a JSON body, what an update of a removed playlist answers, and that a playlist created public is followable by its link with no further step.

**Redirect address.** The operator registered `https://pragma.borso.fr/api/spotify/callback`. Production serves the API on `https://pragma-music.fr` and answers the legacy host with a redirect (`production-domain.ts`, `OAUTH_ISSUER` in `stack.ts`). The address to register is `https://pragma-music.fr/api/spotify/callback`. It is a step of `docs/operator-backlog/pragma-spotify-credentials.md`.

## Architectural choices

| ADR | Decision | What it constrains downstream |
|---|---|---|
| [ADR-2026-12-26T0053](../../../../adr/2026-12-26T0053-pragma-keeps-the-band-spotify-refresh-token-in-a-blocked-table.md) | A third party's user refresh token is stored in `spotify_connection`, plain, in a table no preview and no reader role can read | The stack's blocked-table list, the wide event (no token, no code, no account name), the rotation write |
| [ADR-2026-12-26T0054](../../../../adr/2026-12-26T0054-pragma-connects-spotify-with-the-authorization-code-flow.md) | An app that only used client credentials gains a user flow with a public callback and a signed `state` | One more public route, the redirect address registered at Spotify, the scope `playlist-modify-public` alone |
| [ADR-2026-09-15T2023](../../../../adr/2026-09-15T2023-spotify-track-ids-resolved-by-isrc-at-link-time.md), revision of 2026-12-26 | Spotify ids are also resolved after link time, and the answer is dated | Drops "one Spotify call per song ever" and "there is no backfill" |

No new dependency. The adapter calls Spotify with `fetch`.

## Changes

### Types / domain model

```ts
type SpotifyConnectionStatus = 'unavailable' | 'none' | 'connected' | 'expired';
// GET /api/spotify/connection -> 200. The Band line shows "Connecter" for 'none'.
interface SpotifyConnectionView {
  status: SpotifyConnectionStatus;
  accountId: string | null;    // Spotify account_id, else id
  accountName: string | null;  // Spotify display_name
}
// POST /api/spotify/authorization, no body -> 200 { authorizeUrl: string } · 409 { error: 'spotify-unavailable' }
// GET  /api/spotify/callback?code&state | ?error&state -> 302 <site>/band?spotify=connected|declined|failed
// state = base64url(memberId, expiresAt, nonce) + '.' + HMAC-SHA256 of it

interface SetlistSpotifyPlaylist { id: string; accountId: string; exportedAt: string }
// every setlist read gains spotifyPlaylist: SetlistSpotifyPlaylist | null
// PUT /api/setlists/:id/spotify-playlist  body { name: string }  (the name the app shows for a setlist with none; the playlist takes the stored name when there is one)
//   -> 200 { setlist: Setlist; songs: { id: string; spotifyTrackId: string | null; spotifyCheckedAt: string }[] }
//   -> 404 setlist-not-found · 502 spotify-refused
//   -> 409 spotify-not-connected | spotify-connection-expired | export-in-progress | no-song-on-spotify
// every song read gains spotifyCheckedAt: string | null

type SpotifyLookup = { kind: 'found'; trackId: string } | { kind: 'absent' } | { kind: 'unanswered' };
```

`expired` is `refused_at` set, or 180 days since `authorized_at`. The songs left out are a pure rule in `domain/`, read by the API and the site.

### Database changes

```sql
CREATE TABLE IF NOT EXISTS "spotify_connection" (
  "id" integer PRIMARY KEY,                       -- always 1
  "account_id" text NOT NULL,
  "account_name" text,
  "refresh_token" text NOT NULL,
  "authorized_at" timestamp with time zone NOT NULL,
  "refused_at" timestamp with time zone           -- a refresh answered invalid_grant
);
ALTER TABLE "setlist_sheet" ADD COLUMN IF NOT EXISTS "spotify_playlist_id" text;
ALTER TABLE "setlist_sheet" ADD COLUMN IF NOT EXISTS "spotify_playlist_account_id" text;
ALTER TABLE "setlist_sheet" ADD COLUMN IF NOT EXISTS "spotify_playlist_exported_at" timestamp with time zone;
ALTER TABLE "setlist_sheet" ADD COLUMN IF NOT EXISTS "spotify_playlist_claimed_at" timestamp with time zone;
ALTER TABLE "song" ADD COLUMN IF NOT EXISTS "spotify_checked_at" timestamp with time zone;
```

"One playlist per setlist" is held by the write's own `WHERE`, as standard 04 asks. The export first sets `spotify_playlist_claimed_at` where the setlist has no playlist of the connected account and no claim younger than the API timeout. No row back is `export-in-progress`. A rotated refresh token is written `WHERE refresh_token = <the one used>`, and the loser reads the row again.

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| spotify_connection | own record, one row for the whole band | the "Spotify" line of the Band tab only | its own band-level record, connected and changed from the Band tab, 2026-12-26 |

### Files to change

Indicative. `/technical-conception` confirms each against `scripts/blueprint.sh show <layer>`.

```
apps/pragma/api/src/spotify/                               // NEW slice: schema, repository, service, controller,
                                                           //   spotify-account.adapter.ts (token, me, playlists),
                                                           //   authorization and playlist .core.ts, INVARIANTS.md
apps/pragma/api/src/database/migrations/0041_*.sql         // NEW
apps/pragma/api/src/songs/spotify.adapter.ts, .core.ts     // UPDATE: answer found, absent or unanswered
apps/pragma/api/src/songs/songs.service.ts, .schema.ts     // UPDATE: spotify_checked_at, the bounded pass
apps/pragma/api/src/setlists/                              // UPDATE: the export route, the claim, the read shape
apps/pragma/api/src/app.ts                                 // UPDATE: mount /api/spotify
apps/pragma/api/src/mcp/tool-coverage.core.ts              // UPDATE: two exclusions
apps/pragma/api/src/__test/                                // UPDATE: a fake Spotify served by the test seed
apps/pragma/domain/                                        // NEW songs-off-spotify rule; UPDATE kept-write.core.ts
apps/pragma/cdk/lib/stack.ts                               // UPDATE: block spotify_connection on previews
apps/pragma/site/src/components/molecules/Menu.tsx         // UPDATE: a dimmed entry with a hint
apps/pragma/site/src/components/organisms/SetlistHeaderActions.tsx, routes/setlists/SetlistEditorPage.tsx
apps/pragma/site/src/routes/band/BandPage.tsx              // UPDATE: the Spotify line
apps/pragma/site/src/i18n/fr.json, en.json
apps/pragma/VOCABULARY.md                                  // "Spotify connection", "Setlist playlist"
apps/pragma/api/src/setlists/INVARIANTS.md, songs/INVARIANTS.md
docs/knowledge/spotify-credentials-for-pragma.md           // UPDATE: the redirect address is used, a backfill exists
docs/operator-backlog/pragma-spotify-credentials.md        // NEW
```

Invariants to add, each with its test: a setlist keeps one playlist when two exports race, a song Spotify answered about is not asked again by the pass, a save that changes a song's Deezer track clears `spotify_checked_at` with the old Spotify id, and the token never appears in an answer or a wide event.

### Test strategy

No test reaches Spotify as a user. This sandbox can only mint a client-credentials token, and a preview's address is not registered at Spotify.

- **Unit, at 100 %:** the `state` (signed, expired, forged, another member's), the authorize address, the status from the two dates, the track list (breaks skipped, songs left out, chunks of 100), the songs-off-Spotify rule, the three-way lookup.
- **Controller tests with an injected fetcher,** as `spotify.adapter.test.ts` already does: connect, change account, decline, each refusal above, the race on one setlist, a rotated and a kept refresh token, `invalid_grant`, a 429 in the pass.
- **Visual validation** on `scripts/dev-server.sh start pragma`, where the test seed serves a fake Spotify the adapter is pointed at by environment: each happy-path step, the dimmed entry, the line under the title and its list, the four states of the Band line, all at 375 px with no scroll on the Band tab. It drives the input metrics only.
- **Technical validation** on the diff, against each row of the decisions table.
- **Post-deploy smoke, not a gate:** the operator's first real connection and export. The session then reads the wide events and `SELECT count(spotify_track_id) FROM song`, which should be near 128 (measured). Whether the return from Spotify lands inside the installed app on an iPhone is a guess. A browser tab works if it does not.

## Production strategy

### Analytics

**Input metrics**, in the one wide event of each request: `spotify_connection.status` and `.account_changed`, `setlist.id`, `spotify_playlist.action` (`created` or `updated`), `.track_count`, `.missing_count`, `spotify_lookup.asked`, `.found`, `.absent`, `.unanswered`, and `spotify.calls`, `.duration_ms`, `.failures`, `.status_code` from `measureOutboundCall`. Ids, figures and enumerated words only. The token, the code, the `state`, the account name and the playlist name stay out.

**Output metric:** the operator asks the band whether they listen to the playlists. Out of band, no gate.

### Zero-defect strategy

- `spotify-refused` and a failed callback report a tagged failure to Sentry at each occurrence. Five people use this, so one is worth reading and no threshold applies.
- `spotify-connection-expired` is expected every 180 days and is not reported. The Band line says it.
- `spotify_lookup.unanswered` above zero on two exports in a row means the credential or the quota, read in the wide events.
