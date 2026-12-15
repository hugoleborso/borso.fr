---
summary: 'Last Loop Lépin has a Google OAuth client only in prod. Locally the button renders only with `/api/auth/config` mocked by `network route` before the first load, its label and popup are checked only after the prod deploy, and a unit test stubs the certificate fetch on `OAuth2Client`, because `vi.spyOn(globalThis, ''fetch'')` never sees it.'
triggers:
  paths:
    - 'apps/last-loop-lepin/site/src/**/GoogleSignIn*'
    - 'apps/last-loop-lepin/api/src/auth/**'
    - 'apps/*/api/src/**/*google*.test.ts'
  output:
    - 'googleClientId'
    - 'GOOGLE_CLIENT_ID'
    - 'www\.googleapis\.com/oauth2'
---

# Last Loop Lépin Google sign-in runs only in prod

The Google OAuth client id sits only under `googleClientId:prod` in
`apps/last-loop-lepin/cdk.json` (`docs/operator-backlog/last-loop-lepin-google-oauth-client.md`).
The dev server and every preview run without it and sign in through the
test form.

On 2026-12-12 the visual validation measured three consequences on the dev
server. Google draws the button from a fake client id and renders `Continue
with Google` even with `hl=fr`. A cancelled popup never calls back. The API
answers "not configured" before it checks a token, so a refused token cannot
be produced.

The token check itself is held by the API's unit tests. What stays open is the
button's label and the popup flow, which only the prod deploy shows.

## Showing the button on the dev server

`GOOGLE_CLIENT_ID` is unset under `pnpm dev`, so `GET /api/auth/config`
answers `googleClientId: null` and `SignInPanel` draws no Google button
(read in `auth.environment.ts` and `SignInPanel.tsx`). PR #493's visual
validator rendered it by answering that route with a fake client id through
`agent-browser network route '**/api/auth/config' --body '{…}'` (observed four
times on PR #493).

Set every route before the first `open` of `/compte`, in a fresh session. On
PR #493, a route that aborted `**accounts.google.com**`, added after a first
load, did not stop the Google script: the button still rendered. Only a fresh
session with the route in place before the first load blocked it (observed).
`addinitscript` is refused on agent-browser 0.45.0 (measured), so a stub of
the Google script goes through `network route '**accounts.google.com/gsi/client**'
--body '<script>'` too, as PR #493 did.

## Stubbing the certificate fetch in a unit test

`vi.spyOn(globalThis, 'fetch')` does not intercept google-auth-library's
certificate fetch, and the test reached `www.googleapis.com` (observed on
PR #493). The cause is in gaxios 8.4.0, which google-auth-library 11.4.0
calls: under Node it imports `node-fetch` and never reads `globalThis.fetch`
unless a `window` exists (measured, read in
`gaxios/build/esm/src/gaxios.js`, `#getFetch`).

`apps/last-loop-lepin/api/src/auth/google-identity.adapter.test.ts` settles
it in two places. `verifyGoogleIdToken` takes the certificate source as a
parameter, so the token cases pass `TEST_GOOGLE_CERTIFICATES` and fetch
nothing. The one test of `fetchGoogleCertificates` spies on
`OAuth2Client.prototype.getFederatedSignonCertsAsync`, one level above the
HTTP call. Stub a Google client library at its own method, never at `fetch`.

## Making the OAuth client ready for production

On 2026-12-15 the operator set up the prod client during PR #493 and asked
for each piece in turn (transcript of `session_01K69KnEZRvuALJt7FLn1re6`).
Google's Branding page asks for an app logo and a public privacy policy URL
before the consent screen leaves testing. He chose a Google Cloud project for
Last Loop Lépin alone rather than the `borso-fr` project. Hand him all of it
in one message: the console links, the real logo from the `BrandLogo` atom
(never a drawing, see
`docs/dantotsus/the-app-icons-drawn-when-the-logo-board-was-missing.md`), and
the app's privacy page URL. The client secret is never used, because the API
only verifies ID tokens.
