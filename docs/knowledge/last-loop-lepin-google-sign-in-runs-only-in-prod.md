---
summary: 'Last Loop Lépin has a Google OAuth client only in prod. The dev server and previews sign in through the test form, so the Google button label, a cancelled popup and a refused token can be checked only after the prod deploy.'
triggers:
  paths:
    - 'apps/last-loop-lepin/site/src/**/GoogleSignIn*'
    - 'apps/last-loop-lepin/api/src/auth/**'
  output:
    - 'googleClientId'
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
