---
status: done
summary: A member creates or updates a setlist's Spotify playlist from its menu, opens it from the header, and sees which songs were left out and how the export ended.
artifacts:
  - apps/pragma/site/src/components/organisms/SetlistHeaderActions.tsx
  - apps/pragma/site/src/components/organisms/setlist-spotify-entry.core.ts
  - apps/pragma/site/src/components/organisms/SongsOffSpotifySheet.tsx
  - apps/pragma/site/src/components/molecules/SpotifyPlaylistLink.tsx
  - apps/pragma/site/src/components/molecules/Menu.tsx
  - apps/pragma/site/src/lib/queries/setlist-spotify-playlist.queries.ts
  - apps/pragma/site/src/lib/queries/offline-reading.queries.ts
  - apps/pragma/site/src/routes/setlists/SetlistEditorPage.tsx
  - apps/pragma/site/src/routes/setlists/setlist-notice.core.ts
  - apps/pragma/site/src/i18n/fr.json
  - apps/pragma/site/src/i18n/en.json
next:
  kind: validate
---

# implementation-07

Slice 7 is done. No answer is needed from the operator.

## Choices the plan did not spell out

- The app now reads the Spotify connection ahead with its other offline reads. The setlist page shows it, and `concert-without-network.test.tsx` refuses a page that asks for a read the phone does not hold.
- While an export is on its way, the menu entry is dimmed and cannot be tapped again. No text says it is running.
- Until the connection is read, the entry is dimmed with no hint.
- Each refusal code of the route has its own short line, as the plan's self-check asks. The spec only drew "up to date" and "Spotify refused". The added lines say no song is on Spotify, an export is already under way, Spotify is not connected, or its connection expired.
- The outcome line stays 5 seconds. "Copié !" keeps its 2 seconds and shows first when both are due.
- A refused export asks for the connection again, so the menu is dimmed as soon as Spotify ended it.
- The answer is also written to each song page already held and to the setlists of each session, beside the three caches the plan names.
- A setlist the phone kept from the previous build has no `spotifyPlaylist` field. The page reads it as not exported, and a test holds that.

## Limit

- The export waits behind entry changes still being sent, as the plan asks. If the phone is offline with such a change waiting, an export tapped then is sent once the network returns, if the app is still open. This is read from the code, not tried. With no change waiting, an offline tap is told that it needs the network.

## Gates

- Core tests on the change, with coverage: 150 files, 1314 tests passed. One assertion was then strengthened in `setlist-notice.core.test.ts`, which the mutation run executed again.
- Mutation: 322 of 322 killed.
- Typecheck, oxlint and oxfmt: clean.
- No back-end test ran, because no file of `api/` or `domain/` changed.
- On the running dev server at 375 x 553: the dimmed entry in both languages, the creation in English, the update entry in French, the entry dimmed during an export, the count and its sheet, and a real touch on the count. The fake held one public playlist of four tracks for the six songs of the set. The refusal line was seen with the export's answer replaced in the browser by a 502.
- The four screens that must fit did fit, with the setlist exported, in French.
- Not seen in the browser: a completed update, and another account replacing the first. Unit tests cover the menu entry for both.
