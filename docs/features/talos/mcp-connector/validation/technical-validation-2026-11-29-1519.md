# Technical validation — Talos memory as a remote MCP connector

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: feat/talos-mcp-connector
- Base: 551161c6d34fb04f25df399d085ddf9cbc13310e
- Run at: 2026-11-29T15:23:53Z
- Round: 1
- Reviewed: e2e3d1d33ab1cd206f9cdc772f9433de029ad492
- Touched workspaces: @borso-app/talos

This round reviews only `551161c..e2e3d1d` (six commits), as the brief asks, after the passing report `technical-validation-2026-11-29-1433.md`. The branch moved to `efa933d8` during the review. `git diff --name-only e2e3d1d3 efa933d8 -- . ':!docs/features' ':!docs/kaizen'` prints only `docs/knowledge/talos-checks-only-production-can-run.md`, which no test reads, so lint, tests and the probe ran in the working tree. No merge commit lies above the base. `pnpm-lock.yaml` is unchanged. The diff amends spec R1.4, R2.1 and R3.4. The plan predates those amendments. 0 use cases routed to /visual-validation; out of scope for this report. The spec has no *Use cases* or *Test strategy* section, so the category D rows come from the amended R bullets in order. The one 375 px claim the diff touches (the `break-words` on the leaving link, R2.7) is routed to /visual-validation.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A00 | R1.4, R2.1, R3.4 | spec amended after the plan; files taken from the diff | docs/features/talos/mcp-connector/spec/spec.md:61, :67, :80 | The three bullets changed in commits `e2e3d1d3` and `840565d6`. No plan section names them. | PASS |
| A01 | R1.4 | "One address may register ten clients an hour; the eleventh is refused with 429" | apps/talos/api/src/oauth/oauth.service.ts:78-83 | `const isLimited = await isAttemptOverBudget(params.clientAddress, 'client-registration', params.now,);` / `if (isLimited) return { kind: 'rate-limited' };` | PASS |
| A02 | R1.4 | "A registration refused for its redirect address does not count" | apps/talos/api/src/oauth/oauth.service.ts:76-77 | `const verdict = judgeClientRegistration(params.registration, randomUUID(), params.now);` / `if (verdict.kind === 'invalid-redirect-uri') return verdict;` now runs before `isAttemptOverBudget`, which is what increments the counter (auth.service.ts:122 `await incrementAttempt(`). A body that fails the zod schema is refused at oauth.controller.ts:76 before the service, so it does not count either. | PASS |
| A03 | R2.1 | "A bad client or redirect address never redirects to the client: it redirects to the site's own `/oauth/consent?error=<code>`" | apps/talos/api/src/oauth/oauth.service.ts:103-104 | `if (verdict.kind === 'refused') return buildAuthorizationErrorLocation(issuer, verdict.error);`. The spec sentence now matches the code. That closes round-1433 A02. | PASS |
| A04 | R2.1 | "...which shows the error in French" | apps/talos/site/src/components/organisms/consent-panel.core.ts:24-25 | `const REFUSAL_KEY_BY_ERROR: ReadonlyMap<string, ParseKeys> = new Map([` / `['invalid_client', 'consent.error.invalid-client'],` (unchanged code. The sentence was added to the spec.) | PASS |
| A05 | R2.6 | "A failed assertion issues no code and shows the error on the page". A dropped connection after the passkey shows a connection failure, not « Passkey annulée » | apps/talos/site/src/components/organisms/ConsentPanel.tsx:32-35, consent-panel.core.ts:65-70 | `if (error instanceof ApiError) return error.status;` / `return error instanceof TypeError ? 'unreachable' : 'passkey-cancelled';` then `if (failure === 'unreachable' \|\| failure >= FIRST_SERVER_ERROR_STATUS)` / `return 'consent.unreachable';` | PASS |
| A06 | R2.6 | A 4xx from the approval still shows the auth error (refused, rate-limited) | apps/talos/site/src/components/organisms/consent-panel.core.ts:66, :70 | `if (failure === 'passkey-cancelled') return selectAuthErrorKey(null);` / `return selectAuthErrorKey(failure);` | PASS |
| A07 | R3.4 | "answers 200 for any token, known or not" | apps/talos/api/src/oauth/oauth.controller.ts:108-111 | `await revokeToken(context.req.valid('form').token);` / `return context.json({}, 200, NO_STORE_HEADERS);` | PASS |
| A08 | R3.4 | "A request with no token answers 400 `invalid_request`" | apps/talos/api/src/oauth/oauth.controller.ts:107 | `zValidator('form', revocationRequestSchema, answerInvalidWith('invalid_request')),`. A probe test (deleted after the run) sent `POST /oauth/revoke` with no field and with `token=''`. Both printed `400 {"error":"invalid_request"}`. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the seven changed `.ts`/`.tsx` files | exit 0, no diagnostics | PASS |
| B02 | No abbreviations / 1-letter locals, names say the result | read in full | `readApprovalFailure`, `selectApprovalErrorKey`, `ApprovalFailure`, `failureKey`. None abbreviated. | PASS |
| B03 | Magic numbers and strings are named constants | read in full | `FIRST_SERVER_ERROR_STATUS` (consent-panel.core.ts:22) is reused at :67. The test literal `Array<number>(10).fill(201)` at oauth.controller.test.ts:206 copies the existing line :179 in a test file. | PASS |
| B04 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b'` on changed files | only `expect.any(...)` and prose in test names. `as const` at consent-panel.core.test.ts:74 | PASS |
| B05 | `noUncheckedIndexedAccess` honoured | read in full | the new code does no indexed access | PASS |
| B06 | `useEffect` is a smell | `grep -nE '\buseEffect\('` ConsentPanel.tsx | none found | PASS |
| B07 | Standards checklist: "a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" and "an invariant promising behaviour carries a `Held by:` line" (01-naming) | read apps/talos/api/src/oauth/INVARIANTS.md in full | `- One address registers ten clients an hour; the eleventh answers 429. A registration refused for its redirect address does not count.` is true of oauth.service.ts:76-83. It carries `Held by: ... › lets ten clients an hour register from one address, whatever registrations it got refused`, which exists at oauth.controller.test.ts:183. The renamed `Held by` for the redirect rule matches the test at :271. That closes round-1433 B07. | PASS |
| B08 | Standards checklist: "a `build…`, `project…` or `select…` returns what its verb says" (01-naming) | read consent-panel.core.ts in full | `export function selectApprovalErrorKey(failure: ApprovalFailure): ParseKeys` picks a key from its input. | PASS |
| B09 | Standards checklist: "the choice between `.core.ts` and `.utils.ts`" (02-purity) | read in full | The approval error mapping is about the consent screen's own failure states. It sits in `consent-panel.core.ts` beside `selectConsentView`. | PASS |
| B10 | Standards checklist: "a limit or a rule written in a site does not restate one the API enforces under another name" (02-purity) | read in full | `FIRST_SERVER_ERROR_STATUS = 500` is an HTTP class boundary. It is not an API rule. | PASS |
| B11 | Standards checklist: "a rate-limit bucket meant to hold across instances is bumped in one statement" (04-backend) | read oauth.service.ts, auth.repository.ts:101-117 | `.insert(authAttemptTable).values({ ipHash, attempts: 1, windowStartedAt: now }).onConflictDoUpdate({ ... attempts: sql\`CASE WHEN ... ELSE ${authAttemptTable.attempts} + 1 END\` ...` is unchanged. Only its call moved after the redirect check. | PASS |
| B12 | Standards checklist: "a test name states the behaviour and the condition" (10-testing) | read the new and renamed tests | `'lets ten clients an hour register from one address, whatever registrations it got refused'`, `'says the connection failed when the approval cannot reach Talos after the passkey'`, `'never redirects to the client for an unknown client or an unregistered redirect address'` | PASS |
| B13 | Standards checklist: "a key's dotted path names the screen and the element" (09-i18n) | read in full | The diff adds no key. It reuses `consent.unreachable` on the consent screen. | PASS |
| B14 | Standards checklist: "a comment documents something the code cannot say" (01-naming) | read in full | the diff adds no comment | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed $(git rev-parse 551161c6…) --coverage --reporter=verbose` | 0. 7 files and 97 tests passed, including `api/src/oauth/oauth.core.test.ts`, `site/src/components/organisms/ConsentPanel.test.tsx` and `site/src/components/organisms/consent-panel.core.test.ts`. | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed $(git rev-parse 551161c6…) --reporter=verbose` | 0. 28 files and 212 tests passed, including `api/src/oauth/oauth.controller.test.ts › lets ten clients an hour register from one address, whatever registrations it got refused`. | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh $(git rev-parse 551161c6…) apps/talos` | 0. `oauth.core.ts` 99 killed and `consent-panel.core.ts` 54 killed, 0 survived, score 100.00 | PASS |
| C04 | @borso-app/talos | every `*.utils.ts` has a sibling `*.utils.test.ts` | `git ls-files 'apps/talos/**/*.utils.ts'` then a sibling check printed no `MISSING` | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | R1.4 the eleventh registration in an hour from one address answers 429 | `it('refuses the eleventh registration in an hour from one address'` at apps/talos/api/src/oauth/oauth.controller.test.ts:147. `expect(eleventh.status).toBe(429);` | PASS |
| D02 | R1.4 a registration refused for its redirect address does not count | `it('lets ten clients an hour register from one address, whatever registrations it got refused'` at apps/talos/api/src/oauth/oauth.controller.test.ts:183. It sends two `http://not-a-loopback.example/callback` registrations first, then `expect(sortedStatuses(refused)).toEqual([400, 400]);` (:205) and `expect(sortedStatuses(registrations)).toEqual([...Array<number>(10).fill(201), 429]);` (:206). Under the old order this gives eight 201s, so the test fails. | PASS |
| D03 | R2.1 an unknown client is sent to Talos's `/oauth/consent?error=invalid_client`, never to the client | `it('never redirects an unknown client or an unregistered address to the client, ...'` at apps/talos/api/src/oauth/oauth.controller.test.ts:271. `` `${TEST_ISSUER}/oauth/consent?error=invalid_client` `` at :280 | PASS |
| D04 | R2.1 an unregistered redirect address is sent to Talos's `/oauth/consent?error=invalid_redirect_uri` | same test. `` `${TEST_ISSUER}/oauth/consent?error=invalid_redirect_uri` `` at :288 | PASS |
| D05 | R2.1 the error page shows the error in French | `'explains the refusal %s on the Talos page without asking the server'` at apps/talos/site/src/components/organisms/ConsentPanel.test.tsx:212. `expect(tree.container.querySelector('[role="alert"]')?.textContent).toBe(text);` at :220 | PASS |
| D06 | R2.6 an approval that cannot reach Talos after the passkey shows the connection failure | `it('says the connection failed when the approval cannot reach Talos after the passkey'` at apps/talos/site/src/components/organisms/ConsentPanel.test.tsx:167, with the approval stub throwing `new TypeError('Failed to fetch')`. `.toBe('Connexion à Talos impossible. Vérifiez votre réseau, puis réessayez.',)` at :181-183 | PASS |
| D07 | R2.6 an approval that answers 5xx shows the connection failure | `it.each([... ['a server failure', 500, 'consent.unreachable'], ...])('names %s'` at apps/talos/site/src/components/organisms/consent-panel.core.test.ts:68-75. `expect(selectApprovalErrorKey(failure)).toBe(key);` at :75 | PASS |
| D08 | R2.6 a cancelled passkey prompt still shows « Passkey annulée » | `it('shows a cancelled passkey prompt as cancelled'` at apps/talos/site/src/components/organisms/ConsentPanel.test.tsx:154. `.toBe('Passkey annulée')` at :164. Also the core row `['a cancelled passkey prompt', 'passkey-cancelled', 'auth.error.cancelled']` | PASS |
| D09 | R2.6 a refused assertion still shows « Passkey refusée » | `it('shows a refused passkey as an alert and fetches a fresh challenge'` at ConsentPanel.test.tsx:136. `.toBe('Passkey refusée')` at :149. Also the core row `['a refused assertion', 401, 'auth.error.refused']` | PASS |
| D10 | R3.4 an unknown token answers 200 | `it('always answers 200 to a revocation, and the revoked token stops working'` at apps/talos/api/src/oauth/oauth.controller.test.ts:614. `expect(unknown.status).toBe(200);` | PASS |
| D11 | R3.4 a request with no token answers 400 `invalid_request` | (none found). `revocationRequestSchema.safeParse({ token: '' }).success).toBe(false)` at apps/talos/api/src/oauth/oauth.schema.test.ts:84 tests the schema only. No test sends `POST /oauth/revoke` without a token. If `answerInvalidWith('invalid_request')` at oauth.controller.ts:107 became `answerInvalidWith('invalid_client_metadata')`, a tokenless request would answer `{"error":"invalid_client_metadata"}` and every test would still pass. The behaviour is correct today (probe in A08), so nothing ships wrong. | FAIL (non-blocking) |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | `registerAssistantClient` → `isAttemptOverBudget` → `incrementAttempt` (apps/talos/api/src/oauth/oauth.service.ts:78, auth.repository.ts:107-117) | Check-then-write | The per-address limit is held by one upsert on the `auth_attempt` primary key `ipHash`, whose `RETURNING` count decides (`.onConflictDoUpdate({ target: authAttemptTable.ipHash, ...}).returning()`). The reorder adds no read. It only skips the increment for a redirect refusal, which writes nothing. Concurrent test: `'lets ten of eleven registrations sent at once from one address through'` at oauth.controller.test.ts:165 with `Promise.all` and `expect(await countRows(oauthClientTable)).toBe(REGISTRATIONS_PER_HOUR);` at :180. The new test at :183 fires its eleven at once too. | PASS |
| E02 | `registerAssistantClient` → `deleteClientsWithoutGrantRegisteredBefore` + `insertAssistantClient` (oauth.service.ts:85-86) | Check-then-write | Unchanged by this diff, only moved. The insert depends on no earlier read. The sweep race with a code exchange is held and tested at oauth.controller.test.ts:209 (`'keeps a grant listed and revocable when the sweep runs during its code exchange'`). | PASS |
| E03 | Per-process state | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on oauth.service.ts | none found. The diff adds no module-level variable on the API. `REFUSAL_KEY_BY_ERROR` in consent-panel.core.ts is a constant in the browser. | PASS |

## Blocking findings

- none

## Non-blocking findings

- D11 — spec R3.4 now says a tokenless `POST /oauth/revoke` answers 400 `invalid_request`. A probe shows it does, but no test asserts it. A back-e2e case `postForm(app, '/oauth/revoke', {})` checking `400` and `{ error: 'invalid_request' }` would hold it.

## Notes

- After the passkey, `readApprovalFailure` (ConsentPanel.tsx:32-35) maps every error that is neither `ApiError` nor `TypeError` to `'passkey-cancelled'`. That includes a `SyntaxError` from `response.json()` on a 200 approval whose body does not parse. Can that happen behind CloudFront, for example an HTML error page served with 200? If it can, the page would show « Passkey annulée » for what is a server fault.
- After the approval fails, `useApproveConsent`'s `onError` refetches the options (consent.queries.ts:52-54). When the connection is down, that refetch fails too. `selectConsentView` would then switch the whole panel to the `unreachable` view rather than the `Ready` notice that D06 asserts. The jsdom stub fails only the approval. Is the real network-down sequence the one /visual-validation row 33 checked?
- The reorder means a redirect refusal no longer touches the rate limit at all, so one address can send unlimited invalid registrations. Each one writes nothing and reads nothing from the database, and R1.4 says it "does not count". Is that the intended reading?

## Verdict: PASS
