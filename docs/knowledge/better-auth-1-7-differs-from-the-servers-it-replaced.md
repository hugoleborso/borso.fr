---
summary: 'Better Auth 1.7.31 and its OAuth provider answer differently from the hand-written servers PR #532 replaced: racing code exchanges and refreshes can both lose, an unknown revocation is a 400, a loopback redirect needs `application_type: native`, the cookie gains `__Secure-` on https, and the passkey plugin hard-codes its challenge lifetime and `residentKey`.'
triggers:
  paths:
    - 'packages/shared/account-handling/*.ts'
    - 'apps/*/api/src/auth/*.ts'
    - 'apps/*/api/src/oauth/*.ts'
  output:
    - 'grant revoked during token issuance'
    - 'web clients require https redirect URIs'
    - 'is not linked to resource'
    - 'token not found'
    - '"redirect":true,"url"'
---

# Better Auth 1.7 differs from the servers it replaced

PR #532 moved pragma, skull-king, talos and last-loop-lepin onto
`better-auth` 1.7.31, `@better-auth/oauth-provider` and `@better-auth/passkey`.
Each point below was measured by an agent of that pull request and logged in
`docs/kaizen/claude/better-auth-migration.md`. The shared factory in
`packages/shared/account-handling/` and `apps/pragma/api/src/oauth/` already work around the ones they can.

## OAuth provider

- **Two racing exchanges of one code can both lose.** The loser revokes the
  winner's tokens, and both answer 400 with `grant revoked during token
  issuance` (5 of 10 local runs). The old servers answered 200 then 400. The
  code is in `authorize-*.mjs`, `rejectAuthorizationCode`.
- **Two racing refreshes of one token can both lose** the same way, on some
  runs only.
- **`refreshTokenReuseInterval` replays old tokens.** With an interval of 1
  or 2, a refresh token two rotations old, replayed inside the interval,
  answered 200 with the earlier rotation's tokens instead of revoking the
  grant.
- **Revoking an unknown token is a 400**, `invalid_request` with `token not
  found`. RFC 7009 and the old servers answer 200.
- **A loopback redirect needs `application_type: native`.** A client
  registered without it is refused `http://127.0.0.1` or `http://localhost`
  with `web clients require https redirect URIs on non-loopback hosts`.
  Claude Code registers such a redirect.
- **A copied refresh token needs its resource linked to the client.** With
  defaults, a refresh token carrying a resource answered `invalid_target`
  `client ... is not linked to resource(s)`, with or without a `resource`
  parameter.
- **`/oauth/authorize` answers Node's `fetch` with JSON and not a redirect.**
  `fetch` sends `sec-fetch-mode: cors`, so the answer is a 200 with
  `{"redirect":true,"url":…}` and no `location`, where `curl` gets a 302. The
  provider redirects only for `navigate` or an `accept` with `text/html`
  (`authorize-*.mjs`, measured on Mois des darons on 2026-12-24). A script
  reads `url` from the body.
- **The code exchange reads the consent session by id.** Deleting the owner's
  `auth_session` once consent returns made 15 talos back-e2e tests answer 400
  at the exchange.

## Core and plugins

- **The session cookie gains `__Secure-`** whenever `baseURL` is https,
  unless `advanced.useSecureCookies` is set (`dist/cookies/index.mjs`).
- **Typing a plugin builder as `BetterAuthPlugin` erases its endpoints.**
  `auth.api` lost the passkey and username endpoints at typecheck. Let the
  builder's return type be inferred.
- **The passkey challenge lives 300 s**, a constant `MAX_AGE_IN_SECONDS` no
  option reaches.
- **`authenticatorSelection` carries only `userVerification`**, so the
  plugin sends `residentKey: preferred`. Usernameless sign-in needs
  `required`, patched in the app's options answer.
- **Challenge consumption is serialized in process**
  (`withVerificationConsumeLock`), so a second writer never reaches the
  database lock, and a test that waits for two lock waiters never ends.
- **No call opens a session for an account the app already verified.**
  `signInSocial` needs a provider token, which a test sign-in or a seeded dev
  sign-in does not have.
- **One commit conflict is absorbed, five are not.** One simulated conflict
  on `auth_verification` or `auth_oauth_refresh_token` still answered 200.
  Five aborted commits (`CONFLICTED_WRITE_MAX_ATTEMPTS`) answered 500.
