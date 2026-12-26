---
status: done
summary: The Band tab ends with a Spotify row that shows the connected account and lets a member connect, change or reconnect it.
artifacts:
  - apps/pragma/site/src/components/organisms/BandSpotifyRow.tsx
  - apps/pragma/site/src/components/organisms/band-spotify-row.core.ts
  - apps/pragma/site/src/lib/queries/spotify.queries.ts
  - apps/pragma/site/src/routes/band/BandPage.tsx
  - apps/pragma/site/src/i18n/fr.json
  - apps/pragma/site/src/i18n/en.json
next:
  kind: validate
---

# implementation-06

Slice 6 is done. No answer is needed from the operator.

## For slice 7

- `useSpotifyConnection` in `site/src/lib/queries/spotify.queries.ts` is the read the setlist menu needs. It asks again on every visit, because a member comes back from Spotify with a page load and the kept answer would still read "Connecter".
- `one-missing-read.test-utils.ts` already answers `/api/spotify/connection`, as a connected account.
- `screens-fit.test.tsx` refuses `truncate` on a name. A long account name wraps.

## Choices the plan did not spell out

- The Band menu was tightened on short screens only (under 38 rem high). With the ninth row it measured 643 px in a 553 px window. It now measures 553 in 553, and each row, its rule included, stays 44 px high. Taller screens keep their spacing. The page title sits closer to the top edge on the short screens.
- Until the connection is read, or when the read fails, the row shows "Spotify" alone and is not a button.
- An account Spotify gives no name for shows "Changer" alone.
- A refused or offline tap on "Connecter" is told by the notice every failed change of the app already uses. No text was added for it.

## Gates

- Core tests on the change, with coverage: 184 files, 1689 tests passed. One test was then added to `BandPage.test.tsx`, and that file passed again.
- Mutation: 75 of 75 killed.
- Typecheck, oxlint and oxfmt: clean.
- No back-end test ran, because no file of `api/` or `domain/` changed.
- On the running dev server at 375 x 553: the four states, the tap that reaches the fake approval page, and the return as another account, which the row then named. The four states were read in English, and the expired one in French too. The six covered screens were shot in French, and no fitting screen scrolls.
