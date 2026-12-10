# Visual validation — The pragma logo on the claude.ai connector

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Dev URL: http://localhost:5174/
- Run at: 2026-11-29T15:33:44Z
- Tooling: agent-browser 0.41.2

## Assertions

| # | From | Assertion | Action | Evidence | Verdict |
|---|---|---|---|---|---|
| 01 | Result | "the Pragma connector in claude.ai show the pragma logo instead of the generic globe" | None possible. It needs a prod deploy, Google's favicon crawl and a claude.ai account | None | UNVERIFIABLE |
| 02 | Use case 1 | "`GET /favicon.ico` on the site answers an image of type `image/x-icon` (or `image/vnd.microsoft.icon`), not HTML." | Open `/favicon.ico` and read `document.contentType` and the image's natural size | `https://screenshots-pr-<n>.preview.borso.fr/2026-11-29-1545/01-favicon-ico.png`. `document.contentType = "image/x-icon"`, the image decodes at 64x64 | PASS |
| 03 | Use case 1 | "The icon holds the blue music-notes mark of `site/public/icons/icon-512.png`" | Extract each ICO entry and render it beside `/icons/icon-512.png` at 128 px, pixelated | `https://screenshots-pr-<n>.preview.borso.fr/2026-11-29-1545/02-ico-entries-vs-icon-512.png` | PASS |
| 04 | Use case 1 | "…at 16, 32, 48 and 64 px." | Parse the ICO directory | Header type 1 with 4 entries: 16x16, 32x32, 48x48, 64x64. All are 32-bit PNGs | PASS |
| 05 | Use case 1 | "The page's `<head>` keeps its 32 and 64 px `<link rel="icon">`" | On `/`, list `link[rel~=icon]` and fetch each href | `sizes="32x32" href="/icons/favicon-32.png"` and `sizes="64x64" href="/icons/favicon-64.png"`. Both answer 200 `image/png` and decode at 32x32 and 64x64 | PASS |
| 06 | Use case 1 | "…and adds one of 192x192 pointing to `/icons/icon-192.png`" | Same query, then fetch and decode the href | `<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png">` answers 200 `image/png` and decodes at 192x192 | PASS |
| 07 | Use case 2 | "`serverInfo` carries `name: 'pragma'`, `title: 'pragma'`, `websiteUrl` set to the site origin" | Register an OAuth client, sign in as hugo, Allow on `/oauth/consent`, exchange the code, POST `initialize` to `/mcp` | `"name":"pragma","title":"pragma","websiteUrl":"http://localhost:5174/"`. Rendered at `https://screenshots-pr-<n>.preview.borso.fr/2026-11-29-1545/05-mcp-serverinfo-icons.png` | PASS |
| 08 | Use case 2 | "`icons` with `/icons/icon-192.png` (192x192) and `/icons/icon-512.png` (512x512), both `image/png`" | Read `serverInfo.icons` and load each `src` as an `<img>` | Two entries with `mimeType "image/png"` and `sizes ["192x192"]` and `["512x512"]`. Both load at their declared size and show the mark (screenshot 05) | PASS |
| 09 | Use case 2 | "The icon addresses are built from the site origin the API is configured with (`OAUTH_CONSENT_ORIGIN`), not from a hard-coded host. In prod that is `https://pragma.borso.fr`. In a preview it is the preview's site origin … while the issuer (`OAUTH_ISSUER`) is the `-api` host" | Compare the icon `src` with the dev origin | The icons use `http://localhost:5174`, so the host is not hard-coded. Locally the issuer and the site origin are the same host, so the preview split cannot be seen here | UNVERIFIABLE |
| 10 | Out of scope | "the tab icon, which keeps the same mark" | Render `/icons/favicon-32.png`, `/icons/favicon-64.png`, `/icons/icon-192.png` and `/favicon.ico` side by side | `https://screenshots-pr-<n>.preview.borso.fr/2026-11-29-1545/04-tab-icons-same-mark.png`. All four show the same blue mark | PASS |
| 11 | Edge | `/favicon.ico` stays an icon for crawler-like requests | From the page, fetch with a query string, with `Accept: text/html`, and with `HEAD` | `?v=2` GET, `Accept: text/html` GET and HEAD each answer 200 `image/x-icon` | PASS |
| 12 | Edge | The app still renders at 375 px with its icon assets | Open `/` signed in at 375x812, then check broken images and console errors | `https://screenshots-pr-<n>.preview.borso.fr/2026-11-29-1545/03-app-home-375.png`. No broken image and no console error | PASS |

## Notes

- Row 01 is the goal. Reaching it needs this branch deployed to `pragma.borso.fr` and Google's favicon service to refetch the domain. Then the connector has to be checked in claude.ai. None of these steps can run from the sandbox. Rows 02 to 04 cover the input that goal depends on, the favicon.
- Row 09: the dev API serves the site and the issuer on the same origin (`http://localhost:5174`, per `/.well-known/oauth-authorization-server`). So this run cannot tell an icon built from `OAUTH_CONSENT_ORIGIN` apart from one built from `OAUTH_ISSUER`. A preview `initialize` call can tell them apart. Its icon `src` should start with `https://pragma-pr-<n>.preview.borso.fr`, not the `-api` host.
- The dev server's service worker was not controlling the page (`navigator.serviceWorker.controller` was null). So row 11 does not show how `/favicon.ico` behaves when the worker serves the request in a preview or in prod.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
