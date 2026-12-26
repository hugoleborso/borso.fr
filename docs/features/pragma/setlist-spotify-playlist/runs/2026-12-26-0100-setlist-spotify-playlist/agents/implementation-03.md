---
status: done
summary: A signed-in member can connect the band's Spotify account through a signed authorization flow, and the API can open that connection for an export.
artifacts:
  - apps/pragma/api/src/spotify/spotify.controller.ts
  - apps/pragma/api/src/spotify/spotify.service.ts
  - apps/pragma/api/src/spotify/spotify-access.service.ts
  - apps/pragma/api/src/spotify/spotify-account.adapter.ts
  - apps/pragma/api/src/spotify/spotify-state.utils.ts
  - apps/pragma/api/src/spotify/spotify.repository.ts
  - apps/pragma/api/src/spotify/spotify.environment.ts
  - apps/pragma/cdk/lib/stack.ts
  - apps/pragma/test/spotify-utils.ts
next:
  kind: validate
---

# implementation-03

Slice 3 is done. No answer is needed from the operator.

## What the next slices inherit

- Slice 4 calls `openConnectionAccess({ now, options })` from `spotify/spotify-access.service.ts`. It answers `open` with the account id and an access token, or one of the route's own refusals: `spotify-not-connected`, `spotify-connection-expired`, `spotify-refused`. It refreshes, rotates and marks a refused token itself. No route calls it yet. It reports nothing to Sentry, so the export reports `spotify-refused`.
- Slice 4 adds the four playlist calls and their `gone` arm to `spotify-account.adapter.ts`. They are not written here, because nothing would call them.
- Slice 4 adds `spotify` to the `setlists` row of `DERIVED_READ_ROOTS` with the import that needs it. The `songs` row has it already.
- Slice 4 watches the 20 s of the API. One call to an account may last 4 s and the lookup pass 10 s. A connection stays under 20 s (two calls and the pass). An export makes more calls than that, so the calls need a shared budget.
- `CreateAppOptions.spotify` carries the fetcher, the clock, the two states and the failure reporter. `test/spotify-utils.ts` holds the fake Spotify for back-end tests.
- Slice 5 sets `SPOTIFY_ACCOUNTS_ORIGIN`, `SPOTIFY_API_ORIGIN` and `SPOTIFY_REDIRECT_URI`. The connection reads them. `songs/spotify.adapter.ts` still holds its two addresses as constants.
- Slice 6 adds the `spotify` row to `query-read-roots.core.ts` with its query module, because the test refuses a row no module caches.

## Choices the plan did not spell out

- The authorize address carries `show_dialog=true`. Spotify's code flow page describes it as making the user approve again (read 2026-12-26). Without it, a member who taps "Changer" may be sent straight back with the same account (inferred).
- `POST /api/spotify/authorization` has a row in `UNKEPT_WRITES`. The plan said it needed none, and `kept-write-coverage.test.ts` refused the route without one.
- A return with no `state`, or with neither a code nor an error, goes back to the Band tab as failed. It is written on the wide event and not reported to Sentry. Every other failed return is reported, forged and expired states included, as the spec says.
- The held access token is tied to the refresh token that obtained it. A Lambda instance therefore drops it when another instance connects another account.
- A refresh that finds its token replaced starts once more from the stored one, then answers `spotify-refused`.

## Gates

- Core tests on the change, with coverage: 160 files, 1916 tests passed, 100 % on the gated files.
- Back-end tests on the change: 726 of 727 passed. The one failure was the missing `UNKEPT_WRITES` row. After that fix, the folders `spotify`, `idempotent-writes` and `realtime` passed (6 files, 95 tests). The whole changed set was not run again.
- Mutation: 401 of 401 killed.
- Typecheck, oxlint and oxfmt: clean. Knip printed configuration hints only.
- No real Spotify account was used. The flow is proven against a fake only.
