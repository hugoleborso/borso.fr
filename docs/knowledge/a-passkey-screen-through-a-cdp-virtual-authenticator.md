---
summary: 'agent-browser has no WebAuthn command, but a CDP virtual authenticator attached to its page signs a passkey ceremony: attach to the visible page, not `pages()[0]`, and keep the CDP session open in a background process for the whole run. A credential-less authenticator never answers, UV off is refused by Chromium, and a forged counter poisons the credential.'
triggers:
  commands:
    - 'WebAuthn\.'
    - '[Vv]irtual ?[Aa]uthenticator'
    - 'connectOverCDP'
  output:
    - 'NotAllowedError'
---

# A passkey screen through a CDP virtual authenticator

On PR #389 four agents (`visual-validator` three times, `fix-visual` once)
logged that `agent-browser` 0.41.2 has no WebAuthn command. Each then wrote
the same workaround by hand. It worked: the skull-king sign-up and sign-in
rows passed with it, as `validation/visual-validation-2026-11-22-2014.md`
under `docs/features/skull-king/score-keeper/` records. So "passkeys cannot
be exercised in a browser here" is wrong for a browser screen. A claim about
the stored rows still belongs in back-e2e.

## The recipe

1. Connect to the browser agent-browser drives, over its CDP port.
2. Pick the page target whose URL holds the app, or the active tab, as
   `active_tab_socket` in `scripts/phone.sh` does for taps. With Playwright's
   `connectOverCDP`, `context.pages()[0]` was a hidden `chrome://new-tab-page`
   target, and the first ceremony failed with nothing on screen (measured by
   `visual-validator`).
3. Open a CDP session on that page, send `WebAuthn.enable`, then
   `WebAuthn.addVirtualAuthenticator` with `protocol: 'ctap2'`,
   `transport: 'internal'`, `hasResidentKey: true`,
   `hasUserVerification: true`, `isUserVerified: true`.
4. Keep that Node process alive in the background while agent-browser taps
   through the screens. The authenticator dies with its CDP session. Start it
   with `node holder.mjs & echo $! > holder.pid` and stop it with
   `kill "$(cat holder.pid)"`. It listens on no port, so a `pkill -f` by its
   name is the only other way, and `no-broad-kill` refuses that: the visual
   validator of PR #532 hit the refusal six times.

## Cheaper when the app offers it

talos prints a seeded sign-in cookie, so its screens open with no passkey at
all ([screenshotting-talos-behind-its-passkey](./screenshotting-talos-behind-its-passkey.md)).
Use the authenticator only for the sign-up and sign-in screens themselves.

## Four ways the authenticator lies about the screen

Seen on talos's `/oauth/consent` while validating PR #435 (the visual-validation agents' friction lines, 2026-11-29).

- **No credential means no answer.** With an authenticator that holds no credential, `navigator.credentials.get` stayed pending for over 60 s. Headless Chromium shows no passkey sheet, so there is no cancel to press, and the next `scripts/phone.sh touch` hung past 120 s. To test a cancelled ceremony, add a credential the server does not know, so the assertion fails at once.
- **User verification off is refused by Chromium, not the server.** `isUserVerified: false` made Chromium refuse the ceremony itself. No assertion reached the API, so a server-side refusal of a missing UV flag cannot be driven this way.
- **A forged counter poisons the credential.** After one assertion forged with a sign counter of 5001, every later approval answered 401 until the credential was added again with a higher `signCount`. Forge counters on a throwaway credential.
- **Presence simulation is read when the ceremony starts.** With `automaticPresenceSimulation` off, a `create()` stayed pending, and turning it back on did not finish it (PR #549, visual validator, talos `/login`). To hold a ceremony open, hold its API request instead.

## A seeded credential needs a counter above the server's

On skull-king (PR #532), a virtual authenticator given the dev seed's
credential with `signCount: 0` got a 400, `La clé d’accès n’a pas été
reconnue.` The same key with `signCount: 1000` signed in (observed by the
visual validator). Load a seeded credential with a high `signCount`.
