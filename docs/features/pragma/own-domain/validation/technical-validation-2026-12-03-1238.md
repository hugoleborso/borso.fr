# Technical validation — pragma on pragma-music.fr

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: absent (`docs/features/pragma/own-domain/plan/plan.md` does not exist)
- Branch: claude/ecstatic-galileo-jj81l4
- Base: f26fd07568ff1ab5ccdad25575694a845732828f
- Run at: 2026-12-03T12:41:53Z
- Round: 2
- Reviewed: e377fe7d2556fa2d6cebe2d1bd87fcca46a5ba35
- Touched workspaces: @borso-app/pragma, root (`knip.json`, `scripts/`)

Round 2 reads `git diff bc3bd198..e377fe7d` (three commits, no merge). HEAD stayed at `e377fe7d` for the whole review, so every test ran in the working tree.

New scope since round 1, walked in categories A and D: `apps/pragma/cdk/lib/constructs/production-domain.ts` and `apps/pragma/cdk/test/production-domain.test.ts` are new files, replacing `certificate-stack.ts` and its test. `6dd59a4d` adds `WEBAUTHN_RELYING_PARTY_ID=localhost WEBAUTHN_ORIGIN=http://localhost:5174` to the `dev:api` script, which the spec does not name (see Notes).

Two probes, both restored, with `git status --short` printing nothing afterwards:

- Planted failures. Deleting `{ domainName: PRAGMA_DOMAINS.www, hostedZone: canonicalZone },` from production-domain.ts:64 fails 2 of 5 tests. Giving `pragma.borso.fr` its own `HostedZone.fromHostedZoneAttributes(props.appStack, "LegacyZone", PRAGMA_HOSTED_ZONES.legacy)` fails `keeps the live pragma.borso.fr records under their logical ids…`.
- Template identity. `STAGE=prod CDK_DEFAULT_ACCOUNT=123456789012 cdk synth --all` was run at HEAD, then with `bin/cdk.ts` and `certificate-stack.ts` taken from `bc3bd198`. `jq -S` comparison found `pragma-prod`, `pragma-prod-certificate` and `pragma-cluster` identical.

3 use cases routed to /visual-validation; out of scope for this report (unchanged since round 1).

## A. Correctness vs spec

New code only. Round-1 rows A02, A04 to A07 and A09 to A12 cover files this round did not change.

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | Plan | plan absent; files taken from the diff | `docs/features/pragma/own-domain/plan/plan.md` | file does not exist | UNVERIFIABLE (non-blocking) |
| A01 | Behaviour 1 | The prod distribution answers the three names | apps/pragma/cdk/lib/constructs/production-domain.ts:63-64; bin/cdk.ts | `{ domainName: PRAGMA_DOMAINS.legacy },` / `{ domainName: PRAGMA_DOMAINS.www, hostedZone: canonicalZone },` / `? { customDomain: buildPragmaProductionDomain({ app, appStack, account }) }`. HEAD prod template identical to round 1's (`Aliases` = three names) | PASS |
| A03 | Behaviour 1 | One certificate covers the three names | production-domain.ts:31, 46-47 | `new Stack(props.app, CERTIFICATE_STACK_NAME, {` / `domainName: PRAGMA_DOMAINS.canonical,` / `subjectAlternativeNames: [PRAGMA_DOMAINS.www, PRAGMA_DOMAINS.legacy],`. `pragma-prod-certificate` template identical to round 1's | PASS |
| A06 | Behaviour 3 | The old host's `/sw.js` answers the retired worker | production-domain.ts:8, 66 | `const RETIRED_SERVICE_WORKER_PATH = '/sw.js';` / `retiredServiceWorkerPath: RETIRED_SERVICE_WORKER_PATH,` | PASS |
| A08 | Behaviour 4 | `pragma.borso.fr` stays in the shared zone, so its records keep their logical ids | production-domain.ts:63 | `{ domainName: PRAGMA_DOMAINS.legacy },` (no `hostedZone`, so the shared zone and the suffix-free ids apply) | PASS |

## Round-1 findings

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B02 (knip fails on the two `.code.js` edge sources) | `3b22bf18` knip.json:168-169 `"src/internal/cf-canonical-host-redirect.code.js",` / `"src/internal/retired-service-worker.code.js",`. `pnpm exec knip` at e377fe7d exits 0 | PASS |
| R02 | D01 (no test synthesizes pragma's prod composition) | `e377fe7d` apps/pragma/cdk/test/production-domain.test.ts:75-78 `it('answers the new domain, the old host and www from one distribution'` asserting `Aliases: ['pragma-music.fr', 'pragma.borso.fr', 'www.pragma-music.fr']`. Dropping the www entry fails it (planted, 2 failed) | PASS |
| R03 | D10 (no test pins the legacy record logical ids of the prod composition) | `e377fe7d` production-domain.test.ts:83-86 `expect(recordIdsNamed(readTemplates().appTemplate, 'pragma.borso.fr.')).toStrictEqual(LIVE_LEGACY_RECORD_IDS)` with `['AppSiteAliasA846B9576', 'AppSiteAliasAAAA8DAC7399']` at :21. Moving the legacy host to its own zone fails it (planted, 1 failed) | PASS |
| R04 | B08 (preflight header says `Aliases.Items`), dismissed as fixed in the `e377fe7d` message | scripts/preflight-cloudfront-aliases.sh:12-14 `The script reads the Aliases array of every CloudFront::Distribution resource it finds.` matches line 61 `.value.Properties.DistributionConfig.Aliases // []` | PASS |
| R05 | B09 (certificate stack claims `shared-account-stack`), claimed fixed in the `e377fe7d` message as "a plain function on app-cdk-stack, not a Stack subclass" | production-domain.ts:27-28 `// @FollowsBlueprint app-cdk-stack` / `export function buildPragmaProductionDomain(`. The claim holds: the subclass and the `shared-account-stack` marker are gone. The new claim's fit is B08 below | PASS |
| R06 | Commit message `e377fe7d`: "The prod templates are identical to before." | prod synth at HEAD vs `bc3bd198`'s composition, `jq -S` + `cmp`: `pragma-prod identical`, `pragma-prod-certificate identical`, `pragma-cluster identical` | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware apps/pragma/cdk/bin/cdk.ts apps/pragma/cdk/lib/constructs/production-domain.ts apps/pragma/cdk/test/production-domain.test.ts` | exit 0, no output | PASS |
| B02 | Knip clean | `pnpm exec knip` | exit 0, no output | PASS |
| B03 | No abbreviations / 1-letter locals | read production-domain.ts and bin/cdk.ts in full | none found | PASS |
| B04 | Magic numbers and strings are named constants | read in full | `CERTIFICATE_REGION`, `CERTIFICATE_STACK_NAME`, `RETIRED_SERVICE_WORKER_PATH`, `PRAGMA_DOMAINS`, `PRAGMA_HOSTED_ZONES` at production-domain.ts:6-19. Remaining strings are construct ids (`'CanonicalZone'`, `'LegacyZone'`, `'Certificate'`) | PASS |
| B05 | Assertions limited to `as const` / `as unknown`, no `any` | `grep -nP '\bany\b\| as [A-Za-z]'` | only `} as const;` at production-domain.ts:14, 19 and `import * as path` | PASS |
| B06 | `noUncheckedIndexedAccess` honoured | read in full | no index access in changed source | PASS |
| B07 | `useEffect` is a smell | `grep -nE '\buseEffect\('` | none found | PASS |
| B08 | Blueprint claim: `@FollowsBlueprint app-cdk-stack` must copy that blueprint | read production-domain.ts against blueprint-index.md:78 | The blueprint is "a plain function taking its scope in the props rather than a subclass of `Stack`, so the entry point keeps the stack identity". `const certificateStack = new Stack(props.app, CERTIFICATE_STACK_NAME, {` at production-domain.ts:31 creates and names a stack inside the function, so the entry point no longer owns that stack's identity (`pragma-prod-certificate` is fixed in the module). Introduced: this branch; Fix size: one file (take the certificate stack, or its name, from `bin/cdk.ts`) | FAIL (non-blocking) |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed $(git rev-parse bc3bd198) --coverage --reporter=verbose` (1 file, 5 tests: `cdk/test/production-domain.test.ts`) | 0 | PASS |
| C02 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core cdk/test --reporter=verbose` (2 files, 39 tests, incl. the unchanged `cdk/test/stack.test.ts`) | 0 | PASS |
| C03 | root `scripts/` | `pnpm exec vitest run scripts/preflight-cloudfront-aliases.test.ts --reporter=verbose` (1 file, 3 tests). `--changed` selected no file for the `.sh` change, so the test was named explicitly | 0 | PASS |
| C04 | all gated files | `git diff --name-only bc3bd198..HEAD` holds no `.core`, `.utils` or `.adapter` file, and no new `*.utils.ts` | n/a | PASS |

`pnpm --filter @borso-app/pragma run test:e2e --changed $(git rev-parse bc3bd198)` exited 0 with `No test files found`. No API file changed since round 1, so no row is claimed for it. `infra/cdk` has no source change since round 1 (only the root `knip.json` names its files), so it was not rerun.

## D. Test coverage of spec

Rows for the new file. Round-1 rows D02 to D09 and D11 to D14 cite tests this round did not change.

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | Behaviour 1: the prod composition gives the distribution the three aliases | `it('answers the new domain, the old host and www from one distribution')` at apps/pragma/cdk/test/production-domain.test.ts:75, `Aliases: ['pragma-music.fr', 'pragma.borso.fr', 'www.pragma-music.fr'],` (:78) | PASS |
| D01b | Behaviour 1: `pragma-music.fr` and `www` get records in their own zone | `it('points the new domain and its www at the distribution from their own zone')` at :89, `hasResourceProperties('AWS::Route53::RecordSet', { Name: name, Type: type, HostedZoneId: 'Z083655530XO6MOOVOS1Q' })` for A and AAAA of both names | PASS |
| D01c | Behaviour 1: one certificate covers the three names, each validated in its zone | `it('certifies all three names, each validated in the zone that holds it')` at :107, `SubjectAlternativeNames: ['www.pragma-music.fr', 'pragma.borso.fr'],` (:112) and the three `DomainValidationOptions` | PASS |
| D08b | Behaviour 3: the prod composition retires the worker at `/sw.js` | `it('retires the old worker at /sw.js on the old host')` at :101, `toContain('var RETIRED_SERVICE_WORKER_PATH = \\"/sw.js\\"')` (:102-103) | PASS |
| D10 | Behaviour 4: the prod template's `pragma.borso.fr` records keep their logical ids | `it('keeps the live pragma.borso.fr records under their logical ids, so the deploy never recreates them')` at :83, `toStrictEqual(LIVE_LEGACY_RECORD_IDS)` (:84) | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | none | Does the diff write to a database or keep state? | `git diff bc3bd198..HEAD -- '*.service.ts' '*.repository.ts' '*.controller.ts' \| wc -l` prints `0`. The only module-level `new Map` is `const synthesized = new Map<'prod', ProductionTemplates>();` at production-domain.test.ts:28, a test-file synth memo, not API state | PASS |

## Blocking findings

- none

## Non-blocking findings

- B08: `production-domain.ts:31` creates and names the `pragma-prod-certificate` stack inside a function that claims `app-cdk-stack`, whose shape leaves stack identity to the entry point.

## Notes

- A00: the plan is absent, so the files were taken from the diff.
- The spec does not name the `dev:api` change in `6dd59a4d`. The variable names it sets match what the API reads (`'WEBAUTHN_RELYING_PARTY_ID'` and `'WEBAUTHN_ORIGIN'` at apps/pragma/api/src/auth/auth.environment.ts:8-9). The commit's claim that `POST /api/me/passkeys/options` now answers 200 under `pnpm dev` was not probed here.
- Round-1 notes on CloudFront method filtering before the viewer-request function, percent-decoded query strings, duplicate `/assets/` entries in `Cache.addAll`, and the strong cross-region certificate reference cover code this round did not change and stay open as questions.

## Verdict: PASS_EXCEPT_UNVERIFIABLE
