# Technical validation — The pragma logo on the claude.ai connector

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent
- Branch: feat/pragma-connector-logo
- Base: e286f7aede14bebb7b5baa8dc9d98ecbf58e8bd3
- Run at: 2026-11-29T14:22:57Z
- Round: 1
- Reviewed: 859b8bd92a36f5f646f4bc4ca223462de9b23af6
- Touched workspaces: @borso-app/pragma (api, site, test)

The spec is in the short form: a *Why* section, *Use cases* and *Out of scope*. Category A and category D are built from the *Use cases* bullets, and the files come from the diff. The *Why* bullets are measured observations, not behaviour, and *Out of scope* holds only deferrals, so neither gets a row. HEAD stayed at the reviewed SHA for the whole review, so lint and tests ran in the working tree. No merge commit sits above the base.

1 use case routed to /visual-validation; out of scope for this report.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | n/a | n/a | UNVERIFIABLE (non-blocking) |
| A01 | Use cases, favicon 1 | `GET /favicon.ico` answers an icon, not HTML | apps/pragma/site/public/favicon.ico (new) | `file` prints `MS Windows icon resource - 4 icons`. Vite copies `public/` to the dist root, and `BucketDeployment` at infra/cdk/src/constructs/static-site.ts:192 uploads it, so the SPA fallback (static-site.ts:127-131, 404 only) no longer answers that path | PASS |
| A02 | Use cases, favicon 2 | The icon holds the blue music-notes mark at 16, 32, 48 and 64 px | apps/pragma/site/public/favicon.ico | The ICO directory parsed with Python lists `16x16 32bpp`, `32x32`, `48x48`, `64x64`, each a PNG (`\x89PNG`). The extracted 64 px frame shows the same blue notes as `site/public/icons/favicon-64.png` (both viewed) | PASS |
| A03 | Use cases, favicon 3 | `<head>` keeps the 32 and 64 px icon links and adds a 192x192 one at `/icons/icon-192.png` | apps/pragma/site/index.html:25-27 | `<link rel="icon" type="image/png" sizes="32x32" href="/icons/favicon-32.png" />` … `sizes="64x64"` … `<link rel="icon" type="image/png" sizes="192x192" href="/icons/icon-192.png" />` | PASS |
| A04 | Use cases, MCP 1 | `serverInfo` carries `name`, `title`, `websiteUrl` and both PNG icons | apps/pragma/api/src/mcp/server-identity.core.ts:12-23, mcp-server.adapter.ts:79 | `name: SERVER_NAME, title: SERVER_NAME, version: SERVER_VERSION, websiteUrl: new URL('/', siteOrigin).href, icons: SERVER_ICONS.map(...)` and `new McpServer(describeServerIdentity(session.siteOrigin))` | PASS |
| A05 | Use cases, MCP 2 | Icon addresses come from `OAUTH_CONSENT_ORIGIN`, not a hard-coded host or the issuer | apps/pragma/api/src/mcp/mcp.controller.ts:79 | `siteOrigin: readOAuthOrigins().consentOrigin,`. `readOAuthOrigins` reads `OAUTH_CONSENT_ORIGIN` (oauth.environment.ts:2,28), which the stack sets to `siteOrigin.origin` (cdk/lib/stack.ts:231) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 7 changed `.ts` files | exit 0, no diagnostics | PASS |
| B02 | knip and typecheck | `pnpm exec knip --workspace apps/pragma`; `pnpm --filter @borso-app/pragma run typecheck` | both exit 0. The newly exported `MCP_TEST_CONSENT_ORIGIN` is used at mcp.controller.test.ts:22 | PASS |
| B03 | No abbreviations or 1-letter locals; function names describe the result | read in full | `describeServerIdentity`, `siteOrigin`, `icon`. None found | PASS |
| B04 | Magic numbers and strings are named constants | read in full | `SERVER_NAME`, `SERVER_VERSION`, `PNG_MIME_TYPE`, `SERVER_ICONS` at server-identity.core.ts:3-9 | PASS |
| B05 | Assertions limited to `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep -n ' as '` on changed sources | only `] as const;` at server-identity.core.ts:9. No `any` | PASS |
| B06 | `noUncheckedIndexedAccess` | read in full | no indexed access in changed code | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none found (no React file changed) | PASS |
| B08 | Standards checklist: "checks the choice between `.core.ts` and `.utils.ts`" | read in full | `server-identity.core.ts` sits beside `tool-listing.core.ts`, `tool-result.core.ts`, `tool-refusal.core.ts` in the same folder, and the server identity is what the band's assistant shows as "pragma". Consistent with its neighbours | PASS |
| B09 | Standards checklist: blueprint claimed is copied | read against blueprint-index.md:136 | `// @FollowsBlueprint core-projection` at server-identity.core.ts:11. A pure function returning the payload the caller sends, which the blueprint describes | PASS |
| B10 | Standards checklist: "a test name states the behaviour and the condition" | read in full | `'names itself pragma and advertises the logo served by the site origin on initialize'` (mcp.controller.test.ts:176), `'points the website and both logo sizes at the site origin it is given'` (server-identity.core.test.ts:6) | PASS |
| B11 | Standards checklist: `VOCABULARY.md` / `INVARIANTS.md` still true | read `api/src/mcp/INVARIANTS.md` | Neither file changed. "every request builds a fresh server" still holds: `buildMcpServer` builds one per request with the identity | PASS |
| B12 | Remaining `reviewer` bullets (02 site restating an API rule, 03 derived types and Zod, 04 and 11 repositories and transactions, 05 to 09 front-end, 12 disable comments, 14 pre-commit checks) | read each | Not reached: the diff adds no site code, repository, transaction, i18n key, disable comment or hook. The `Implementation` return type is the SDK's own (server-identity.core.ts:1) | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse e286f7a…) --coverage --reporter=verbose` | 0. 5 files, 25 tests, including `api/src/mcp/server-identity.core.test.ts` (1) and `api/src/mcp/mcp-server.adapter.test.ts` (9). Coverage 100% on both gated files | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse e286f7a…) --reporter=verbose` | 0. 54 files, 549 tests, including `api/src/mcp/mcp.controller.test.ts > … names itself pragma and advertises the logo served by the site origin on initialize` | PASS |
| C03 | @borso-app/pragma | `scripts/mutate-changed.sh $(git rev-parse e286f7a…) apps/pragma` | 1. `[Survived] StringLiteral api/src/mcp/server-identity.core.ts:17:25`, `websiteUrl: new URL('/', siteOrigin).href` mutated to `new URL("", siteOrigin).href`. Score 97.73 under the break threshold of 100. Every test passes a bare origin, for which `''` and `'/'` resolve alike. A test giving a site origin with a path (`https://site.pragma.test/app` → `'/'` yields `https://site.pragma.test/`, `''` yields `https://site.pragma.test/app`) or building from `new URL(siteOrigin).origin` would kill or remove it | FAIL (blocking) |
| C04 | @borso-app/pragma | every `*.utils.ts` has a sibling test | 62 `.utils.ts` files under apps/pragma, none missing a `.utils.test.ts(x)` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | `GET /favicon.ico` answers `image/x-icon` or `image/vnd.microsoft.icon`, not HTML | routed to /visual-validation: the content type is set by the deployed bucket and CloudFront, observable only with `curl -I` on a preview | routed to /visual-validation |
| D02 | The icon holds the blue music-notes mark | **structural:** the committed bytes of apps/pragma/site/public/favicon.ico are the property; the 64 px frame extracted at offset 5103 matches `icons/favicon-64.png` (viewed) | PASS |
| D03 | The icon carries 16, 32, 48 and 64 px | **structural:** the ICO directory of the committed file lists `16 16`, `32 32`, `48 48`, `64 64` (parsed with Python, `file` agrees) | PASS |
| D04 | `<head>` keeps the 32 and 64 px links | **structural:** apps/pragma/site/index.html:25-26, unchanged lines | PASS |
| D05 | `<head>` adds a 192x192 link to `/icons/icon-192.png` | **structural:** apps/pragma/site/index.html:27 `sizes="192x192" href="/icons/icon-192.png"` | PASS |
| D06 | `serverInfo` carries `name: 'pragma'`, `title: 'pragma'`, `websiteUrl` at the site origin, and both icons as `image/png` | `it('names itself pragma and advertises the logo served by the site origin on initialize')` at apps/pragma/api/src/mcp/mcp.controller.test.ts:176; assertion `expect(client.getServerVersion()).toEqual({ name: 'pragma', title: 'pragma', … websiteUrl: \`${MCP_TEST_CONSENT_ORIGIN}/\`, icons: [ … ] })` at :183. Also `it('points the website and both logo sizes at the site origin it is given')` at server-identity.core.test.ts:6 | PASS |
| D07 | Icon addresses come from `OAUTH_CONSENT_ORIGIN`, not the issuer | same test at mcp.controller.test.ts:176. The harness sets `OAUTH_ISSUER: 'https://pragma.test'` and `OAUTH_CONSENT_ORIGIN: 'https://site.pragma.test'` (test/mcp-utils.ts:18-26), so `src: \`${MCP_TEST_CONSENT_ORIGIN}/icons/icon-192.png\`` at :188 fails if the issuer or a fixed host were used | PASS |
| D08 | In prod the consent origin is `https://pragma.borso.fr`, in a preview the site origin, not the `-api` host | `it('tells the API which origin issues assistant tokens and which serves the consent page')` at apps/pragma/cdk/test/stack.test.ts:331; assertions `OAUTH_CONSENT_ORIGIN: 'https://pragma.borso.fr'` at :334 and `OAUTH_CONSENT_ORIGIN: 'https://pragma-pr-1.preview.borso.fr'` at :338 (pre-existing) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff e286f7a...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` shows only mcp.controller.ts:79 (`siteOrigin: readOAuthOrigins().consentOrigin`), no `insert(`, `update(`, `delete(`, `onConflict` or `transaction(`. The only module-level values added are the `const` literals at server-identity.core.ts:3-9; the server is still built per request (mcp-server.adapter.ts:79) | PASS |

## Blocking findings

- C03 — Stryker keeps a surviving mutant at apps/pragma/api/src/mcp/server-identity.core.ts:17 (`new URL('/', siteOrigin)` → `new URL("", siteOrigin)`), so the mutation gate exits 1 and CI fails the pull request.

## Non-blocking findings

- none

## Notes

- A00 is UNVERIFIABLE only because no plan was written. The files were taken from the diff.
- D01 needs `curl -sI https://<preview>/favicon.ico` on the preview to confirm the `Content-Type` that `BucketDeployment` assigns to `.ico`. Does the deployed object come back as `image/x-icon` or `image/vnd.microsoft.icon`, as the spec allows?
- `OAUTH_CONSENT_ORIGIN` now has to be set for every `/mcp` call. That adds no new failure mode, because `requireBearerSession` (bearer-session.middleware.ts:3) already reaches `authenticateAccessToken`, which calls `readOAuthOrigins()` at token.service.ts:205, and that reader requires both variables (oauth.environment.ts:25-29).

## Verdict: FAIL
