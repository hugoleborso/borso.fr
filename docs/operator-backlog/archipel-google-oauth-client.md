---
status: open
found-in: 'branch claude/festive-knuth-c5cowa, pull request not open yet'
right: 'The Google Cloud console of the account that will own the Archipel OAuth client'
---

# Archipel Google OAuth client

Archipel offers "Continuer avec Google" on its account page. Until the client
id below is set, prod deploys with no Google button: the account page shows
the passkey and the e-mail form only, and `POST /api/accounts/sign-in/google`
answers `google-unavailable`. Guests, passkeys and passwords work without it.

1. In Google Cloud, create an OAuth client of type Web application, with the
   consent screen in production mode.
2. List one authorised JavaScript origin: `https://archipel.borso.fr`. No
   redirect URI is needed, because the button uses the popup flow and hands an
   ID token to the API. Previews and the local server run without Google.
3. Put the client id under `context` in `apps/archipel/cdk.json`, in a pull
   request:

```json
"googleClientId:prod": "CLIENT_ID.apps.googleusercontent.com"
```

The client id is public: Google's button ships it to every browser. The API
checks each ID token against it. No client secret is used, so nothing goes in
a secret store, a workflow or a script.

## Done when

After the deploy, the dark "Continuer avec Google" button on
`https://archipel.borso.fr/account` signs a Google account in, and a guest who
signs in that way keeps the games played as a guest.
