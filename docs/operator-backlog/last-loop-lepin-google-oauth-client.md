---
status: open
found-in: 'claude/festive-feynman-ga6014'
right: 'The Google Cloud console of the account that will own the last-loop-lepin OAuth client'
---

# Last Loop Lépin Google OAuth client

Google sign-in replaces the admin PIN. The merge drops the PIN tables, so the prod admin opens only to a Google account on the organiser list. Until both values below are set, prod deploys with no Google button: the account page shows that Google sign-in is not open yet, nobody can sign in, and the admin stays closed.

1. In Google Cloud, create an OAuth client of type Web application, with the consent screen in production mode.
2. List one authorised JavaScript origin: `https://last-loop-lepin.borso.fr`. Local and preview servers sign in through the test form, so they need none. No redirect URI is needed, because the button uses the popup flow.
3. Put the client id under `context` in `apps/last-loop-lepin/cdk.json` (done on 2026-12-15, in the dedicated Google Cloud project "Last Loop Lépin"):

```json
"googleClientId:prod": "CLIENT_ID.apps.googleusercontent.com"
```

4. Set the first organiser emails, comma separated, as a repository variable (done on 2026-12-15). The deploy and CI workflows pass it to the synthesis, so no email sits in a tracked file:

```sh
gh variable set LAST_LOOP_LEPIN_ORGANISER_EMAILS --repo hugoleborso/borso.fr --body "first.organiser@example.fr"
```

Later organisers are added from the admin's config tab. The client id is public: Google's button ships it to every browser. Previews run without either value and sign in through the test form.

## Done when

After the deploy, the "Continuer avec Google" button on `https://last-loop-lepin.borso.fr/compte` signs the first organiser in and opens `/admin`.
