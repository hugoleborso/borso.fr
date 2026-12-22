# Technical validation — Talos no longer serves its remote MCP connector

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: none (Tier 1)
- Branch: claude/talos-remove-mcp-a8b8a8
- Base: a28304e8fb038f052306bb2c9e59400615250bd5
- Run at: 2026-12-22T01:13:22Z
- Round: 1
- Reviewed: f419c9f0514837e88c23047637017d9432bc5dda
- Touched workspaces: @borso-app/talos, @borso-app/pragma, @borso/shared

0 use cases routed to /visual-validation; out of scope for this report. Files are taken from the diff. The spec's *Out of scope* bullets are deferrals and get no row.

"Probe" below means a throwaway test the validator wrote, ran in its own worktree and deleted. It shows the behaviour is right today. It does not count as coverage.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | B1 | No route at `/mcp`, `/oauth/*`, `/.well-known/*`, `/api/oauth/*`; 404 with or without a session | apps/talos/api/src/app.ts:35 | The last mount is `.route('/api/agent', buildAgentRouter());`, and no session gate sits at the root. Probe: GET, POST and DELETE signed in on eight such paths all answered 404 | PASS |
| A02 | B2 | CloudFront sends only `/api/*` to the API; no `OAUTH_ISSUER` | apps/talos/cdk/lib/stack.ts:32 | `extraPathPatterns: ASSISTANT_PATH_PATTERNS` and ``OAUTH_ISSUER: `https://${props.domainName}` `` are both deleted; `environment` keeps `GITHUB_REPO`, `TALOS_SSM_PREFIX`, `TALOS_RP_ID` and the Sentry keys | PASS |
| A03 | B3 | `/api/agent/*` keeps routes, inputs, answers and three tokens | apps/talos/api/src/agent/agent-token.core.ts:4 | `AGENT_TOKEN_NAMES = ['lecture', 'build', 'mac'] as const`; `agent.controller.ts` is not in the diff, and `agent.schema.ts` loses only the connector's tool inputs | PASS |
| A04 | B3 | `GET /api/agent/context` is the same byte for byte | apps/talos/api/src/memory/memory-context.core.ts | `composeContext` and every helper it calls are untouched by the diff. `PREFERENCE_SLUG_PREFIX = 'preferences/'` moved into memory-read.service.ts with the value it had in `activation.core.ts` | PASS |
| A05 | B3 | Documents `talos/*` and states `mcp-runs.*` stay readable | apps/talos/api/src/memory/memory-read.service.ts | `readMemoryDocument` and `readMemoryState` look up any slug or key: `const document = await findDocumentBySlug(slug)`, `const state = await findStateByKey(key)` | PASS |
| A06 | B4 | Better Auth base URL is `https://talos.borso.fr`, derived from `TALOS_RP_ID` | apps/talos/api/src/auth/auth.core.ts:39 | ``return `https://${relyingPartyId}` `` through `selectSiteOrigin`, read as `baseUrl: relyingParty.siteOrigin` in account-handling.adapter.ts | PASS |
| A07 | B4 | Session, cookie and passkey flows unchanged, open sessions kept | apps/talos/api/src/auth/account-handling.adapter.ts | `session: selectSessionSettings(...)`, the tables and the signing secret are untouched. The sign-in attempt key is still the bare `hashIp(clientAddress)` | PASS |
| A08 | B5 | Réglages shows Scan, passkeys, notifications, sign-out, in that order | apps/talos/site/src/components/organisms/SettingsOverview.tsx:26 | `<ScanSettings /> <PasskeySettings /> <NotificationSettings /> <SessionSettings />`. Probe: headings are `Scan, Passkeys, Notifications, Session` | PASS |
| A09 | B6 | `/oauth/consent` behaves as an unknown address | apps/talos/site/src/App.tsx:122 | `<Route path="*" element={<Navigate to="/" replace />} />` under `RequireSession`. Probe: signed in lands on `/`, signed out lands on `/login` | PASS |
| A10 | B7 | A decision still fires the routine; Lancements still lists stored runs | apps/talos/api/src/routine/routine.service.ts | `fireRoutine('proposition', memorySlug, { choice })` is unchanged; `listNewestRoutineRuns(RECENT_ROUTINE_RUN_LIMIT)` filters on no trigger (see Notes on the limit of 20) | PASS |
| A11 | B8 | Service worker keeps `/api/auth/` and `/api/push/` uncached | apps/talos/site/public/sw.js:8 | `const UNCACHED_API_PREFIXES = ['/api/auth/', '/api/push/'];` | PASS |
| A12 | B9 | No migration added; `drizzle-kit generate` finds nothing | apps/talos/api/src/auth/auth.schema.ts:45 | The four OAuth tables moved with identical columns and indexes. `pnpm --filter @borso-app/talos run db:generate` printed `No schema changes, nothing to migrate` and wrote no file | PASS |
| A13 | B10 | pragma keeps its connector and its answers | apps/pragma/api/src/oauth/ | The moved modules differ from their originals only in import paths. `buildOAuthServerOptions` and `buildOAuthServerPlugin` are verbatim copies | PASS |
| A14 | B10 | The moved code lives in `api/src/oauth/` and `api/src/helpers/crypto/` | apps/pragma/api/src/auth/oauth-resource.repository.ts:1 | `ensureOAuthResource` went to `api/src/auth/`, a third folder the spec does not name. Behaviour is unaffected. Either the spec sentence or the file's place is wrong. Fix size: one line in the spec | FAIL (non-blocking) |
| A15 | B10 | Every shared module has two importing apps, with no exception in the gate | scripts/quality/check-shared-package-admission.ts | Exit 0: `every module of packages/shared is imported by 2 apps or more`; the script is not in the diff | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 73 changed `.ts`, `.tsx`, `.js` files | exit 0, no output | PASS |
| B02 | Names carry intent | `grep -nE 'const [a-z]\b\|\(([a-z])\) =>'` on changed files, and full read | none found | PASS |
| B03 | Magic values are named constants | full read | `AUTHORIZATION_CODE_LIFETIME_SECONDS = 60`, `DEVELOPMENT_SITE_ORIGIN` | PASS |
| B04 | No `any`, no type assertion | `\bany\b` and `as X` on changed files | matches are test titles, `expect.any(…)` and `as const` only | PASS |
| B05 | `noUncheckedIndexedAccess` | full read, and `typecheck` on the three workspaces | exit clean; `owner?.userId ?? null`, `rows[0] ?? null` | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` on changed files | none found | PASS |
| B07 | Standards checklist, all `reviewer` bullets | changed sources, `VOCABULARY.md` and `INVARIANTS.md` read | The removed vocabulary terms and the removed consent invariant match removed code; no other finding | PASS |
| B08 | No unused code or dependency left | `pnpm exec knip` | exit 0 | PASS |

## C. Tests pass

`<base>` is a28304e8fb038f052306bb2c9e59400615250bd5.

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed <base> --coverage --reporter=verbose` (55 files, 391 tests, coverage 100%) | 0 | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed <base> --reporter=verbose` (33 files, 251 tests) | 0 | PASS |
| C03 | @borso-app/pragma | `pnpm --filter @borso-app/pragma exec vitest run --project core --changed <base> --coverage --reporter=verbose` (11 files, 66 tests, coverage 100%) | 0 | PASS |
| C04 | @borso-app/pragma | `pnpm --filter @borso-app/pragma run test:e2e --changed <base> --reporter=verbose` (56 files, 608 tests) | 0 | PASS |
| C05 | @borso/shared | `pnpm --filter @borso/shared exec vitest run --changed <base> --coverage --reporter=verbose` (2 files, 16 tests, coverage 100%) | 0 | PASS |
| C06 | talos and pragma, lockfile moved | `pnpm --filter <pkg> exec vitest run --project core` (talos 1523 tests, pragma 4971 tests) | 0 | PASS |
| C07 | skull-king and last-loop-lepin, importers of the changed shared factory | `pnpm --filter <pkg> exec vitest run --project core --changed <base> --reporter=verbose` (11 and 12 tests) | 0 | PASS |
| C08 | @borso-app/talos | `scripts/mutate-changed.sh <base> apps/talos` (284 mutants killed, 0 survived) | 0 | PASS |
| C09 | @borso-app/pragma | `scripts/mutate-changed.sh <base> apps/pragma packages/shared`, pragma run (174 killed, 0 survived) | see C10 | PASS |
| C10 | @borso/shared | Same command, shared run. 3 mutants survive in `packages/shared/account-handling/account-handling.adapter.ts`, score 72.73 on that file. Line 61: `provider: 'pg'` → `provider: ""`. Line 60: the whole `drizzleAdapter` options object → `{}`. Line 62: `schema: { ...options.tables }` → `schema: {}`. The branch deleted the one shared test that wrote through this adapter, `reaches the auth_ tables and hands JSON fields to jsonText as values, never as strings`. `.github/workflows/ci.yml:448` runs this script on the pull request with no path filter, so CI will fail | 1 | FAIL (blocking) |
| C11 | talos, pragma, shared | Every `*.utils.ts` has a sibling `*.utils.test.ts` | n/a | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | B1: the removed paths answer 404 without a session | `answers 404 to %s %s` at apps/talos/api/src/app.test.ts:21, `expect(response.status).toBe(404)`, over seven paths covering all four families | PASS |
| D02 | B1: the same with a session | **structural:** apps/talos/api/src/app.ts:35 mounts no router and no session middleware on those paths, so a cookie is never read. The signed-in probe answered 404 | PASS |
| D03 | B2: CloudFront sends only `/api/*` | `sends /api/* to the API and no other path` at apps/talos/cdk/test/stack.test.ts:77, a `CacheBehaviors` array of one entry, `PathPattern: '/api/*'` | PASS |
| D04 | B2: the Lambda has no `OAUTH_ISSUER` | None. `tells the api which repository, parameter prefix and relying party it serves` (stack.test.ts:69) uses `toMatchObject`, which still passes if `OAUTH_ISSUER` comes back. The variable is absent today (A02), and no code reads it | FAIL (non-blocking) |
| D05 | B3: routes, inputs and answers kept | `describe('/api/agent')` at apps/talos/api/src/agent/agent.controller.test.ts:91, unchanged by the diff and green | PASS |
| D06 | B3: the three tokens | `accepts each Authorization header the development server prints, as its own token` at agent-development-tokens.controller.test.ts:21, and `selectAgentTokenName` in agent-token.core.test.ts | PASS |
| D07 | B3: the context text, byte for byte | `writes the exact document` at apps/talos/api/src/memory/memory-context.core.test.ts, `expect(composeContext(small, NOW, 80_000)).toBe([…].join('\n'))` | PASS |
| D08 | B3: `talos/*` and `mcp-runs.*` readable | **structural:** `findDocumentBySlug(slug)` and `findStateByKey(key)` in memory-read.service.ts have no prefix rule. The same path is asserted for other keys by `serves the context, the documents, the state and the export` at agent.controller.test.ts:402 | PASS |
| D09 | B4: sign-in | `signs in with a registered passkey and records its counter` at apps/talos/api/src/auth/auth.controller.test.ts:285 | PASS |
| D10 | B4: passkey registration and the cookie | `registers a passkey with the code and signs the owner in with a strict cookie` at auth.controller.test.ts:181, `expect(setCookie).toMatch(/SameSite=Strict/)` | PASS |
| D11 | B4: passkey removal | `removes a passkey while another one remains` at auth.controller.test.ts:452 | PASS |
| D12 | B4: sign-out | `forgets the session and clears the cookie` at auth.controller.test.ts:523, `toMatch(/talos_session=;/)` | PASS |
| D13 | B4: a session opened before the deployment stays open | **structural:** the cookie name, `auth_session` and `auth_signing_secret` are untouched. `lets a signed-in owner through` at auth.controller.test.ts:549 accepts a cookie built from the stored session and secret | PASS |
| D14 | B4: base URL from `TALOS_RP_ID` | `builds one talos instance on the site origin, with passkeys for the owner` in account-handling.adapter.test.ts, `baseUrl: SITE_ORIGIN`; and `is the https origin of the relying party everywhere but on a laptop` in auth.core.test.ts | PASS |
| D15 | B5: four blocks in order, never « Assistants connectés » | Partial. `lists the passkeys in the settings and signs out back to the sign-in screen` at apps/talos/site/src/App.test.tsx:247 compares `.slice(0, 2)` to `['Scan', 'Passkeys']`. Swapping Notifications and Session, or adding a block after the passkeys, keeps it green. The probe without the slice passed. Fix size: one line | FAIL (non-blocking) |
| D16 | B6: `/oauth/consent` signed in goes to « Jour », signed out to sign-in | None. The old consent test was removed, and no test opens an unknown address of the app. If the `path="*"` route were deleted, `/oauth/consent` would show a blank screen with every test green. Both probes passed today | FAIL (non-blocking) |
| D17 | B7: a decision fires the routine | `records the decision in the memory and fires the routine with the slug` at apps/talos/api/src/proposals/proposals.controller.test.ts:316, `expect(fetcher).toHaveBeenCalledWith(FIRE_URL, …)` | PASS |
| D18 | B7: runs the connector started stay listed | `answers the 20 most recent runs, newest first, the runs of the former Message screen included` at apps/talos/api/src/routine/routine.controller.test.ts:26. Connector runs are stored with the same trigger, `message` | PASS |
| D19 | B8: `/api/auth/` and `/api/push/` uncached | `leaves writes, sign-in and push routes to the network` at apps/talos/site/src/sw/service-worker.test.ts:94, `.toBeUndefined()` | PASS |
| D20 | B8: other reads and screens served as before | `answers an API read from the network and keeps a copy` (:61) and `answers a navigation from the network and stores it as the entry point` (:101) | PASS |
| D21 | B9: OAuth definitions stay, no migration | `keeps the unique indexes of the stored grants, so no migration drops them` at apps/talos/api/src/auth/auth.schema.test.ts; the generate run of A12 covers the columns | PASS |
| D22 | B10: pragma's connector answers as before | `describe('oauth controller (back-e2e)')` at apps/pragma/api/src/oauth/oauth.controller.test.ts:370, changed only in two imports, green in C04 | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `consumeAttempt` → `incrementAttempt` (apps/talos/api/src/auth/auth.service.ts) | Check-then-write | One statement, `.onConflictDoUpdate({ target: authAttemptTable.ipHash …}).returning()`, on the primary key; the returned count decides. Concurrent test `counts concurrent guesses one by one rather than once` at auth.controller.test.ts:153 | PASS |
| E02 | `removePasskey` → `deletePasskey` (auth.service.ts, untouched logic) | Check-then-write | `listPasskeyIdsForUpdate` locks the rows with `.for('update')` in the same transaction. Concurrent test `keeps one passkey when the last two are removed at once` at auth.controller.test.ts:480 | PASS |
| E03 | `insertUserIfMissing` (auth.repository.ts, untouched) | Check-then-write | `.onConflictDoNothing()` on the fixed id `owner`; no read decides it | PASS |
| E04 | `launchProposalRun` → `insertRoutineRun` (routine.service.ts, untouched logic) | Check-then-write | Inserts a fresh uuid and depends on no read. The decision before it is held by `lets one of two decisions sent together win, and refuses the other without firing` at proposals.controller.test.ts:359 | PASS |
| E05 | `ensureOAuthResource` (apps/pragma/api/src/auth/oauth-resource.repository.ts, moved) | Check-then-write | `.onConflictDoNothing()` against `CONSTRAINT "auth_oauth_resource_identifier_unique" UNIQUE("identifier")`, declared inside `CREATE TABLE` in 0037_better_auth_tables.sql, so not built asynchronously. Pre-existing and unchanged | PASS |
| E06 | Authorization code claim (apps/pragma/api/src/oauth/oauth-request.adapter.ts, moved) | Check-then-write | `reserveVerificationValue` claims the code before the exchange. Concurrent test `spends a code once when two exchanges race, with no server error` at oauth.controller.test.ts:784 | PASS |
| E07 | `let readAccountHandling` (apps/talos/api/src/auth/account-handling.adapter.ts:15) | Per-process state | Caches the Better Auth instance only and holds no rule. The branch removes the second module variable, `ensuredResource` | PASS |

## Blocking findings

- C10 — three mutants survive in `packages/shared/account-handling/account-handling.adapter.ts` because the only shared test that wrote through `drizzleAdapter` was deleted; the mutation job of CI will fail.

## Non-blocking findings

- A14 — `oauth-resource.repository.ts` moved to `apps/pragma/api/src/auth/`, while B10 names only `oauth/` and `helpers/crypto/`.
- D04 — no test fails if `OAUTH_ISSUER` returns to the Lambda.
- D15 — the settings test compares only the first two headings, so the order of the last two and the absence of a fifth block are unheld.
- D16 — no test opens `/oauth/consent`, or any unknown address, in the app.

## Notes

> *One bullet per UNVERIFIABLE row, plus any concern that has no failing case yet, phrased as a question.*

- C10: Better Auth still writes through this adapter for passkeys and sessions, so a replacement test can assert an insert into another `auth_` table with the `recordingPostgres` fixture already in the folder. This is a suggestion; the validator did not write that test.
- B7 says « Lancements » lists "every stored run". The API returns the 20 newest, before and after this branch, and `CONTRAT.md` says 20. Should the spec sentence say so?
- The CloudFront change and the kept session can only be seen on `https://talos.borso.fr` after the merge, as `docs/knowledge/talos-checks-only-production-can-run.md` says.

## Verdict: FAIL
