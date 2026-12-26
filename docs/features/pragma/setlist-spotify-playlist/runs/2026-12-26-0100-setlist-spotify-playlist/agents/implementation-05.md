---
status: done
summary: The dev server and the test seed serve a fake Spotify, so a member's connection and export run locally with no network beyond localhost.
artifacts:
  - apps/pragma/api/src/__test/fake-spotify.controller.ts
  - apps/pragma/api/src/__test/fake-spotify.service.ts
  - apps/pragma/api/src/__test/fake-spotify.core.ts
  - apps/pragma/api/src/__test/fake-spotify.schema.ts
  - apps/pragma/api/src/__test/fake-spotify.controller.test.ts
  - apps/pragma/api/src/__test/test-seed-spotify.core.ts
  - apps/pragma/api/src/main.dev.ts
  - apps/pragma/api/src/songs/spotify.adapter.ts
  - apps/pragma/api/src/spotify/spotify-authorization.core.ts
next:
  kind: validate
---

# implementation-05

Slice 5 is done. No answer is needed from the operator.

## How to drive the fake

- `scripts/dev-server.sh start pragma` uses it by default. The approval page offers "Approve as Hugo B.", "Approve as Léa M." and "Decline", so a change of account can be walked too.
- `POST /api/__test/spotify/connection` with `{"status":"none"}`, `"connected"` or `"expired"` sets the Band row. Reload the page after it.
- The fourth state, `unavailable`, has no such call. Start the server with an empty credential, `SPOTIFY_CREDENTIALS= scripts/dev-server.sh start pragma`.
- `GET /api/__test/spotify/playlists` lists the playlists the fake holds, with their name and their tracks in order.
- The playlists live in memory. A restart of the API forgets them, and the next update meets the 404 that creates a new one. A save of an API file restarts it.
- The seeded set "Set principal" holds three songs the fake finds, Afterglow which it lacks, Runaway Sun with no ISRC and Last Call with a pasted track address. An export therefore leaves two songs out.

## Choices the plan did not spell out

- The seed never asks Spotify about its songs. A preview holds the real credential, so its seed would have sent invented ISRCs to Spotify. The seeded songs start as never asked, and the connection's pass asks about them.
- The approval page only returns to the address in `SPOTIFY_REDIRECT_URI`, as Spotify does. A preview has none, so the page there refuses every request and cannot send a visitor elsewhere.
- `songs/spotify.adapter.ts` now reads the two Spotify origins from the environment, and the authorize address keeps the path of its origin. Without a variable both stay Spotify's own addresses.
- The fake refuses more than 100 tracks per call, a malformed track address, an unknown token and the playlist of another account.

## Limits

- The fake has no switch for the 502 `spotify-refused`. A validator who needs that line must intercept the export's answer in the browser.
- The fake proves what the adapters send, not how Spotify behaves. The spec's unverified points stay unverified.

## Gates

- Core tests on the change, with coverage: 10 files, 230 tests passed, 100 % on the gated files. The tests of `api/src/__test` ran again after the last edits, 89 passed.
- Back-end tests on the change: 749 of 752 passed. The three failures were the new approval route, left half edited. After the fix, the folders `__test` and `spotify` passed (4 files, 42 tests). The whole changed set was not run again.
- Mutation: 227 of 227 killed.
- Typecheck, oxlint and oxfmt: clean.
- On the running dev server, a script signed in, connected, exported and updated one playlist, then read each of the four connection states. No page was looked at, because no screen of the feature exists yet.
