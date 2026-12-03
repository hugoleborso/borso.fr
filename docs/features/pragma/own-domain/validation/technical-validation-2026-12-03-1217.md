# Technical validation — pragma on pragma-music.fr

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (`docs/features/pragma/own-domain/plan/plan.md` does not exist)
- Branch: claude/ecstatic-galileo-jj81l4
- Base: f26fd07568ff1ab5ccdad25575694a845732828f
- Run at: 2026-12-03T12:35:02Z
- Round: 1
- Reviewed: bc3bd198580840af84ff95aaf77993e07bf3347f
- Touched workspaces: @borso-app/pragma, @borso/infra (infra/cdk), root `scripts/`

The branch moved to `6dd59a4d` during the review. Two commits landed: `3b22bf18` (knip.json) and `6dd59a4d` (the `dev:api` script in `apps/pragma/package.json`), plus a visual-validation report. Every code read used `bc3bd198` through `git show`. The tests ran in the working tree, and neither later commit touches a file any vitest run reads.

The spec has the short form (*Behaviours*, *What members see once*, *Out of scope*). Category A takes its rows from the six behaviours, the member-facing consequences that name code, and the one out-of-scope bullet that names code. Category D walks the same bullets in order. Behaviour 5 (installability) implies no file change and gets no A row. 3 use cases are routed to /visual-validation and are out of scope for this report: the Chromium timing of the old worker's removal (behaviour 3), installability (behaviour 5), and the offline screen after a first visit (behaviour 6).

Prod synth evidence below comes from `STAGE=prod CDK_DEFAULT_ACCOUNT=123456789012 cdk synth` run at base (in a scratch worktree) and at the reviewed SHA, both written to the scratchpad and compared with `jq`.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | `docs/features/pragma/own-domain/plan/plan.md` | `ls docs/features/pragma/own-domain/` prints `spec validation` | UNVERIFIABLE (non-blocking) |
| A01 | Behaviour 1 | The distribution answers `pragma-music.fr`, `pragma.borso.fr` and `www.pragma-music.fr` | apps/pragma/cdk/bin/cdk.ts:92-96, 104-105; infra/cdk/src/constructs/static-site.ts:150 | `{ domainName: PRAGMA_DOMAINS.legacy },` / `{ domainName: PRAGMA_DOMAINS.www, hostedZone: canonicalZone },` / `domainNames: hostnames.map((hostname) => hostname.domainName),`. HEAD prod synth `Aliases` = `["pragma-music.fr","pragma.borso.fr","www.pragma-music.fr"]` (base: `["pragma.borso.fr"]`) | PASS |
| A02 | Behaviour 1 | `WEBAUTHN_ORIGIN`, `OAUTH_ISSUER` and the API's allowed origin are `https://pragma-music.fr` | apps/pragma/cdk/lib/stack.ts:231-233; infra/cdk/src/constructs/previewable-app.ts:129-134 | `WEBAUTHN_ORIGIN: siteOrigin.origin,` / `OAUTH_ISSUER: apiPublicOrigin(readNameContext(props), props.domainName),`. HEAD prod synth env = `{"WEBAUTHN_ORIGIN":"https://pragma-music.fr","WEBAUTHN_RELYING_PARTY_ID":"pragma-music.fr","OAUTH_ISSUER":"https://pragma-music.fr",…}`, HTTP API `AllowOrigins` = `["https://pragma-music.fr"]` | PASS |
| A03 | Behaviour 1 | One certificate covers the three names (prerequisite for one distribution answering all three) | apps/pragma/cdk/lib/constructs/certificate-stack.ts:59-60; bin/cdk.ts certificate wiring | `domainName: props.domains.canonical,` / `subjectAlternativeNames: [props.domains.www, props.domains.legacy],`. HEAD synth `ViewerCertificate.AcmCertificateArn` = `{"Fn::GetAtt":["ExportsReader8B249524","/cdk/exports/pragma-prod/pragmaprodcertificateuseast1RefCertificate…"]}`. Both zone ids exist (`aws route53 get-hosted-zone` → `pragma-music.fr.`, `borso.fr.`), and `CDKToolkit` in us-east-1 is `CREATE_COMPLETE` | PASS |
| A04 | Behaviour 2 | GET/HEAD on a non-canonical host → `301`, same path and query; any other method → `308` | infra/cdk/src/internal/cf-canonical-host-redirect.code.js:11, 39-48 | `return hostHeader.value.toLowerCase() === CANONICAL_HOST;` / `statusCode: isMethodKeptBy301 ? 301 : 308,` / `'https://' + CANONICAL_HOST + request.uri + serializeQueryString(request.querystring)` | PASS |
| A05 | Behaviour 2 | The redirect sits in front of every behaviour, the pages and the API and assistant paths | infra/cdk/src/constructs/static-site.ts:129, 176 | `withRedirect(STATIC_SITE_INDEX_REWRITE_FUNCTION_CODE, canonicalHostRedirect),` / `withRedirect(API_VIEWER_ADDRESS_FUNCTION_CODE, canonicalHostRedirect),`. HEAD synth has exactly two `AWS::CloudFront::Function` resources, 6083 bytes of code together (each under the 10 KB limit) | PASS |
| A06 | Behaviour 3 | The old host's `/sw.js` answers the retired worker, not a redirect | cf-canonical-host-redirect.code.js:57-59; apps/pragma/cdk/bin/cdk.ts:96 | `if (RETIRED_SERVICE_WORKER_PATH !== null && request.uri === RETIRED_SERVICE_WORKER_PATH) {` / `return retiredServiceWorkerResponse();` / `retiredServiceWorkerPath: RETIRED_SERVICE_WORKER_PATH,` | PASS |
| A07 | Behaviour 3; What members see once (notifications) | The retired worker drops the push subscription, deletes the caches, unregisters, reloads its windows | infra/cdk/src/internal/retired-service-worker.code.js:12-17 | `await Promise.allSettled([unsubscribeFromPush(), deleteCaches()]);` / `await self.registration.unregister();` / `await Promise.allSettled(windows.map((client) => client.navigate(client.url)));` | PASS |
| A08 | Behaviour 4 | The `pragma.borso.fr` records keep their logical ids and properties | infra/cdk/src/constructs/static-site.ts:237-240; bin/cdk.ts:93 | `const idSuffix = isInSharedZone ? '' : \`-${hostname.domainName}\`;` / `new ARecord(this, \`AliasA${idSuffix}\`, …)`. `AppSiteAliasA846B9576` and `AppSiteAliasAAAA8DAC7399` have byte-identical `Properties` in the base and HEAD prod synths (`Name: "pragma.borso.fr."`, `HostedZoneId: {"Ref":"SsmParameterValueborsosharedhostedzoneid…"}`) | PASS |
| A09 | Behaviour 6 | The worker caches the bundles `index.html` names when it installs | apps/pragma/site/public/sw.js:8, 21-31, 35 | `const ENTRY_POINT_ASSET_PATTERN = /(?:src\|href)="(\/assets\/[^"]+)"/g;` / `await shellCache.addAll(entryPointAssets);` / `event.waitUntil(precacheShell());` | PASS |
| A10 | What members see once (passkeys) | The relying party id becomes `pragma-music.fr` | apps/pragma/cdk/lib/stack.ts:231 | `WEBAUTHN_RELYING_PARTY_ID: siteOrigin.hostname,` → synth `"WEBAUTHN_RELYING_PARTY_ID":"pragma-music.fr"` | PASS |
| A11 | What members see once (Claude connector) | The connector is reconnected at `/mcp` on the new origin | docs/operator-backlog/reconnect-pragma-claude-connector.md:10 | `change the Pragma connector's URL to \`https://pragma-music.fr/mcp\` and sign in again` | PASS |
| A12 | Out of scope (iCalendar UIDs) | Event UIDs keep `pragma.borso.fr` | apps/pragma/api/src/concert-registrations/concert-calendar.core.ts:9 | `const UID_DOMAIN = 'pragma.borso.fr';` (untouched by the diff) | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware <22 changed .ts/.js files>` | exit 0, no output | PASS |
| B02 | Knip clean (brief) | `pnpm exec knip --config <knip.json at bc3bd198>` | exit 1: `Unused files (2)` `infra/cdk/src/internal/cf-canonical-host-redirect.code.js` `infra/cdk/src/internal/retired-service-worker.code.js`. CI's knip gate fails on the reviewed SHA. `3b22bf18`, committed after the reviewed SHA, adds both to `knip.json`, and `pnpm exec knip` at `6dd59a4d` exits 0. Introduced: this branch; Fix size: one file (already made) | FAIL (blocking) |
| B03 | No abbreviations / 1-letter locals | read changed source in full | none found. Loop index `index` in cf-canonical-host-redirect.code.js:18 is spelled out | PASS |
| B04 | Magic numbers and strings are named constants | read changed source in full | Constants are named: `RETIRED_SERVICE_WORKER_PATH = '/sw.js'` (bin/cdk.ts:25), `CERTIFICATE_REGION = 'us-east-1'`, `PRAGMA_HOSTED_ZONES`, `METHODS_KEPT_BY_A_301`, `ENTRY_POINT_ASSET_PATTERN`. The HTTP statuses in the edge code sit beside their `statusDescription` | PASS |
| B05 | Assertions limited to `as const` / `as unknown`, no `any` | `grep -nP '\bany\b'` and `grep ' as [A-Z]'` on changed files | only English prose hits (`'reports any other failure…'`) and the import alias `Function as CloudFrontFunction` | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read changed source | no index access in changed TS. sw.js:30 `(match) => match[1]` is plain JS on a regex whose group is mandatory | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B08 | Standards checklist: "`reviewer` checks that a comment documents something the code cannot say" (01-naming.md:328) | read scripts/preflight-cloudfront-aliases.sh in full | `#         OR a single template file. The script greps every Aliases.Items entry` at scripts/preflight-cloudfront-aliases.sh:12-13. This branch made the line false: line 60 now reads `.Aliases // []`, and line 38 says the opposite. Introduced: pre-existing (made false by this branch); Fix size: one line | FAIL (non-blocking) |
| B09 | Blueprint claim (`@FollowsBlueprint` must copy the blueprint for its layer) | read certificate-stack.ts against `shared-account-stack` in blueprint-index.md:271 | `// @FollowsBlueprint shared-account-stack` at apps/pragma/cdk/lib/constructs/certificate-stack.ts:42. The blueprint "publishes every value a downstream stack needs as an SSM parameter … instead of taking a cross-stack export or a hard-coded ARN" for an account-wide singleton. This stack belongs to one app and hands its certificate over a cross-region reference (`certificate: certificateStack.certificate`, bin/cdk.ts). Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B10 | Standards checklist: verb table half the rule cannot reach (01-naming.md:322) | read changed source | `buildProductionCustomDomain` returns a new value, `listSiteHostnames` returns an array, `toFullyQualifiedDomainName` returns the converted name | PASS |
| B11 | Standards checklist: `.core` vs `.utils` choice (02-purity-and-core-files.md:296) | read `infra/cdk/src/internal/site-hostnames.utils.ts` | hostnames and zones are infrastructure terms, not band vocabulary, so `.utils` is right | PASS |
| B12 | Standards checklist: test names state behaviour and condition (10-testing.md:225) | read new tests | e.g. `'refuses two hostnames in the shared zone, whose records would share one logical id'`, `'answers a write with a 308, so the method and body survive the move'` | PASS |
| B13 | Standards checklist: disable reasons are checkable claims (12-linting-and-gates.md:549) | read the two new disables | cf-canonical-host-redirect.test.ts:31 and retired-service-worker.test.ts (`no-implied-eval`) both say the string is the source shipped verbatim to the edge or browser, which a reader can check | PASS |

The remaining `reviewer` bullets (VOCABULARY/INVARIANTS, site and API rule duplication, derived types, Zod parsing, repositories, transactions, routes, 375 px, props, drags, mutations, forms, effects, styling, i18n, pre-commit checks) apply to no file in this diff.

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso/infra | `pnpm --filter @borso/infra exec vitest run --changed $(git rev-parse f26fd075…) --reporter=verbose` (6 files, 80 tests: `src/internal/site-hostnames.utils.test.ts`, `test/unit/cf-canonical-host-redirect.test.ts`, `test/unit/retired-service-worker.test.ts`, `test/unit/static-site.test.ts`, `test/unit/static-site-spa-fallback.test.ts`, `test/unit/previewable-app.test.ts`) | 0 | PASS |
| C02 | @borso/infra | same with `--coverage` (100% gate) | 0. `previewable-app.ts`, `static-site.ts`, `cf-canonical-host-redirect.ts` and `site-hostnames.utils.ts` all at 100/100/100/100 | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse f26fd075…) --coverage --reporter=verbose` (9 files, 109 tests, incl. `cdk/test/certificate-stack.test.ts`, `cdk/test/stack.test.ts`, `site/src/sw/service-worker.test.ts`, `api/src/bars/bar-search.adapter.test.ts`, `api/src/notifications/web-push.adapter.test.ts`) | 0 | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse f26fd075…) --reporter=verbose` | 0 (54 files, 550 tests) | PASS |
| C05 | root `scripts/` | `pnpm exec vitest run --changed $(git rev-parse f26fd075…) --reporter=verbose` (`scripts/preflight-cloudfront-aliases.test.ts`, `scripts/quality/quality-dashboard.core.test.ts`, `scripts/quality/quality-datasets.core.test.ts`) | 0 (3 files, 56 tests) | PASS |
| C06 | all gated files | `scripts/mutate-changed.sh $(git rev-parse f26fd075…)` | 0. 100% on `bar-search.adapter.ts` (49), `web-push.adapter.ts` (11), `quality-dashboard.core.ts` (555), `site-hostnames.utils.ts` (37); 0 survived | PASS |
| C07 | infra/cdk, apps/pragma, scripts | every `*.utils.ts` has a sibling `*.utils.test.ts` | loop over `git ls-files '*.utils.ts'` in the three trees printed no `MISSING` | PASS |
| C08 | prod deploy gate | `scripts/preflight-cloudfront-aliases.sh <HEAD prod synth>` against the live account (read-only) | 0: `[cf-aliases] OK all desired aliases free or owned by this stack.` (live `EA9JWWC01PDE` holds `pragma.borso.fr` and is owned by `pragma-prod`) | PASS |

## D. Test coverage of spec

3 use cases routed to /visual-validation; out of scope for this report.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 1: the **prod synth** gives the distribution the three aliases | `it('serves the new domain and every redirected one from the same distribution, so no alias moves')` at infra/cdk/test/unit/static-site.test.ts:441, asserting `Aliases: ['pragma-music.fr', 'pragma.borso.fr', 'www.pragma-music.fr']`, builds its own `customDomain` in the test. The pragma prod composition `buildProductionCustomDomain` (apps/pragma/cdk/bin/cdk.ts:77-98) runs in no test. `apps/pragma/cdk/test/stack.test.ts:439` passes no `customDomain` and asserts only `Match.arrayWith(['pragma-music.fr'])`. Failing case: delete `{ domainName: PRAGMA_DOMAINS.www, hostedZone: canonicalZone },` from bin/cdk.ts:94. `www.pragma-music.fr` then has a certificate SAN but no alias and no record, and every test still passes | FAIL (blocking) |
| D02 | Behaviour 1: `WEBAUTHN_ORIGIN` and `OAUTH_ISSUER` are `https://pragma-music.fr` | `it('passes the relying party of the stage a passkey is enrolled on')` at apps/pragma/cdk/test/stack.test.ts:313, `expect(variables.WEBAUTHN_ORIGIN).toBe(expectedOrigin);`; `it('tells the API which origin issues assistant tokens…')` at :331, `OAUTH_ISSUER: 'https://pragma-music.fr'` | PASS |
| D03 | Behaviour 1: the API's allowed origin is `https://pragma-music.fr` | **structural:** infra/cdk/src/constructs/previewable-app.ts:129-134 `allowedOrigins: [frontendOrigin({…}, props.domainName)]` takes the same function and the same `domainName` as `WEBAUTHN_ORIGIN` (apps/pragma/cdk/lib/stack.ts:137 `frontendOrigin(readNameContext(props), props.domainName)`), which D02 pins | PASS |
| D04 | Behaviour 2: GET on another host → `301`, same path and query | `it('moves a read on another host permanently, keeping its path and query')` at infra/cdk/test/unit/cf-canonical-host-redirect.test.ts:61, `headers: { location: { value: 'https://pragma-music.fr/setlists?tab=songs&tag=a&tag=b' } }` | PASS |
| D05 | Behaviour 2: HEAD → `301` | `it('redirects a HEAD with a 301 too')` at :78, `toMatchObject({ statusCode: 301 })` | PASS |
| D06 | Behaviour 2: any other method → `308` | `it('answers a write with a 308, so the method and body survive the move')` at :84, `statusCode: 308` | PASS |
| D07 | Behaviour 2: the canonical host is served, not redirected | `it('serves the canonical host through the wrapped function')` at :47, `toMatchObject({ uri: '/setlists/index.html' })` with host `Pragma-Music.fr` | PASS |
| D08 | Behaviour 3: the old host's `/sw.js` answers the retired worker, not a redirect | `it('serves the retired service worker on the old host instead of a redirect a browser would refuse')` at :106, `statusCode: 200` and `expect.stringContaining('unregister()')` | PASS |
| D09 | Behaviour 3: the retired worker drops push, deletes caches, unregisters, reloads its windows | `it('takes over at once, drops push and caches, unregisters, then reloads its windows')` at infra/cdk/test/unit/retired-service-worker.test.ts:77, `toStrictEqual(['skipWaiting','unsubscribe','delete pragma-v4-shell','unregister','navigate https://pragma.borso.fr/setlists'])` | PASS |
| D10 | Behaviour 4: the **prod template's** `pragma.borso.fr` records keep their logical ids and properties | `it('keeps the logical id of the record in the shared zone, so the old record is never replaced')` at infra/cdk/test/unit/static-site.test.ts:452 pins only the StaticSite rule (`toStrictEqual(['SiteAliasA', 'SiteAliasAAAA'])`) for an input the test builds. Nothing pins that pragma's prod composition puts the legacy host in the shared zone. Failing case: change bin/cdk.ts:93 to `{ domainName: PRAGMA_DOMAINS.legacy, hostedZone: <PRAGMA_HOSTED_ZONES.legacy imported> }`, which is the zone the certificate stack already uses for it. The prod template's records become `AppSiteAliasApragmaborsofr…`, CloudFormation creates a second record set for `pragma.borso.fr.` while the old one exists, and the deploy fails. Every test still passes. Byte identity was confirmed here only by hand (A08) | FAIL (blocking) |
| D11 | Behaviour 6: the worker caches the bundles `index.html` names on install | `it('caches the bundles the entry point names on install, so the first visit already works offline')` at apps/pragma/site/src/sw/service-worker.test.ts:34, `toEqual(['/', '/index.html', '/manifest.webmanifest', '/assets/index-Xz6wOtFh.js', '/assets/index-Ab12Cd34.css'])` | PASS |
| D12 | What members see once: old subscriptions are dropped, so nobody gets a notification twice | same test as D09, `'unsubscribe'` in the asserted sequence; `it('retires a worker that never subscribed to push')` at retired-service-worker.test.ts:89 | PASS |
| D13 | What members see once: the relying party id becomes `pragma-music.fr` | stack.test.ts:313, `expect(variables.WEBAUTHN_RELYING_PARTY_ID).toBe(new URL(expectedOrigin).hostname);` | PASS |
| D14 | Out of scope: event UIDs keep `pragma.borso.fr` | apps/pragma/api/src/concert-registrations/concert-calendar.core.test.ts:24 expects `` `UID:${SESSION_ID}@pragma.borso.fr` `` (untouched by the diff) | PASS |

D01 and D10 share one fix. Move `buildProductionCustomDomain` from `bin/cdk.ts` into `lib/` and assert on it in `stack.test.ts`, with the three aliases and the two legacy record logical ids.

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff f26fd075…HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The only module-level declarations added are `var` constants in the edge function (`var CANONICAL_HOST = …`, cf-canonical-host-redirect.code.js:1-4), which are evaluated per request and hold no state. bar-search.adapter.ts changes only the `NOMINATIM_USER_AGENT` string | PASS |

## Blocking findings

- B02: knip fails on the reviewed SHA with `Unused files (2)`, the two new `.code.js` edge sources. `3b22bf18` already fixes it after the reviewed SHA, so round 2 re-checks one row.
- D01: no test synthesizes pragma's prod composition. Dropping the `www.pragma-music.fr` entry from `bin/cdk.ts` passes every test.
- D10: no test pins that pragma's legacy host stays in the shared zone. Giving it its own zone import in `bin/cdk.ts` renames the live DNS records' logical ids, and every test still passes.

## Non-blocking findings

- B08: the header of `scripts/preflight-cloudfront-aliases.sh:12-13` still says it greps `Aliases.Items`, which this branch made false.
- B09: `certificate-stack.ts:42` claims `shared-account-stack`, whose shape (an account singleton publishing SSM parameters) it does not copy.

## Notes

- A00: the plan is absent, so the files were taken from the diff.
- The spec does not name several changes in the diff. The alias preflight's jq path moved from `.Aliases.Items` to `.Aliases`, which turns a gate that was a no-op on every app into a live one, and it gained the owned-distribution exemption. The diff also changes the VAPID subject, the Nominatim User-Agent and the quality-dashboard bug link. The spec is incomplete on these, and all of them pass their tests.
- Does CloudFront reject a method the behaviour does not allow before the viewer-request function runs? The default behaviour is `ALLOW_GET_HEAD`. If so, `POST https://pragma.borso.fr/setlists` answers `403`, not the `308` behaviour 2 states. Only `/api/*` and the assistant paths allow every method. This could not be checked without a deployed distribution.
- Are CloudFront Functions `querystring` values handed over percent-decoded? If they are, `?q=a%26b` on the old host would redirect to `?q=a&b`. A valueless `?flag` already becomes `?flag=` (cf-canonical-host-redirect.code.js:20).
- `Cache.addAll` rejects a list with two equal requests. If `index.html` ever names one `/assets/` path twice, `precacheShell` (sw.js:31) fails and the whole worker, push included, does not install. Today's `dist/index.html` names each asset once.
- The certificate crosses regions through a strong reference (the synth prints `crossStackReferencesDefaultStrong`). Will a later change that replaces the certificate, such as adding a SAN, be refused by the exports writer while `pragma-prod` still reads the old ARN?

## Verdict: FAIL
