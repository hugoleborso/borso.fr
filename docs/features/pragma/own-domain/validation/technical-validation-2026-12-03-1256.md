# Technical validation — pragma on pragma-music.fr

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (`docs/features/pragma/own-domain/plan/plan.md` does not exist)
- Branch: claude/ecstatic-galileo-jj81l4
- Base: e377fe7d2556fa2d6cebe2d1bd87fcca46a5ba35
- Run at: 2026-12-03T13:03:58Z
- Round: 1
- Reviewed: 34832de8885618dee975678b0a9dff9ca3d9fc26
- Touched workspaces: @borso-app/pragma, @borso/infra

The base is the SHA the earlier two-round review of this branch ended on (`technical-validation-2026-12-03-1238.md`). This round reads `git diff e377fe7d...34832de8`: five commits, no merge (`git rev-list --merges` prints nothing). The code change is two things. Behaviour 6 is new (passkeys keep `pragma.borso.fr` as relying party id, and the old host serves `/.well-known/webauthn`). Behaviour 7's worker now precaches each entry point asset once. Behaviours 1 to 5 are re-checked only where this diff touches their code, against a prod synth taken at HEAD. HEAD stayed at `34832de8` for the whole review, so every test ran in the working tree.

Probes, all removed, `git status --short` printing only the friction log afterwards:

- Planted failure. `apps/pragma/site/public/sw.js` taken from the base made `caches the bundles the entry point names on install…` fail with `InvalidStateError: addAll was given the same request twice`. The file was restored byte for byte.
- Prod synth. `STAGE=prod CDK_DEFAULT_ACCOUNT=123456789012 cdk synth --all -o <scratchpad>` exited 0. The API function reads `"WEBAUTHN_RELYING_PARTY_ID":"pragma.borso.fr","WEBAUTHN_ORIGIN":"https://pragma-music.fr","OAUTH_ISSUER":"https://pragma-music.fr"`. `/.well-known/webauthn` falls in the default behaviour, whose viewer-request function `AppSiteIndexRewriteFunction50DAB013` carries `var WEBAUTHN_RELATED_ORIGINS_DOCUMENT = "{\"origins\":[\"https://pragma-music.fr\"]}";`. The only `/.well-known` cache behaviour is `/.well-known/oauth-*`, which does not match it. The two edge functions weigh 3749 and 3492 bytes of `FunctionCode` (measured), under CloudFront's 10 KB function limit.

Pure deferrals skipped in category A: the three *Out of scope* bullets (visitor QR code, iCalendar UIDs, CSS-only fonts) and the *What members see once* bullets, which describe consequences, not code.

4 use cases routed to /visual-validation; out of scope for this report. They are the Chromium run of behaviour 3 (old worker gone about 3 s after the first visit), behaviour 5 (installability), behaviour 6's browser create and get across origins, and behaviour 7's offline reload after a first visit.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | `docs/features/pragma/own-domain/plan/plan.md` | file does not exist | UNVERIFIABLE (non-blocking) |
| A01 | Behaviour 1 | The prod composition still gives the distribution the three aliases and sets `WEBAUTHN_ORIGIN` and `OAUTH_ISSUER` to `https://pragma-music.fr` after the return shape changed | apps/pragma/cdk/bin/cdk.ts:77; apps/pragma/cdk/lib/stack.ts:233-234 | `...(stage === 'prod' ? buildPragmaProductionDomain({ app, appStack, account }) : {}),` / `WEBAUTHN_ORIGIN: siteOrigin.origin,` / `OAUTH_ISSUER: apiPublicOrigin(...)`. HEAD synth: `Aliases` = `["pragma-music.fr","pragma.borso.fr","www.pragma-music.fr"]` | PASS |
| A02 | Behaviour 2 | Every other path on the old host still answers 301 for GET/HEAD, 308 otherwise | infra/cdk/src/internal/cf-canonical-host-redirect.code.js:52-56, 74-77 | `if (WEBAUTHN_RELATED_ORIGINS_DOCUMENT !== null && request.uri === WEBAUTHN_RELATED_ORIGINS_PATH) {` / `return redirectResponse(request);` / `statusCode: isMethodKeptBy301 ? 301 : 308,` | PASS |
| A03 | Behaviour 3 | `/sw.js` on the old host still answers the retired worker | cf-canonical-host-redirect.code.js:71-73 | `if (RETIRED_SERVICE_WORKER_PATH !== null && request.uri === RETIRED_SERVICE_WORKER_PATH) {` / `return retiredServiceWorkerResponse();`. Checked before the new webauthn branch, so order does not change it | PASS |
| A04 | Behaviour 4 | `pragma.borso.fr` records keep their logical ids and properties | HEAD synth `pragma-prod.template.json` | `AppSiteAliasA846B9576` and `AppSiteAliasAAAA8DAC7399` present, `"Name":"pragma.borso.fr.","Type":"A"` / `"AAAA"`, aliased to `AppSiteDistribution0801ADE3`, zone from the shared SSM parameter. The diff does not touch the record code (`git diff --stat` on `apps/pragma/cdk/lib` lists only `stack.ts` and `production-domain.ts`, neither of which builds records) | PASS |
| A05 | Behaviour 6 | Relying party id stays `pragma.borso.fr` in prod | apps/pragma/cdk/lib/constructs/production-domain.ts:75; apps/pragma/cdk/lib/stack.ts:139, 232 | `passkeyRelyingPartyId: PRAGMA_DOMAINS.legacy,` / `return { origin, relyingPartyId: props.passkeyRelyingPartyId ?? new URL(origin).hostname };` / `WEBAUTHN_RELYING_PARTY_ID: siteOrigin.relyingPartyId,`. Preview and dev pass no `passkeyRelyingPartyId`, so they keep their own hostname | PASS |
| A06 | Behaviour 6 | The old host answers `/.well-known/webauthn` with `{"origins":["https://pragma-music.fr"]}` as `application/json`, not a redirect | production-domain.ts:73; cf-canonical-host-redirect.ts:31-33, 57-59; cf-canonical-host-redirect.code.js:4-5, 40-50 | `webAuthnRelatedOrigins: [\`https://${PRAGMA_DOMAINS.canonical}\`],` / `return origins === undefined ? null : JSON.stringify({ origins });` / `'content-type': { value: 'application/json' },` / `body: WEBAUTHN_RELATED_ORIGINS_DOCUMENT,` | PASS |
| A07 | Behaviour 6 | The related origins reach the edge function through the shared construct | infra/cdk/src/internal/site-hostnames.utils.ts:17, 35-37 | `readonly webAuthnRelatedOrigins?: readonly string[];` / `...(customDomain.webAuthnRelatedOrigins === undefined ? {} : { webAuthnRelatedOrigins: customDomain.webAuthnRelatedOrigins }),` | PASS |
| A08 | Behaviour 6 | The API verifies a ceremony with the RP id and the origin as two separate values, so `pragma.borso.fr` from `https://pragma-music.fr` is accepted | apps/pragma/api/src/auth/passkey.adapter.ts:88-89, 119-120 (unchanged) | `expectedOrigin: relyingParty.origin,` / `expectedRPID: relyingParty.id,` | PASS |
| A09 | Behaviour 7 | The worker precaches each asset `index.html` names, each once, so a repeated reference cannot fail the install | apps/pragma/site/public/sw.js:27-30 | `const entryPointAssets = new Set(` / `Array.from(html.matchAll(ENTRY_POINT_ASSET_PATTERN), (match) => match[1]),` / `await shellCache.addAll([...entryPointAssets]);` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 12 changed source and test files | exit 0, no output | PASS |
| B02 | Dead code | `pnpm knip` | exit 0, no finding | PASS |
| B03 | No abbreviations or one-letter locals; names carry intent | read in full | none found. New names: `passkeyRelyingPartyId`, `relyingPartyId`, `webAuthnRelatedOrigins`, `serializeWebAuthnRelatedOrigins`, `webAuthnRelatedOriginsResponse`, `PragmaProductionDomain`, `entryPointAssets` | PASS |
| B04 | Magic numbers and strings are named constants | read in full | `'cache-control': { value: 'max-age=300' },` at infra/cdk/src/internal/cf-canonical-host-redirect.code.js:46. The 300 s lifetime of the related origins document is a tuning choice written inline, beside a file whose paths and methods are named (`WEBAUTHN_RELATED_ORIGINS_PATH`, `METHODS_KEPT_BY_A_301`). Introduced: this branch; Fix size: one line | FAIL (non-blocking) |
| B05 | Type assertions only `as const` / `as unknown`; no `any` | `grep -nP '\bany\b'` on changed files; `^\+.*\bas [A-Za-z]` on the diff | no `any`; the only `as` match is the test title `…as their related origin` at production-domain.test.ts:107 | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read added lines | no indexed access added in TypeScript. `match[1]` at sw.js:28 is in a plain `.js` worker, and the pattern's one capture group always matches when the pattern does | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B08 | Standards checklist (01-naming): "a `build…` … returns what its verb says" | read in full | `export function buildPragmaProductionDomain(props: BuildPragmaProductionDomainProps): PragmaProductionDomain {` at production-domain.ts:33-35 builds and returns the domain wiring | PASS |
| B09 | Standards checklist (01-naming): "a comment documents something the code cannot say" | read in full | the diff adds no comment | PASS |
| B10 | Standards checklist (01-naming): a definition in `VOCABULARY.md` / a rule in `INVARIANTS.md` is still true | `grep -n -i "relying\|origin\|passkey"` in `apps/pragma/VOCABULARY.md`, `apps/pragma/api/src/auth/INVARIANTS.md` | no definition or invariant names the relying party id or its origin; `apps/pragma/README.md:3` already reads `Private PWA at \`pragma-music.fr\` (\`pragma.borso.fr\` and \`www.pragma-music.fr\` redirect to it)` | PASS |
| B11 | Standards checklist (10-testing): "a test name states the behaviour and the condition" | read added tests | `it('redirects the passkey origins path when no origin is listed', …)` at cf-canonical-host-redirect.test.ts:141; `it('only redirects when no worker is retired and no passkey origin is listed', …)` at site-hostnames.utils.test.ts:65 | PASS |
| B12 | Blueprint: file shape matches the `@FollowsBlueprint` it claims | `.claude/skills/blueprint/blueprint-index.md:78` | `// @FollowsBlueprint app-cdk-stack` at production-domain.ts:32, above a function that opens with `new Stack(props.app, CERTIFICATE_STACK_NAME, …)`. The blueprint says the stack function takes its scope "rather than a subclass of `Stack`, so the entry point keeps the stack identity". Introduced: pre-existing (before this base, flagged as B08 in `technical-validation-2026-12-03-1238.md`); Fix size: one file | FAIL (non-blocking) |
| B13 | Every `*.utils.ts` in the touched workspaces has a sibling test | loop over `git ls-files 'infra/cdk/**/*.utils.ts' 'apps/pragma/**/*.utils.ts'` | no missing sibling | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse e377fe7d) --coverage --reporter=verbose` (4 files, 82 tests: `cdk/test/production-domain.test.ts`, `cdk/test/stack.test.ts`, `site/src/sw/service-worker.test.ts`, `site/src/lib/design-tokens.utils.test.ts`) | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse e377fe7d) --reporter=verbose` | 0 | UNVERIFIABLE |
| C03 | @borso/infra | `pnpm --filter @borso/infra exec vitest run --changed $(git rev-parse e377fe7d) --reporter=verbose` (5 files, 80 tests: `src/internal/site-hostnames.utils.test.ts`, `test/unit/cf-canonical-host-redirect.test.ts`, `test/unit/previewable-app.test.ts`, `test/unit/static-site.test.ts`, `test/unit/static-site-spa-fallback.test.ts`) | 0 | PASS |
| C04 | @borso/infra | same with `--coverage --coverage.include=src/internal/cf-canonical-host-redirect.ts --coverage.include=src/internal/site-hostnames.utils.ts` | 0; both files 100/100/100/100 | PASS |
| C05 | @borso/infra | `scripts/mutate-changed.sh $(git rev-parse e377fe7d) infra/cdk` (`site-hostnames.utils.ts`, 41 mutants) | 0; 41 killed, 0 survived, score 100.00 | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 1: the prod composition gives the distribution the three aliases | `it('answers the new domain, the old host and www from one distribution')` at apps/pragma/cdk/test/production-domain.test.ts:75, `Aliases: ['pragma-music.fr', 'pragma.borso.fr', 'www.pragma-music.fr'],` (:78) | PASS |
| D02 | Behaviour 1: prod sets `WEBAUTHN_ORIGIN` to `https://pragma-music.fr` through the real prod composition | `it('keeps passkeys on pragma.borso.fr and lists pragma-music.fr as their related origin')` at production-domain.test.ts:107, `WEBAUTHN_ORIGIN: 'https://pragma-music.fr',` (:113) | PASS |
| D03 | Behaviour 1: prod sets `OAUTH_ISSUER` to `https://pragma-music.fr` | `it('tells the API which origin issues assistant tokens and which serves the consent page')` at apps/pragma/cdk/test/stack.test.ts:331, `OAUTH_ISSUER: 'https://pragma-music.fr',` (:333) | PASS |
| D04 | Behaviour 2: GET on the old host answers 301 to the same path and query | `it('moves a read on another host permanently, keeping its path and query')` at infra/cdk/test/unit/cf-canonical-host-redirect.test.ts:65, `headers: { location: { value: 'https://pragma-music.fr/setlists?tab=songs&tag=a&tag=b' } },` (:78) | PASS |
| D05 | Behaviour 2: HEAD answers 301 | `it('redirects a HEAD with a 301 too')` at :82, `statusCode: 301,` (:84) | PASS |
| D06 | Behaviour 2: any other method answers 308 | `it('answers a write with a 308, so the method and body survive the move')` at :88, `statusCode: 308,` (:94) | PASS |
| D07 | Behaviour 3: the old host's `/sw.js` answers the retired worker, not a redirect | `it('serves the retired service worker on the old host instead of a redirect a browser would refuse')` at :110, `statusCode: 200,` (:113) and `expect(response).toHaveProperty('body', expect.stringContaining('unregister()'));` (:119) | PASS |
| D08 | Behaviour 3: the retired worker drops the subscription, deletes caches, unregisters, reloads windows | `it('takes over at once, drops push and caches, unregisters, then reloads its windows')` at infra/cdk/test/unit/retired-service-worker.test.ts:77, `expect(scope.calls).toStrictEqual(['skipWaiting', 'unsubscribe', 'delete pragma-v4-shell', 'unregister', 'navigate https://pragma.borso.fr/setlists'])` (:80-86) | PASS |
| D09 | Behaviour 3: the prod composition retires the worker at `/sw.js` | `it('retires the old worker at /sw.js on the old host')` at production-domain.test.ts:101, `expect(JSON.stringify(readTemplates().appTemplate.toJSON())).toContain(` (:102) | PASS |
| D10 | Behaviour 4: the `pragma.borso.fr` records keep their logical ids | `it('keeps the live pragma.borso.fr records under their logical ids, so the deploy never recreates them')` at production-domain.test.ts:83, `expect(recordIdsNamed(readTemplates().appTemplate, 'pragma.borso.fr.')).toStrictEqual(` (:84) | PASS |
| D11 | Behaviour 6: the relying party id stays `pragma.borso.fr` in prod | `it('keeps passkeys on pragma.borso.fr and lists pragma-music.fr as their related origin')` at production-domain.test.ts:107, `WEBAUTHN_RELYING_PARTY_ID: 'pragma.borso.fr',` (:112) | PASS |
| D12 | Behaviour 6: the old host answers `/.well-known/webauthn` with the document as `application/json`, status 200 | `it('lists the related passkey origins on the old host, so its passkeys keep working on the new one')` at cf-canonical-host-redirect.test.ts:132, `headers: { 'content-type': { value: 'application/json' } },` (:136) and `expect(response).toHaveProperty('body', '{"origins":["https://pragma-music.fr"]}');` (:138) | PASS |
| D13 | Behaviour 6: the prod composition puts that document in the edge function | production-domain.test.ts:107, `expect(JSON.stringify(appTemplate.toJSON())).toContain(JSON.stringify(asFunctionSource).slice(1, -1),` (:119-121) | PASS |
| D14 | Behaviour 6: the related origins pass through the shared construct, and their absence leaves a plain redirect | `it('redirects to the canonical host, retires the named worker and lists the passkey origins')` at infra/cdk/src/internal/site-hostnames.utils.test.ts:57, `webAuthnRelatedOrigins: ['https://pragma-music.fr'],` (:61); `it('redirects the passkey origins path when no origin is listed')` at cf-canonical-host-redirect.test.ts:141, `expect(response).toMatchObject({ statusCode: 301 });` (:148) | PASS |
| D15 | Behaviour 7: the worker caches the bundles `index.html` names at install, each once, even when `index.html` names one twice | `it('caches the bundles the entry point names on install, so the first visit already works offline')` at apps/pragma/site/src/sw/service-worker.test.ts:34, with `'<link rel="modulepreload" href="/assets/index-Xz6wOtFh.js">'` (:38) repeating the script, the fake `if (new Set(keys).size !== keys.length) { throw new Error('InvalidStateError: …') }` (service-worker.test-utils.ts:103-104), and `.toEqual(['/', '/index.html', '/manifest.webmanifest', '/assets/index-Xz6wOtFh.js', '/assets/index-Ab12Cd34.css'])` (:52-58). Planted base `sw.js` fails it (measured) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff e377fe7d...HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts'` prints nothing. The module-level `var`s added to `cf-canonical-host-redirect.code.js:4-5` are constants filled at synth; a CloudFront Function keeps no state between requests. The worker change keeps nothing beyond the Cache Storage it already wrote | PASS |

## Blocking findings

- none

## Non-blocking findings

- B04: `max-age=300` at `cf-canonical-host-redirect.code.js:46` is an inline tuning value; a named `var` beside `WEBAUTHN_RELATED_ORIGINS_PATH` would say what the 300 s is for.
- B12: `production-domain.ts:32` claims `app-cdk-stack` for a function that creates and names the `pragma-prod-certificate` stack itself. Pre-existing, raised again because the file was read in full.

## Notes

- A00 is UNVERIFIABLE because the plan does not exist. The spec is short form, and categories A and D were built from its *Behaviours* bullets.
- C02 is UNVERIFIABLE. The e2e `--changed` run exited 0 having selected no test file. That is expected, because the diff changes no file under `apps/pragma/api/`. A08's claim that the API accepts a ceremony whose origin differs from its RP id rests on the unchanged adapter lines it quotes, not on an e2e run this round.
- `apps/pragma/cdk/test/stack.test.ts:313-328` (`passes the relying party of the stage a passkey is enrolled on`) still expects the prod relying party id to be `new URL('https://pragma-music.fr').hostname`. It passes because that test builds the stack without `passkeyRelyingPartyId`. Real prod sets `pragma.borso.fr` (D11). Should the test name or its prod case say it covers the default rather than prod?
- The related origins document is served with `max-age=300`. Should it stay cacheable once the operator moves the RP id, or does nothing ever change it?

## Verdict: PASS_EXCEPT_UNVERIFIABLE
