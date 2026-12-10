# The pragma logo on the claude.ai connector

The operator asked on 2026-11-29 that the Pragma connector in claude.ai show the pragma logo instead of the generic globe.

## Why it shows a globe today

- `curl https://pragma.borso.fr/favicon.ico` answers `text/html`, the single-page fallback, not an image (measured).
- `https://www.google.com/s2/favicons?domain=pragma.borso.fr&sz=64` answers 404 with Google's default icon, while `domain=borso.fr` answers 200 (measured).
- Anthropic's MCP directory FAQ (support.claude.com/en/articles/11596036) says claude.ai takes a connector's icon from Google's favicon service for the connector's domain. So the favicon is the lever.
- The GitHub issue anthropics/claude-ai-mcp#152 reports that custom connectors ignore `serverInfo.icons` today. The server identity still advertises them, as the MCP specification describes, in case claude.ai starts reading them.

## Use cases

### Google's favicon service, then claude.ai, fetch the pragma favicon

- `GET /favicon.ico` on the site answers an image of type `image/x-icon` (or `image/vnd.microsoft.icon`), not HTML.
- The icon holds the blue music-notes mark of `site/public/icons/icon-512.png`, at 16, 32, 48 and 64 px.
- The page's `<head>` keeps its 32 and 64 px `<link rel="icon">` and adds one of 192x192 pointing to `/icons/icon-192.png`, so a crawler that wants a large icon finds one.

### An MCP client initializes the pragma server

- The `initialize` answer's `serverInfo` carries `name: 'pragma'`, `title: 'pragma'`, `websiteUrl` set to the site origin, and `icons` with `/icons/icon-192.png` (192x192) and `/icons/icon-512.png` (512x512), both `image/png`.
- The icon addresses are built from the site origin the API is configured with (`OAUTH_CONSENT_ORIGIN`), not from a hard-coded host. In prod that is `https://pragma.borso.fr`. In a preview it is the preview's site origin, which serves `/icons/`, while the issuer (`OAUTH_ISSUER`) is the `-api` host, which does not serve the site's files (`apps/pragma/cdk/test/stack.test.ts` measured).

## Out of scope

- The icon of a connector added with a preview's `-api` address. Its domain serves no site file, and previews are not registered in claude.ai.
- Any change to the visible app beyond the tab icon, which keeps the same mark.
