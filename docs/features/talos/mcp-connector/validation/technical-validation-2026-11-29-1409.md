# Technical validation — Talos memory as a remote MCP connector

- Spec: [`../spec/spec.md`](../spec/spec.md)
- Plan: [`../plan/plan.md`](../plan/plan.md)
- Branch: feat/talos-mcp-connector
- Base: 44b40bf3c8717cc3d2286b85630569b97b28f340
- Run at: 2026-11-29T14:14:11Z
- Round: 2
- Reviewed: 90f27b0027011fee805105a7be15f85843cc85ff
- Touched workspaces: @borso-app/talos

This round reads only `git diff 1cdbab791fa2f65c138dc67196c23d3d4aa09db0..90f27b0`. That is four commits: two friction-log commits, the round-1 report and the fix commit `90f27b0`. HEAD stayed at `90f27b0` for the whole review, so the working-tree runs grade the reviewed SHA. No merge commit sits above the round-1 SHA, and the fix changes neither `pnpm-lock.yaml` nor the catalog. The fix brings no new scope. Every changed file is a file round 1 read, plus one new atom, `CenteredScreen.tsx`, which belongs to the B12 fix. The dismissals and decisions come from the body of `90f27b0`.

Category A holds only the claims the fix code makes or changes. Category D covers the same claims. 0 use cases routed to /visual-validation in this round. The one round-1 routing, R2.7 at 375 px, still stands and is out of scope here.

## A. Correctness vs spec

| # | Spec ref | Claim | Code (file:line) | Evidence (quoted) | Verdict |
|---|---|---|---|---|---|
| A01 | R1.4 | "One address may register ten clients an hour; the eleventh is refused with 429." | apps/talos/api/src/oauth/oauth.service.ts:76-83; auth/rate-limit.utils.ts:173-179 | `const isLimited = await isAttemptOverBudget(params.clientAddress, 'client-registration', params.now); if (isLimited) return { kind: 'rate-limited' }; … const verdict = judgeClientRegistration(…)`. The bucket is bumped before the redirect addresses are judged, so a refused registration uses up budget. Measured with a probe, since deleted: ten `POST /oauth/register` from one address with `redirect_uris: ["http://evil.example/cb"]` answered `[400 ×10]`, then a valid `https://claude.ai/api/mcp/auth_callback` registration answered `429 {"error":"rate-limited"}`. The address had registered zero clients. It is stricter than the spec and only a client sending refused addresses can hit it, so nothing a compliant client does breaks. Introduced: this branch (`90f27b0`). Fix size: one file (judge before the bump). | FAIL (non-blocking) |
| A02 | R1.4 | The eleventh of eleven concurrent registrations is refused | auth/auth.service.ts:86-102; auth/auth.repository.ts:101-121 | `incrementAttempt(selectAttemptKey(hashIp(clientAddress), purpose), now, windowFloorFor(now, budget))`, which is one `INSERT … ON CONFLICT (ip_hash) DO UPDATE … RETURNING` on the primary key `ip_hash`. The key `client-registration:<hash>` keeps it apart from the sign-in bucket (`selectAttemptKey` returns the bare hash for `authentication`). | PASS |
| A03 | R3.1 + B11 | A code is exchanged once, and its claim and the grant commit together | oauth/token.service.ts:91-118 | `await claimingOrLosing(async () => await runInOAuthTransaction(async (executor) => await spendAuthorizationCode(executor, exchange, now)), INVALID_GRANT)`. Inside, `claimAuthorizationCode(executor, …)` and `insertAssistantGrant(executor, {…})` share the executor. | PASS |
| A04 | R3.3 | "Presenting any older refresh token of the grant's family revokes the whole grant", including the loser of two concurrent refreshes | oauth/token.service.ts:172-178, 146-155 | `if (hasRotated) return { kind: 'issued', … }; const rejudged = await judgeStoredRefresh(refreshFamilyHash, presented, exchange.now); … return await refuseRefresh(rejudged, exchange.reportFailure);`. `refuseRefresh` deletes the grant on `replayed` or `revoke` and reports on `replayed`. A re-read that still shows the presented token (verdict `rotate`) only answers `invalid_grant`. | PASS |
| A05 | Brief "every OAuth client is revocable" (spec line 5, data shape oauth_grant) | A grant whose client the sweep deleted is still listed and revocable | oauth/oauth.repository.ts:221; site/.../AssistantGrantSettings.tsx:44 | `.leftJoin(oauthClientTable, eq(oauthClientTable.id, oauthGrantTable.clientId))` and `const clientName = grant.clientName ?? t('settings.assistants.unknown-client');` (fr.json: `"Assistant inconnu"`). | PASS |
| A06 | Data shape, oauth_client `name` | 200 characters at most | oauth/oauth.core.ts:86-87 | `const hostsName = [...hosts].join(CLIENT_NAME_HOST_SEPARATOR).slice(0, CLIENT_NAME_MAX_LENGTH); return registration.client_name ?? hostsName;` | PASS |
| A07 | R11.3, R6 "same as" the route | `get_skill`'s full slug fits the route's 500-character slug | agent/agent.schema.ts:71-76 | `name: z.string().min(1).max(MAXIMUM_SLUG_LENGTH - SKILL_SLUG_PREFIX.length)` | PASS |
| A08 | R14.1 | MEMORY-CONTRACT.md names every write that records `actor = "assistant"` | apps/talos/MEMORY-CONTRACT.md:243 | `The four simple writes and \`add_friction\` record \`actor = "assistant"\`` | PASS |
| A09 | R7 / state `mcp-runs.<id>` | `get_claude_code_session` answers `status: "running"` while the state is absent, and spreads a stored JSON `null` as `value: null` | routine/claude-code-session.core.ts:37-40; memory/memory-read.service.ts:228-231 | `if (reported === null) return { status: RUNNING_STATUS }; return isRecord(reported.value) ? reported.value : { value: reported.value };` and `return state === null ? null : { value: decodeJsonText(state.value) };` | PASS |

## Round-1 findings (round 2 only)

| # | Round-1 row | Fixed by | Verdict |
|---|---|---|---|
| R01 | B10 (blocking): the registration limit was a count, then an insert | `90f27b0` oauth.service.ts:76-81, the atomic `incrementAttempt` on the primary key. `countClientsRegisteredFromSince` is deleted. | PASS |
| R02 | E02 (blocking): eleven concurrent registrations all succeeded | `90f27b0` oauth.controller.test.ts:163 `it('lets ten of eleven registrations sent at once from one address through')`, asserting `toEqual([...Array<number>(10).fill(201), 429])` (:177) and `countRows(oauthClientTable)).toBe(REGISTRATIONS_PER_HOUR)` (:178). It passes. The round-1 probe showed the old code leaving 11 rows, so this test tells the two apart. | PASS |
| R03 | E03 (blocking): the sweep could orphan a live grant that « Assistants connectés » could neither show nor revoke | `90f27b0` oauth.repository.ts:221 `leftJoin`. Tests at oauth.controller.test.ts:181 and :204 (`expect(items).toEqual([expect.objectContaining({ clientName: null })])` at :211, then the revoke empties `oauth_grant` and `/mcp` answers 401) and the site test `names a grant whose client row is gone as an unknown assistant, still revocable`. | PASS |
| R04 | E04 (blocking): no concurrent proof that a code is spent once | `90f27b0` oauth.controller.test.ts:335 `it('spends a code once when two exchanges of it arrive at once')`, `Promise.all` of two `exchangeCode`, asserting `toEqual([200, 400])` (:348), one grant and zero code rows. | PASS |
| R05 | E05 (blocking): no concurrent proof that a refresh rotates once | `90f27b0` oauth.controller.test.ts:527 `it('rotates once when two refreshes of one token arrive at once, and the loser revokes the grant')`, asserting `toEqual([200, 400])` (:536), zero grants and one `AssistantTokenReplayedError` (:538). | PASS |
| R06 | E06 (blocking): no concurrent proof that one consent assertion issues one code | `90f27b0` oauth.controller.test.ts:353 `it('issues one code when one consent assertion is sent twice at once')`, asserting `toEqual([200, 401])` (:368) and one `oauth_authorization_code` row. | PASS |
| R07 | A48 (non-blocking), dismissed: `list_frictions` on an absent log answers `{}` | Claim checked. plan.md:255 reads `D11 \| Tool answers are the service's own body serialized by \`serializeCompactly\`, which drops null and empty fields.` tool-result.core.ts:6-14 drops `''` from object fields. memory-tools.controller.ts:105 describes the tool as `empty when nothing was logged`. The dismissal's reason holds. | PASS |
| R08 | A01 (non-blocking) | `90f27b0` oauth.core.ts:86; test `cuts the name derived from many long hosts to 200 characters` (`toHaveLength(200)`) | PASS |
| R09 | A56 (non-blocking) | `90f27b0` MEMORY-CONTRACT.md:243 | PASS |
| R10 | B07 (non-blocking) | `90f27b0` VOCABULARY.md:201. The `Not to be confused with: a run report…` line now sits under `## Routine run` (:191), before `## Assistant client` (:203). | PASS |
| R11 | B08 (non-blocking) | `90f27b0` memory-read.service.ts:228 `Promise<StoredStateValue \| null>` | PASS |
| R12 | B09 (non-blocking) | `90f27b0` assistant-grants.queries.ts `export type ListedAssistantGrant = AssistantGrantsResponse['items'][number];`, imported by AssistantGrantSettings.tsx. The hand-written interface is gone. | PASS |
| R13 | B11 (non-blocking) | `90f27b0` token.service.ts:113-118, `runInOAuthTransaction` | PASS |
| R14 | B12 (non-blocking) | `90f27b0` ConsentPage.tsx and LoginPage.tsx now `return <ConsentPanel search={location.search} />;` and `return <AuthPanel />;`. The layout moved to the atom `CenteredScreen`. | PASS |

## B. Code cleanliness

| # | Rule | Check | Evidence | Verdict |
|---|---|---|---|---|
| B01 | Lint clean | `pnpm exec oxlint --type-aware` on the 24 changed `.ts`/`.tsx` files | exit 0, no diagnostics | PASS |
| B02 | Typecheck | `pnpm --filter @borso-app/talos run typecheck` | exit 0 | PASS |
| B03 | Unused exports and files | `pnpm exec knip --workspace apps/talos` | exit 0. Only a configuration hint about `.css` was printed. | PASS |
| B04 | No abbreviations or one-letter locals | read in full | The new names say what they hold: `isAttemptOverBudget`, `selectAttemptKey`, `judgeStoredRefresh`, `refuseRefresh`, `spendAuthorizationCode`, `hostsName`, `CenteredScreen`. The only `_` is an unused callback parameter in a test. | PASS |
| B05 | Magic numbers named | read in full | `CLIENT_REGISTRATION_WINDOW_MINUTES = 60`, `CLIENT_REGISTRATION_MAXIMUM_ATTEMPTS = 10`, `MILLISECONDS_PER_MINUTE`, `MAXIMUM_SLUG_LENGTH = 500`, and `CLIENT_NAME_MAX_LENGTH` (exported once from oauth.core.ts, imported by oauth.schema.ts) | PASS |
| B06 | No `any`, assertions limited to `as const` / `as unknown` | `grep -nP '\bany\b\|\bas (?!const\|unknown)\w'` on changed non-test files | none found. rate-limit.utils.ts:179 uses `as const satisfies Readonly<Record<AttemptPurpose, RateLimitBudget>>`. | PASS |
| B07 | `noUncheckedIndexedAccess` | read in full | The only new indexed access is in a test, `items[0]?.id ?? ''` (oauth.controller.test.ts:212). `ATTEMPT_BUDGETS[purpose]` indexes a closed record by its key union. | PASS |
| B08 | `useEffect` | `grep -nE '\buseEffect\('` on changed `.tsx` | none found | PASS |
| B09 | Standards checklist: "`reviewer` checks that a rate-limit bucket meant to hold across instances is bumped in one statement" | read in full | auth.repository.ts:101-121, one upsert with `CASE` over the stored row, `// @FollowsBlueprint repository-atomic-counter` | PASS |
| B10 | Standards checklist: "`reviewer` checks that a workflow writing more than one table wraps the writes in one transaction owned by the service" | read in full | token.service.ts:113-118. The service opens `runInOAuthTransaction` (oauth.repository.ts:20-25, `// @FollowsBlueprint repository-owned-transaction`). Both repository functions take a required `executor: OAuthExecutor`. | PASS |
| B11 | Standards checklist: "`reviewer` checks … that a `find…` returns `null` rather than a sentinel, … a `select…` returns what its verb says" | read in full | `findMemoryStateValue` returns `StoredStateValue \| null`. `selectAttemptKey` returns the key it selects. `judgeStoredRefresh` returns `null` for no grant. | PASS |
| B12 | Standards checklist: "`reviewer` checks that a derived type is derived" | read in full | `ListedAssistantGrant` comes from `InferResponseType`. `OAuthExecutor` comes from `ReturnType<typeof getDatabase>` and the `transaction` callback's parameter. | PASS |
| B13 | Standards checklist: "`reviewer` checks that a route composes organisms and owns no layout primitive" | read in full | ConsentPage.tsx and LoginPage.tsx each render one organism. `CenteredScreen` is `// @FollowsBlueprint atom-plain`. | PASS |
| B14 | Standards checklist: "`reviewer` checks that a definition in a `VOCABULARY.md` and a rule in an `INVARIANTS.md` are still true" and "carries a `Held by:` line" | read in full | Each of the five new oauth INVARIANTS.md lines carries a `Held by:` naming a test that exists and passes (C02). The R1.4 line `One address registers ten clients an hour; the eleventh answers 429.` is true for ten valid registrations. A01 records the case it does not cover. | PASS |
| B15 | Standards checklist: "`reviewer` checks that a key's dotted path names the screen and the element" | read in full | `settings.assistants.unknown-client` | PASS |
| B16 | Standards checklist: "`reviewer` checks that a test name states the behaviour and the condition, and that a service test asserts on what the database holds" | read in full | The six new back-e2e tests each assert row counts (`countRows(oauthGrantTable)`, `countRows(oauthAuthorizationCodeTable)`, `countRows(oauthClientTable)`) as well as statuses. | PASS |

## C. Tests pass

| # | Workspace | Command | Exit | Verdict |
|---|---|---|---|---|
| C01 | @borso-app/talos | `pnpm --filter @borso-app/talos exec vitest run --project core --changed $(git rev-parse 1cdbab7…) --coverage --reporter=verbose` | 0. 30 files and 224 tests, among them `rate-limit.utils.test.ts`, `oauth.core.test.ts`, `claude-code-session.core.test.ts`, `agent.schema.test.ts` and `AssistantGrantSettings.test.tsx`. Coverage `All files \| 100 \| 100 \| 100 \| 100`. | PASS |
| C02 | @borso-app/talos | `pnpm --filter @borso-app/talos run test:e2e --changed $(git rev-parse 1cdbab7…) --reporter=verbose` | 0. 30 files and 220 tests, including `oauth.controller.test.ts` (31) with the six new tests by name, `auth.controller.test.ts` (32) and `routine-tools.controller.test.ts` (7). | PASS |
| C03 | @borso-app/talos | `scripts/mutate-changed.sh $(git rev-parse 1cdbab7…) apps/talos` | 0. 135 mutants over `rate-limit.utils.ts`, `oauth.core.ts` and `claude-code-session.core.ts`: 135 killed, 0 survived. Score 100.00. | PASS |
| C04 | @borso-app/talos | Every `*.utils.ts` has a sibling `*.utils.test.ts` | A loop over `find apps/talos -name '*.utils.ts'` reported no missing test. | PASS |

## D. Test coverage of spec

| # | Use case | Covering test | Verdict |
|---|---|---|---|
| D01 | R1.4, ten registrations then the eleventh refused, sent at once | `it('lets ten of eleven registrations sent at once from one address through')` at api/src/oauth/oauth.controller.test.ts:163. Assertion `expect(sortedStatuses(registrations)).toEqual([...Array<number>(10).fill(201), 429])` (:177). | PASS |
| D02 | R1.4, the registration bucket is ten an hour and apart from sign-in's | `it('allows ten registrations an hour')` and `it('keeps the bare address hash for sign-in and prefixes every other purpose')` in api/src/auth/rate-limit.utils.test.ts. Assertions `toEqual({ maxAttempts: 10, windowMs: ONE_HOUR })` and `toBe('client-registration:abc')`. | PASS |
| D03 | R3.1, a code spent once under two concurrent exchanges | oauth.controller.test.ts:335. Assertions `toEqual([200, 400])` (:348) and `countRows(oauthGrantTable)).toBe(1)`. | PASS |
| D04 | R3.3, the loser of two concurrent refreshes revokes the grant | oauth.controller.test.ts:527. Assertions `countRows(oauthGrantTable)).toBe(0)` and `toHaveBeenCalledExactlyOnceWith(expect.any(AssistantTokenReplayedError))` (:538). | PASS |
| D05 | R2, one consent assertion issues one code | oauth.controller.test.ts:353. Assertions `toEqual([200, 401])` (:368) and `countRows(oauthAuthorizationCodeTable)).toBe(1)`. | PASS |
| D06 | Every client revocable: a grant whose client row is gone is listed without a name | oauth.controller.test.ts:204. Assertion `expect(items).toEqual([expect.objectContaining({ clientName: null })])` (:211). | PASS |
| D07 | Every client revocable: that grant can still be revoked, and its token stops working | oauth.controller.test.ts:204. Assertions `countRows(oauthGrantTable)).toBe(0)` and the `/mcp` status `toBe(401)`. | PASS |
| D08 | « Assistants connectés » names that grant « Assistant inconnu » and offers to revoke it | `it('names a grant whose client row is gone as an unknown assistant, still revocable')` in site/src/components/organisms/AssistantGrantSettings.test.tsx. Assertion `querySelector('button[aria-label="Révoquer Assistant inconnu"]')).not.toBeNull()`. | PASS |
| D09 | Data shape, a derived client name is 200 characters at most | `it('cuts the name derived from many long hosts to 200 characters')` in api/src/oauth/oauth.core.test.ts. Assertion `expect(verdict.kind === 'valid' && verdict.client.name).toHaveLength(200)`. | PASS |
| D10 | R11.3, a `get_skill` name of 487 characters is accepted and one of 488 is refused | `it('keeps a skill name short enough that its whole slug fits the 500 characters of a slug')` in api/src/agent/agent.schema.test.ts. Assertions `safeParse({ name: 'a'.repeat(488) }).success).toBe(false)` and `.repeat(487)` `toBe(true)`. | PASS |
| D11 | `mcp-runs.<id>` absent answers running, and a stored JSON `null` is spread as a value | `composeFollowedSession(RUN, null)` gives `status: 'running'`, and `composeFollowedSession(RUN, { value: null })` gives `toMatchObject({ value: null })`, in api/src/routine/claude-code-session.core.test.ts | PASS |

## E. Scale

| # | Write path or state | Question | Failing case, or the key or test that holds it | Verdict |
|---|---|---|---|---|
| E01 | Per-process state in the changed API files | Module-level cache, counter or limit | `grep -nE '^(let\|const) [a-zA-Z]+ = new (Map\|Set)\|^let '` on every changed non-test file under apps/talos/api/src printed nothing (exit 1). | PASS |
| E02 | `registerAssistantClient` → `isAttemptOverBudget` → `incrementAttempt` (oauth.service.ts:76; auth.repository.ts:101-121) | Check-then-write | Held by the primary key `ip_hash` of `auth_attempt`, through one `INSERT … ON CONFLICT DO UPDATE … RETURNING` whose returned row decides. Concurrent test at oauth.controller.test.ts:163 with 11 requests in `Promise.all`. | PASS |
| E03 | `deleteClientsWithoutGrantRegisteredBefore` against `spendAuthorizationCode` → `insertAssistantGrant` | Check-then-write | The sweep can still delete a client whose grant is being inserted. The consequence round 1 found, a grant nobody can list or revoke, is gone, because `listGrants` left-joins (oauth.repository.ts:221). Tests at oauth.controller.test.ts:181 (concurrent) and :204. | PASS |
| E04 | `claimAuthorizationCode` + `insertAssistantGrant` in `runInOAuthTransaction` (token.service.ts:91-118) | Concurrent proof | `DELETE … WHERE code_hash = … RETURNING` in one transaction with the insert. A `40001` counts as `INVALID_GRANT`. Concurrent test at oauth.controller.test.ts:335. | PASS |
| E05 | `hasRotatedGrant`, then the loser's `judgeStoredRefresh` → `deleteGrant` (token.service.ts:172-178) | Concurrent proof | `UPDATE … WHERE id = … AND refresh_token_hash = presented RETURNING` decides. The loser re-reads and deletes, and a repeated `deleteGrant` of the same id is idempotent. Concurrent test at oauth.controller.test.ts:527. | PASS |
| E06 | `takeChallenge` for purpose `consent` | Concurrent proof | `DELETE … WHERE challenge = … RETURNING`. Concurrent test at oauth.controller.test.ts:353. | PASS |

## Blocking findings

- none

## Non-blocking findings

- A01: refused registrations count against the hourly budget. Ten `POST /oauth/register` with an `http://` non-loopback redirect address (400 each) leave that address unable to register its first real client for the window (429), where R1.4 allows ten clients. Measured with a probe.

## Notes

- On Aurora DSQL, two registrations from one address at once conflict on the same `auth_attempt` row, and the loser fails its commit with `40001`. `isAttemptOverBudget` does not catch it, so the loser presumably answers 500 rather than 201 or 429 (inferred from the `repository-atomic-counter` blueprint text, not probed: no DSQL runs here). Sign-in has the same behaviour already. Is a 500 for the loser of a concurrent registration acceptable, or should it map to 429?
- On DSQL, a rotation that loses to a `lastUsedAt` write on the same grant row re-reads, sees the presented token and answers `invalid_grant` without revoking. Per the commit body, that is intended. The client then retries with the same refresh token, which still rotates. Inferred from token.service.ts:146-155, not probed on DSQL.
- `ReportedState` (claude-code-session.core.ts:33) and `StoredStateValue` (memory-read.service.ts:224) declare the same `{ readonly value: unknown }` shape twice, so they can drift apart. No standards bullet covers a core type that mirrors a service type, so this is not a finding. Should the core one be the source?

## Verdict: PASS
