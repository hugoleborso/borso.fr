---
status: open
found-in: 'claude/festive-feynman-ga6014'
right: 'The Google Cloud console of the account that will own the last-loop-lepin OAuth client'
---

# Last Loop Lépin Google OAuth client

Google sign-in replaces the admin PIN. The merge drops the PIN tables, so the prod admin opens only to a Google account on the organiser list. The prod synthesis refuses to run until both values below are set, so the merge deploy fails before it changes anything, and CI's `run synth` step fails on the pull request until then (measured: `cdk synth` without them stops with `last-loop-lepin: prod needs the googleClientId:prod context value in cdk.json`).

1. In Google Cloud, create an OAuth client of type Web application, with the consent screen in production mode.
2. List these authorised JavaScript origins: `https://last-loop-lepin.borso.fr` and `http://localhost:5173`. No redirect URI is needed, because the button uses the popup flow.
3. Put the client id under `context` in `apps/last-loop-lepin/cdk.json`:

```json
"googleClientId:prod": "CLIENT_ID.apps.googleusercontent.com"
```

4. Set the first organiser emails, comma separated, as a repository variable. The deploy and CI workflows pass it to the synthesis, so no email sits in a tracked file:

```sh
gh variable set LAST_LOOP_LEPIN_ORGANISER_EMAILS --repo hugoleborso/borso.fr --body "first.organiser@example.fr"
```

Later organisers are added from the admin's config tab. The client id is public: Google's button ships it to every browser. Previews run without either value and sign in through the test form.

## Done when

`pnpm --filter @borso-app/last-loop-lepin run synth` succeeds with `STAGE=prod` and the variable exported, the CI `run synth` step passes, and after the deploy the "Continuer avec Google" button on `https://last-loop-lepin.borso.fr/compte` signs the first organiser in and opens `/admin`.
