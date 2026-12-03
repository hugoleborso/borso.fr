# pragma on pragma-music.fr

pragma moves to its own domain, `pragma-music.fr`. Every old address answers a permanent redirect to it, and the installed app keeps working through the move.

## Who it is for

The band members, who open pragma from a home screen icon, a bookmark, a calendar feed or a shared link. The operator's Claude connector reaches pragma at `/mcp`.

## Behaviours

1. `https://pragma-music.fr` serves the app, its API and the assistant endpoints, exactly as `https://pragma.borso.fr` did. Evidence: the prod synth gives the distribution the aliases `pragma-music.fr`, `pragma.borso.fr` and `www.pragma-music.fr`, and sets `WEBAUTHN_ORIGIN`, `OAUTH_ISSUER` and the API's allowed origin to `https://pragma-music.fr`.
2. A `GET` or `HEAD` on `pragma.borso.fr` or `www.pragma-music.fr` answers `301` to the same path and query on `https://pragma-music.fr`. Any other method answers `308`, so a write keeps its method and body. Evidence: `infra/cdk/test/unit/cf-canonical-host-redirect.test.ts`.
3. The old host's `/sw.js` is the one path that does not redirect, because a browser refuses a redirected worker script and would keep the old worker forever. It answers a retired worker that drops the push subscription, deletes the caches, unregisters itself and reloads its windows, which then follow the redirect. Evidence: `infra/cdk/test/unit/retired-service-worker.test.ts`, and a Chromium run where the old worker was gone about 3 s after the first visit to the emulated old host.
4. The `pragma.borso.fr` DNS records keep their logical ids and their properties, so the deploy never deletes or recreates them. Evidence: the prod template's `AppSiteAliasA846B9576` and `AppSiteAliasAAAA8DAC7399` are byte-identical before and after.
5. The app installs from the new origin. Evidence: Chrome's `Page.getInstallabilityErrors` returns none and `Page.getAppManifest` reports no error.
6. Passkeys keep working. Their relying party id stays `pragma.borso.fr`, and the old host answers `/.well-known/webauthn` with `{"origins":["https://pragma-music.fr"]}` as `application/json` instead of a redirect, so a browser lets `pragma-music.fr` create and use `pragma.borso.fr` passkeys (WebAuthn related origin requests). Evidence: `apps/pragma/cdk/test/production-domain.test.ts`, `infra/cdk/test/unit/cf-canonical-host-redirect.test.ts`, and a Chromium 158 run against the composed edge function where create and get with RP id `pragma.borso.fr` from `https://pragma-music.fr` succeeded, and failed with `SecurityError` once the document was removed.
7. A first visit works offline. The worker caches the bundles `index.html` names when it installs, not only on a later load. Evidence: on main's worker, a signed-in reload offline after a first visit showed a blank page. On this branch it shows the offline mode with the next session.

## What members see once

Each of these follows from the origin change. None can be carried across two origins.

- They are signed out once. The session cookie belongs to the old host.
- A notification permission is per origin. They allow notifications again in the new app. The old subscriptions are dropped by the retired worker, so nobody gets a notification twice.
- The home screen icon of the old install opens the old address, which redirects out of its scope. They install the app again from `pragma-music.fr` and remove the old icon.
- On a browser without related origin requests, a passkey is not offered on the new domain, and they sign in with their password. passkeys.dev lists Chrome and Edge 128+, Safari on macOS 15+ and Firefox 152+ (read 2026-12-03). The operator chose this over moving the relying party id, which would have made every member add a passkey again.
- The Claude connector must be reconnected at `https://pragma-music.fr/mcp`. A redirect drops the `Authorization` header across origins.

## Out of scope

- The visitor QR code needs no change. It encodes the page's own origin, so it shows `https://pragma-music.fr/` on the new domain, a URL as long as the old one, and a printed code with the old address answers a `301`.

- The iCalendar event UIDs keep `pragma.borso.fr`. A UID is an identifier, and changing it would make every subscribed calendar drop and re-add each concert.
- Fonts referenced only from the CSS are cached on the second load, as before. A first visit offline shows the system font.
