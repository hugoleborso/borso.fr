# Plan — Talos memory as a remote MCP connector

> Early quality check. Pair with [`../spec/spec.md`](../spec/spec.md). When a defect lands and a Dantotsu traces back here, the chain is visible: the plan either named the risk and we missed mitigating it, didn't name the risk at all (planning gap), or named it correctly and the defect comes from elsewhere.

The owner gets a claude.ai custom connector at `https://talos.borso.fr/mcp` that reads and writes his memory and starts Claude Code sessions, gated by his passkey at consent. The smallest change ports pragma's `oauth/` and `mcp/` modules into talos as an adapted copy, swaps the session check at consent for a fresh passkey assertion, and wires eighteen tools onto the existing `agent/`, `memory/` and `routine/` services. The only new memory rule is the change operation `document.append` (R12.4). Decision record: [ADR-2026-11-29T1244](../../../../adr/2026-11-29T1244-talos-is-its-own-oauth-server-with-a-passkey-at-consent.md), which already satisfies R14.3. No new ADR is needed.

## Spec problems found while planning

1. **R1.6 does not route R2.4's two endpoints to the API.** CloudFront matches `/oauth/authorize` as an exact path. `POST /oauth/authorize/options` and `POST /oauth/authorize/approval` would fall to the S3 origin. Measured this session: `curl -X POST https://pragma.borso.fr/oauth/authorize/options` answers `403 text/html` from S3, because pragma has the same pattern list. Resolution in this plan: add the behaviour `/oauth/authorize/*` to talos's `extraPathPatterns`. The endpoint paths stay as R2.4 names them. Nothing else in R1.6 changes.
2. **An API 404 never reaches a client of talos.** Measured this session: `curl https://talos.borso.fr/api/does-not-exist` answers `200 text/html`. The distribution's SPA error response (`infra/cdk/src/constructs/static-site.ts`, `spaFallback`) rewrites every origin 404, the API's included. This does not make the spec impossible, but no new HTTP route may answer 404. `routine-run-not-found` (R8.3) is a tool error inside a 200 MCP answer, so it is unaffected. `DELETE /api/oauth/grants/:id` answers `{ ok: true }` whether or not the grant existed (decision D7).

Neither changes a requirement's intent. The spec stays as ratified.

## Separation from pragma

Talos's authorization server and MCP endpoint are fully separate from pragma's, as the ADR records and the operator restated on 2026-11-29.

- Own `/mcp`, own issuer (`OAUTH_ISSUER=https://talos.borso.fr`), own tables `oauth_client`, `oauth_authorization_code`, `oauth_grant` in talos's own DSQL cluster.
- Tokens are opaque random strings. Talos validates one only by finding its SHA-256 hash in its own `oauth_grant` table. A token, code or `client_id` minted by pragma is unknown to that table and is refused.
- The protected-resource metadata names only `https://talos.borso.fr/mcp` as the resource and only `https://talos.borso.fr` as the authorization server. `/oauth/authorize` and `/oauth/token` refuse any `resource` other than talos's own with `invalid_target` (`isAcceptedResource`, ported). Opaque tokens carry no audience claim, so this binding at issue time plus the own-table lookup is what scopes a token to talos.
- The code is an adapted copy under `apps/talos/`. No pragma file is read at runtime, imported or changed by this feature.
- Held by `oauth.controller.test.ts` › "refuses every token, code, client and resource another authorization server issued" (row S1 below).

## Data shape

```ts
// api/src/oauth/oauth.types.ts
interface AssistantClient { id: string; name: string; redirectUris: readonly string[] }
interface StoredAuthorizationCode { clientId: string; redirectUri: string; codeChallenge: string; expiresAt: Date }
interface StoredAssistantGrant { id: string; clientId: string; refreshTokenHash: string; refreshExpiresAt: Date }
interface AccessGrant { id: string; accessExpiresAt: Date }
interface AssistantGrantSummary { id: string; clientName: string; createdAt: Date; lastUsedAt: Date | null }
interface AuthorizationRequest { clientId: string; redirectUri: string; codeChallenge: string; state: string | undefined }
interface ConsentOptions { clientName: string; options: AuthenticationOptions; refusalRedirect: string }
type OAuthErrorCode = 'invalid_request' | 'invalid_client' | 'invalid_client_metadata' | 'invalid_redirect_uri'
  | 'invalid_grant' | 'invalid_target' | 'unsupported_grant_type' | 'unsupported_response_type' | 'access_denied';

// api/src/mcp/mcp.types.ts
interface ToolActor { now: Date }
interface ToolDefinition<Schema extends z.ZodObject> {
  name: string; description: string; inputSchema: Schema; annotations: ToolAnnotations;
  run(input: z.output<Schema>, actor: ToolActor): Promise<unknown>;   // a refusal is a thrown TalosError
}
interface ToolRefusal { error: string; message: string; [detail: string]: unknown }
interface ToolResult { content: { type: 'text'; text: string }[]; isError?: boolean }

// api/src/routine/routine-tools.controller.ts answers
interface StartedClaudeCodeSession { id: string; sessionUrl: string | null }
interface FollowedClaudeCodeSession { sessionUrl: string | null; firedAt: string; status: string; [field: string]: unknown }

// api/src/memory/memory-changes.schema.ts, new member of changeOperationSchema
{ op: 'document.append'; slug: string; line: string }   // line: 1 character to 1 MiB, no \n nor \r

// api/src/agent/memory-tools.controller.ts answers
interface Activation { documents: { slug: string; content: string }[]; missing: string[]; context: string }
interface SkillSummary { name: string; description: string }       // list_skills: { items: SkillSummary[] }
interface FrictionLog { content: string }                           // list_frictions

// api/src/agent/voice-operations.core.ts inputs
interface Friction { what: string; cause: string; culprit: string }
interface VoiceTodo { text: string; list?: 'personal' | 'work'; dueDate?: string }
interface VoiceJournalEntry { heading: string; markdown: string }
interface VoiceDraft { channel: string; recipients: string; subject?: string; body: string }
```

There is no member and no session epoch in talos, so pragma's `member_id` and `session_epoch` columns are dropped. The spec's `registeredFrom` replaces pragma's `auth_attempt` bucket for the registration limit.

### Migration `api/src/database/migrations/0003_oauth_assistants.sql`

Generated with `pnpm --filter @borso-app/talos db:generate --name oauth_assistants` after the tables join the schema barrel. Expected output (drizzle emits plain `CREATE TABLE` and `CREATE UNIQUE INDEX`; the shared migration runner, `infra/cdk/src/internal/migration-runner/statement-rewrites.utils.ts`, adds `IF NOT EXISTS` and `ASYNC` on DSQL):

```sql
CREATE TABLE "oauth_authorization_code" (
	"code_hash" text PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"redirect_uri" text NOT NULL,
	"code_challenge" text NOT NULL,
	"expires_at" timestamp with time zone NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_client" (
	"id" text PRIMARY KEY NOT NULL,
	"name" text NOT NULL,
	"redirect_uris" text NOT NULL,
	"registered_at" timestamp with time zone NOT NULL,
	"registered_from" text NOT NULL
);
--> statement-breakpoint
CREATE TABLE "oauth_grant" (
	"id" uuid PRIMARY KEY NOT NULL,
	"client_id" text NOT NULL,
	"access_token_hash" text NOT NULL,
	"access_expires_at" timestamp with time zone NOT NULL,
	"refresh_token_hash" text NOT NULL,
	"refresh_family" text NOT NULL,
	"refresh_expires_at" timestamp with time zone NOT NULL,
	"created_at" timestamp with time zone NOT NULL,
	"last_used_at" timestamp with time zone
);
--> statement-breakpoint
CREATE UNIQUE INDEX "oauth_grant_access_token_hash_unique" ON "oauth_grant" USING btree ("access_token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "oauth_grant_refresh_token_hash_unique" ON "oauth_grant" USING btree ("refresh_token_hash");--> statement-breakpoint
CREATE UNIQUE INDEX "oauth_grant_refresh_family_unique" ON "oauth_grant" USING btree ("refresh_family");
```

No foreign key, no `jsonb` (`redirect_uris` is JSON in `text`), no `DEFAULT now()` (every timestamp comes from the injected clock, which `migrations.audit.test.ts` gates). `refresh_family` holds the hash of the family secret, as the spec's `refreshFamily` says. No index on `registered_from`: the hourly count reads a table the sweep keeps small.

## How each spec decision becomes code

Paths are relative to `apps/talos/`. A blueprint id in brackets is the `// @FollowsBlueprint` the new file carries.

### Back end

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| Data shape | Three tables and their Zod inputs. Pragma's `assistant_*` names become the spec's `oauth_*`. | `api/src/oauth/oauth.schema.ts` [schema-dsql-constraints], exported from `api/src/database/schema.ts`; migration `0003_oauth_assistants.sql`; `test/database-utils.ts` `ALL_TABLES` gains the three names | `pnpm run test:e2e api/src/database/migrations.audit.test.ts` passes; `grep -c oauth_ test/database-utils.ts` prints 3 |
| Data shape | Types of the slice | `api/src/oauth/oauth.types.ts` [domain-types-module] | typecheck |
| R1.1, R1.2 | Metadata built from the issuer. `describeAuthorizationServer` lists authorize, token, register, revoke, `code` only, `S256` only, `none` only. `describeProtectedResource` names `<issuer>/mcp` and `[issuer]`. Scope string `talos`. | `api/src/oauth/oauth.core.ts` [core-decision]; issuer from `api/src/oauth/oauth.environment.ts` [environment-reader] reading `OAUTH_ISSUER` | `oauth.core.test.ts` asserts both documents whole; S1 asserts only talos's addresses |
| R1.3 | Redirect addresses `https://` or loopback `http://` on any port, no fragment, no credentials | `api/src/oauth/redirect-uri.core.ts` [core-decision], ported verbatim | `redirect-uri.core.test.ts` ported |
| R1.4 | Count clients with `registered_from = hashIp(address)` and `registered_at > now - 1 h`; refuse the eleventh with 429 `{ error: 'rate-limited' }` | `oauth.service.ts` `registerAssistantClient`; `oauth.repository.ts` `countClientsRegisteredFromSince`; window and limit constants in `oauth.core.ts` (`selectRegistrationWindowFloor`, `isRegistrationLimited`) | controller test "refuses the eleventh registration in an hour from one address" |
| R1.5 | Before each insert, delete clients older than 30 days with no grant (`NOT EXISTS`) | `oauth.repository.ts` `deleteClientsWithoutGrantRegisteredBefore`, called from `registerAssistantClient` | controller test "sweeps clients older than 30 days that hold no grant when another registers" |
| R1.6 | `/mcp`, `/oauth/authorize`, `/oauth/authorize/*`, `/oauth/token`, `/oauth/register`, `/oauth/revoke`, `/.well-known/oauth-*` go to the API. `/oauth/consent` stays on the site. | `cdk/lib/stack.ts` `ASSISTANT_PATH_PATTERNS` passed as `api.extraPathPatterns`; `OAUTH_ISSUER: \`https://${props.domainName}\`` in `api.environment` | `cdk/test/stack.test.ts` two new cases (CDK section) |
| R2.1 | `GET /oauth/authorize` judges client, redirect address, `code`, `S256` challenge, resource. Bad client or address answers 400 `{ error }` and never redirects. Other faults redirect to the client with the error. Valid redirects 302 to `<issuer>/oauth/consent?<same parameters>`. | `oauth.core.ts` `judgeAuthorizationRequest`, `buildConsentLocation` (ported); `oauth.service.ts` `beginAuthorization`; `oauth.controller.ts` `authorizationRouter` [controller-split-routers] | controller tests on each verdict |
| R2.2 | The page needs the client name with no session. `POST /oauth/authorize/options` judges the same parameters and answers `{ clientName, options, refusalRedirect }`. | `oauth.service.ts` `startConsent`; `consentRouter` in `oauth.controller.ts` (public, no `requireSession`) | controller test "answers the client name, the assertion options and the refusal address for a valid request" |
| R2.3 | Assertion with user verification required, against the existing passkeys, rpID from `readRelyingParty()` | `auth.core.ts` `selectAssertionPolicy(purpose)`: `authentication` gives `preferred` and `requireUserVerification: false` (unchanged login), `consent` gives `required` and `true`. `passkey.adapter.ts` `buildAuthenticationOptions` and `checkAuthentication` take the policy. | `auth.core.test.ts` table test; `passkey.adapter.test.ts` asserts `userVerification: 'required'` reaches the options; controller test "refuses an assertion made without user verification" |
| R2.4 | One verification function shared by login and consent, issuing no session | `auth.service.ts`: extract `verifyPasskeyAssertion({ response, clientAddress, now, purpose })` (rate limit via `consumeAttempt`, `takeUsableChallenge(response, purpose)`, credential lookup, `checkAuthentication`, counter update) and `startPasskeyAssertion(now, purpose)`. `finishAuthentication` becomes `verifyPasskeyAssertion(... 'authentication')` then `issueSession`. `startAuthentication(now)` calls `startPasskeyAssertion(now, 'authentication')`. `ChallengePurpose` in `passkey.core.ts` gains `'consent'`, so a login challenge cannot approve a consent and the reverse. | `auth.controller.test.ts` passes unchanged; controller tests "sets no cookie on approval", "shares the per-address attempt limit with sign-in", "refuses a login challenge at approval" |
| R2.4 | `POST /oauth/authorize/approval` body `{ authorization, response }`. Order: judge the authorization (400 `invalid-authorization-request`), `verifyPasskeyAssertion(... 'consent')`, sweep expired codes, insert the code hash with a 60 s expiry, answer `{ redirectTo }` with `code` and `state` | `oauth.service.ts` `approveConsent`; `oauth.schema.ts` `consentApprovalSchema` | controller test "runs the whole flow" |
| R2.5 | « Refuser » is a link to `refusalRedirect`, built server side only after the request was judged valid, so it never points at an unregistered address | `oauth.service.ts` `startConsent` builds it with `buildRedirectLocation(redirectUri, { error: 'access_denied', state })` | controller test asserts `refusalRedirect` |
| R2.6 | A failed assertion throws `passkey-verification-failed` (401) and inserts no code | `approveConsent` verifies before `insertAuthorizationCode` | controller test "issues no code when the passkey is not recognised", counts `oauth_authorization_code` rows = 0 |
| R3.1 | Code claimed by `DELETE ... RETURNING`, bound to client, redirect address and PKCE verifier. A DSQL conflict (`40001`) on the claim counts as lost. | `oauth.repository.ts` `claimAuthorizationCode` [repository-conditional-claim]; `token.core.ts` `isCodeExchangeAccepted` (ported); `token.service.ts` `exchangeAuthorizationCode`, with `isRetryableConflict` from `memory/memory-changes.core.ts` | controller test "runs the whole flow, and the code cannot be spent twice" |
| R3.2 | 32 random bytes, base64url. Access one hour, refresh 90 days. Hashes only. | `token.service.ts` `mintOpaqueToken`; `token.core.ts` `hashToken`, `selectTokenExpiries`, `buildTokenResponse` (`scope: 'talos'`) | controller test reads `oauth_grant` and finds no raw token |
| R3.3 | Refresh token `<family>.<secret>`. Rotation is a conditional `UPDATE ... WHERE refresh_token_hash = presented`. Any other token of the family deletes the grant and is reported as `AssistantTokenReplayedError`. | `token.core.ts` `judgeRefresh` (`rotate`, `replayed`, `revoke`, `unknown`; no epoch), `composeRefreshToken`, `readRefreshTokenFamily`; `oauth.repository.ts` `hasRotatedGrant`; error class in `oauth.types.ts` | controller tests "rotates the refresh token, and a replay of the old one revokes the grant and is reported", "revokes the grant when a token two rotations old is replayed" |
| R3.4 | Delete the grant holding the token's hash as access or refresh token. Always 200 `{}`. | `token.service.ts` `revokeToken`; `oauth.repository.ts` `deleteGrantHoldingToken` | controller test "always answers 200 to a revocation, and the revoked token stops working" |
| R4.1 | `GET /api/oauth/grants` (session) answers `{ items: { id, clientName, createdAt, lastUsedAt }[] }`, newest first, ISO strings | `grantsRouter` behind `requireSession`; `oauth.repository.ts` `listGrants` (inner join `oauth_client`) | controller test "lists the grants with client name, creation and last use" |
| R4.2 | `DELETE /api/oauth/grants/:id` (session) deletes the grant and answers `{ ok: true }`, known or not (D7) | `oauth.service.ts` `revokeAssistantGrant`; `oauth.schema.ts` `grantIdParamSchema` (`z.uuid()`) | controller test "revokes one grant, and its access token answers 401 at the next call" |
| R5.1 | Stateless Streamable HTTP, `enableJsonResponse`, no session id, server built per request. `GET` and `DELETE` answer 405 with `Allow: POST`. | `api/src/mcp/mcp-server.adapter.ts` [adapter-external-service], ported; `api/src/mcp/mcp.controller.ts` [controller-dispatch] mounted at `/mcp` | `mcp.controller.test.ts` "answers 405 to GET and DELETE" |
| R5.2 | 401 `{ error: 'invalid_token' }` with `WWW-Authenticate: Bearer resource_metadata="<issuer>/.well-known/oauth-protected-resource/mcp"` | `api/src/oauth/bearer-grant.middleware.ts` [middleware-session-gate]; `token.core.ts` `buildBearerChallenge`; `token.service.ts` `authenticateAccessToken` | `mcp.controller.test.ts` "answers 401 with the protected resource metadata address" for no token, an unknown token and an expired one |
| R5.3 | Every valid call sets `last_used_at = now`. A DSQL conflict on that write is swallowed and recorded as the wide event field `oauth.last_use_conflict`. Pragma's five-minute throttle is dropped, since the spec says every call (D8). | `token.service.ts` `recordGrantUse`; `oauth.repository.ts` `updateGrantLastUse` | `mcp.controller.test.ts` "records the last use of the grant on each call" |
| R5.4 | Tools call services only, no HTTP and no copied rule | `api/src/agent/memory-tools.controller.ts`, `api/src/agent/memory-write-tools.controller.ts` and `api/src/routine/routine-tools.controller.ts` [controller-dispatch] import from `agent.service.ts`, `memory-read.service.ts`, `routine.service.ts` | `grep -rn "fetch\|app.request\|/api/agent" api/src/agent/*-tools.controller.ts api/src/routine/routine-tools.controller.ts` prints nothing |
| R5.5 | A thrown `TalosError` becomes `{ isError: true }` with `{ error: <code>, message, ...extra }`, so `memory-refused` keeps `operationIndex` and `issues`. Any other throw is passed to `reportFailure` (default `reportUnhandledError`) and answers `{ error: 'internal-error' }`. | `api/src/mcp/tool-result.core.ts` [core-decision] `describeToolRefusal`, `shapeToolResult`, `shapeToolFailure`, `serializeCompactly` (ported); `mcp-server.adapter.ts` `runTool` | `tool-result.core.test.ts`; `mcp.controller.test.ts` "reports an unexpected failure and answers internal-error" |
| R5.6 | Two English sentences per description, when to use and what it returns | the `description` of each tool in the three tools controllers | `tool-budget.test.ts` asserts each description has at most two sentences (`/[.!?](\s|$)/g` count ≤ 2) |
| R6 | Exactly eighteen tools, listed in this order: `activate_talos`, `get_startup_context`, `read_page`, `search_memory`, `query_memory_sql`, `read_document`, `read_state`, `list_skills`, `get_skill`, `list_frictions`, `write_changes`, `add_friction`, `add_todo`, `complete_todo`, `add_journal_entry`, `create_draft`, `start_claude_code_session`, `get_claude_code_session`. `activate_talos` comes first because R10.1 says it is called first. | `api/src/mcp/mcp.controller.ts` `ASSISTANT_TOOLS = [...MEMORY_READ_TOOLS, ...MEMORY_WRITE_TOOLS, ...CLAUDE_CODE_SESSION_TOOLS]` | `mcp.controller.test.ts` "lists exactly the eighteen tools" compares the name list |
| R6 limits | Each input reuses the route's Zod schema. `get_startup_context` takes `contextQuerySchema`, `read_page` and `read_document` `slugQuerySchema`, `query_memory_sql` `sqlBodySchema`, `read_state` `stateQuerySchema`. `search_memory` gets `searchToolInputSchema = { query: searchQuerySchema.shape.q, limit: searchQuerySchema.shape.limit }`, because the spec names the field `query`. | `api/src/agent/agent.schema.ts` adds `searchToolInputSchema` | `agent.schema.test.ts` adds a case |
| R6 write | `write_changes` takes `changeRequestSchema` with `operations` described by a catalogue derived from `changeOperationSchema` (D3) | `api/src/memory/operation-catalogue.core.ts` [core-projection] `describeOperationCatalogue(changeOperationSchema)` produces `entity.upsert(slug,kind,title,summary?,...); ...`; `memory-write-tools.controller.ts` uses `changeRequestSchema.extend({ operations: changeRequestSchema.shape.operations.describe(catalogue) })` | `operation-catalogue.core.test.ts` asserts every `op` of the union appears once and optional fields end in `?` |
| R6.1 | Read tools `{ readOnlyHint: true }`; `write_changes` `{ readOnlyHint: false, destructiveHint: false }` | `annotations` field of each `ToolDefinition`, passed to `registerTool` and kept by the custom list handler (risk K2) | `mcp.controller.test.ts` "advertises the annotations of every tool" reads `tools/list` |
| R6.2 | `write_changes` calls `recordAssistantChanges(request, now)` in `agent.service.ts`, which calls `applyChanges(request, { tokenName: ASSISTANT_TOKEN_NAME, now })`. `ASSISTANT_TOKEN_NAME = 'mcp'` sits in `agent/agent-token.core.ts`, beside `AGENT_TOKEN_NAMES`, and is not one of them (no SSM token answers to it). | `agent.service.ts`, `agent-token.core.ts`, `memory-write-tools.controller.ts` | `memory-write-tools.controller.test.ts` "records its events with token_name mcp" reads `memory_event.token_name` |
| R7.1 | `{ instruction }` trimmed, 1 to 4000 characters, no NUL | `api/src/routine/routine.schema.ts` `startSessionInputSchema` with `MAXIMUM_INSTRUCTION_LENGTH = 4_000` and `.regex(/^[^\0]*$/)` | `routine.schema.test.ts` cases for empty, 4001, NUL, padded |
| R7.2 | Draw `randomUUID()`, fire `fireRoutine('message', '[mcp-run <id>] <instruction>')` | `routine.service.ts` `launchMessageRun(id, fireText, now)`; text built by `api/src/routine/claude-code-session.core.ts` [core-decision] `buildMcpRunFireText(id, instruction)` | `claude-code-session.core.test.ts`; `routine-tools.controller.test.ts` asserts the fetched body's text ends with `message: [mcp-run <id>] <instruction>` |
| R7.3 | On `fired`, insert a run with that `id`, trigger `message`, subject = fire text cut to 200 characters, `sessionUrl`; answer `{ id, sessionUrl }` | `routine.service.ts` `launchMessageRun` takes the pre-drawn id; `claude-code-session.core.ts` `cutRunSubject` with `MAXIMUM_SUBJECT_LENGTH = 200` | tool test reads `routine_run` and finds the id, the trigger and a subject starting `[mcp-run ` of at most 200 characters |
| R7.4 | `skipped` throws `not-configured` (exists, 503); `failed` throws new `routine-fire-failed`. Neither inserts. | `launchMessageRun`; `TALOS_ERRORS` gains `'routine-fire-failed': { status: 502, message: 'Le lancement de la session a échoué.' }` | tool tests for both, `routine_run` count 0 |
| R7.5 | `{ readOnlyHint: false, destructiveHint: true }` | `routine-tools.controller.ts` | covered by the annotations test |
| R7.6 | Description says the routine writes `mcp-runs.<id>` when it ends and that `get_claude_code_session` reads it | `routine-tools.controller.ts` description | `tool-budget.test.ts` asserts the description contains `mcp-runs.<id>` and `get_claude_code_session` |
| R8.1 | `{ id: z.uuid() }` | `routine.schema.ts` `followSessionInputSchema` | `routine.schema.test.ts` |
| R8.2 | Answer `{ sessionUrl, firedAt, status: 'running' }` without the state key; with it, `{ sessionUrl, firedAt, ...value }` when the value is an object, else `{ sessionUrl, firedAt, value }` | `routine.repository.ts` `findRoutineRun(id)`; `memory-read.service.ts` adds `findMemoryStateValue(key): Promise<unknown>` returning `undefined` when absent (no throw); `claude-code-session.core.ts` `composeFollowedSession(run, stateValue)` and `selectMcpRunStateKey(id)` | core tests; tool test writes `mcp-runs.<id>` through `write_changes` then reads it |
| R8.3 | Unknown id throws new `routine-run-not-found` | `TALOS_ERRORS` gains `'routine-run-not-found': { status: 404, message: 'Session introuvable.' }`. It only ever travels inside a tool error, never as an HTTP 404 (spec problem 2). | tool test |
| R10.1 | No input. Description: "Call this first when the user says « Active Talos ». Returns the voice rules, the house rules and the current situation of the memory." | `api/src/agent/memory-tools.controller.ts`, `inputSchema: z.object({})`, `{ readOnlyHint: true }` | `tool-budget.test.ts` asserts the description contains `« Active Talos »` |
| R10.2, R10.3, R10.4 | One read of the four documents in the order `talos/vocal`, `talos/claude-md`, `talos/regles`, `preferences/redaction`, then `composeMemoryContext(DEFAULT_CONTEXT_BUDGET_BYTES, now)`. Answer `{ documents: { slug, content }[], missing: string[], context: string }`, documents in that order. No document under `talos/skills/` is read. | `memory-read.service.ts` `readActivation(now)`; `api/src/memory/activation.core.ts` [core-projection] `ACTIVATION_DOCUMENT_SLUGS` and `composeActivation(foundDocuments, context)` | `activation.core.test.ts` for order and `missing`; tool test with two of the four seeded asserts `missing` names the other two and no skill content appears |
| R10.5 | Read only | (out of scope) the documents are published by the Talos repository | the tool writes nothing: `memory_event` count unchanged in the tool test |
| R11.1, R11.2 | `list_skills` lists `listDocumentsUnder('talos/skills/')` (already sorted by slug, so by name) and answers `{ items: { name, description }[] }`. `name` is the slug after the prefix. `description` is the first non-empty line with `^#+\s*` removed and trimmed, or `''` for an empty document. | `memory-read.service.ts` `listSkills()`; `api/src/memory/skills.core.ts` [core-projection] `SKILL_SLUG_PREFIX`, `describeSkill(slug, content)` | `skills.core.test.ts`: heading line, plain line, leading blank lines, `## ` heading, empty content, nested name `a/b` |
| R11.3 | `get_skill` takes `{ name }` (`slugQuerySchema.shape.slug`'s limits) and calls `readMemoryDocument(SKILL_SLUG_PREFIX + name)`, which already throws `memory-not-found` | `memory-tools.controller.ts` | tool test for a known and an unknown skill |
| R12.1 | `list_frictions` answers `{ content }` of `etat/frictions`, `''` when absent | `memory-read.service.ts` `findMemoryDocumentContent(slug): Promise<string \| null>` (no throw); `FRICTION_LOG_SLUG = 'etat/frictions'` in `voice-operations.core.ts` | tool test before and after the first friction |
| R12.2 | Line `- <YYYY-MM-DD> \| <what> \| <cause> \| en cause : <culprit>`, `what` as given (trimmed only), today from `formatParisDate(now)` (`api/src/helpers/calendar/paris-clock.utils.ts`, Europe/Paris) | `api/src/agent/voice-operations.core.ts` [core-decision] `buildFrictionLine(today, friction)` and `buildFrictionOperation(today, friction)` returning `{ op: 'document.append', slug: FRICTION_LOG_SLUG, line }`; input `frictionInputSchema` in `agent.schema.ts` (`what`, `cause`, `culprit`, each `.trim().min(1).max(500)`, the short-text limit of `memory-changes.schema.ts`) | `voice-operations.core.test.ts`; tool test at 23:30 UTC on 2026-11-29 writes `2026-11-30`, the Paris day |
| R12.3, R12.4 | New operation `document.append { slug, line }` in the change pipeline. Applied by one statement, `INSERT INTO memory_document (slug, content, content_type, updated_at) VALUES (<slug>, <line> \|\| E'\n', 'markdown', <now>) ON CONFLICT (slug) DO UPDATE SET content = memory_document.content \|\| <separator> \|\| excluded.content, updated_at = excluded.updated_at RETURNING content`, where the separator is `E'\n'` when the stored content is not empty and does not end in a newline, else `''` (`CASE WHEN memory_document.content = '' OR memory_document.content LIKE E'%\n' THEN '' ELSE E'\n' END`; `LIKE` is already used on DSQL by `listDocumentsUnder`). The client sends one line, never the document. See "How document.append stays atomic" below. | `memory-changes.schema.ts` adds `z.object({ op: z.literal('document.append'), slug: slugSchema, line: longTextSchema.min(1).regex(SINGLE_LINE_PATTERN) })` with `SINGLE_LINE_PATTERN = /^[^\r\n]*$/`; `memory-record-operations.service.ts` `appendDocumentOperation`; `memory-write.repository.ts` `appendDocumentLine(executor, { slug, line, now })` [repository-atomic-counter]; `memory-changes.service.ts` `OPERATION_HANDLERS['document.append']`; `memory-changes.core.ts` `selectOperationSubject` maps it to `{ objectType: 'document', objectId: slug }` | the handler table and the subject switch are exhaustive over `ChangeOperation['op']`, so typecheck fails until both carry it; `agent.controller.test.ts` cases; `memory-changes.schema.test.ts` "refuses a line holding a newline" |
| R12.4 event | The event is recorded by `applyChunk` like every operation: `token_name = 'mcp'` from the caller, `before` the stored content read in the same transaction before the write (or null), `after` `{ slug, line }`, status `created` or `updated` from that read | `appendDocumentOperation` | tool test reads the `memory_event` row |
| R13.1 | `add_todo { text, list?, dueDate? }` builds `{ op: 'todo.add', list: list ?? 'personal', text, dueDate }` | `voice-operations.core.ts` `buildTodoOperation`; input `todoInputSchema` in `agent.schema.ts` reusing `TODO_LIST_NAMES` | core test; tool test answers `{ id, status: 'created' }` and the todo is listed by `GET /api/todos` |
| R13.2 | `complete_todo { id }` builds `{ op: 'todo.update', id, done: true }`. The operation already sets `doneOn` to today in Paris when `done` is true and no `doneOn` is given (`MEMORY-CONTRACT.md` §6), so the tool sends no date. Description: "Use it to mark one todo done, after finding its id with get_startup_context or search_memory. Returns the todo's id and whether it changed." | `buildCompleteTodoOperation`; `memory-write-tools.controller.ts` | tool test reads `done_on` = the Paris day |
| R13.3 | `add_journal_entry { heading, markdown }` builds `{ op: 'journal.append', slug: 'journal/<today>', heading, markdown }` | `buildJournalOperation(today, entry)` | tool test reads `journal/<today>` and finds `## <heading>` |
| R13.4 | `create_draft { channel, recipients, subject?, body }` builds `draft.upsert` with `status: READY_DRAFT_STATUS` (`domain/draft-status.core.ts`), `createdOn: today` and `slug: etat/brouillons/<today>-<words>-<suffix>`, where `<words>` is the subject, or the recipients without one, through `normalizeAliasValue` (`memory/memory-text.core.ts`), non `[a-z0-9]` runs turned into `-`, cut to 40 characters, and `<suffix>` the first 6 characters of a fresh uuid (D15). Description: "Use it to prepare a message the owner will send himself. It never sends anything, and returns the draft's slug." | `buildDraftOperation(today, suffix, draft)`, `buildDraftSlug`; `draftInputSchema` in `agent.schema.ts` | core tests for slug shapes; tool test finds the draft under `GET /api/drafts` with status `pret` |
| R13 common | Each simple write calls `applyAssistantOperation(operation, now)` in `agent.service.ts`: `applyChanges({ idempotencyKey: 'mcp-' + randomUUID(), actor: ASSISTANT_ACTOR, operations: [operation] }, { tokenName: ASSISTANT_TOKEN_NAME, now })` with `ASSISTANT_ACTOR = 'assistant'`, and answers `{ id, status }` from `results[0]`, except `add_friction`, which answers `{ status, line }`, and `create_draft`, which answers `{ slug, status }` | `agent.service.ts`, `memory-write-tools.controller.ts` | tool tests read `memory_event.actor = 'assistant'` and `token_name = 'mcp'` |
| R13 annotations | `add_friction`, `add_todo`, `complete_todo`, `add_journal_entry`, `create_draft`: `{ readOnlyHint: false, destructiveHint: false }`. `list_skills`, `get_skill`, `list_frictions`, `activate_talos`: `{ readOnlyHint: true }` | the tool definitions | the annotations test covers all eighteen |
| R14.1 | Contracts | `MEMORY-CONTRACT.md`: §4 adds the OAuth bearer of `/mcp`, `memory_event.token_name` lists `mcp`, §6 gains the `document.append` row (`slug`, `line`: appends `line` and a newline at the end of the document, creating it as markdown, a line holding `\n` or `\r` refused), new §9 "MCP endpoint" with the tool table, the annotations and the `mcp-runs.<id>` state key `{ status, summary, links }`. `CONTRAT.md`: API section gains the OAuth, consent and grants routes and `/mcp`; Firing a run gains the `[mcp-run <id>]` line; Screens gains the consent page and « Assistants connectés » in Réglages; the routine run paragraph says an MCP run is a `message` run. | `grep -c "mcp-runs" MEMORY-CONTRACT.md CONTRAT.md` and `grep -c "document.append" MEMORY-CONTRACT.md` print at least 1 each |
| R14.2 | Vocabulary and invariants | `VOCABULARY.md` gains « Assistant client » (`AssistantClient`, `oauth_client`, lives in `api/src/oauth/`) and « Assistant grant » (`AssistantGrant`, `oauth_grant`); « Routine run » and « Agent » mention the MCP run and the `mcp` token name; « Memory » names a **skill** (`talos/skills/<name>`) and the **friction log** (`etat/frictions`). New `api/src/oauth/INVARIANTS.md` and `api/src/mcp/INVARIANTS.md` with `Held by` lines naming the tests of this plan. `api/src/routine/INVARIANTS.md` updates the `subject` rule. | the vocabulary-paths check of pre-commit resolves every `Held by` |
| R14.3 | ADR | already written, `docs/adr/2026-11-29T1244-...md` | file exists |
| S1 (operator, 2026-11-29) | No cross-trust with pragma | covered by the design above | `oauth.controller.test.ts` "refuses every token, code, client and resource another authorization server issued": a `client_id` unknown to talos answers 400 `invalid_client` at authorize; `resource=https://pragma.borso.fr/mcp` answers `invalid_target` at authorize and at token; a well-formed opaque access token and a `<family>.<secret>` refresh token talos never issued answer 401 at `/mcp` and `invalid_grant` at token; both metadata documents contain no address outside the issuer |
| Out of scope | Other users, scopes, the routine's writing of `mcp-runs.<id>`, lint/export/status/graph tools, a preview | (out of scope) | the tool list test fixes eighteen names |

### How `document.append` stays atomic

`journal.append` and `document.write` read the row, build the new content in TypeScript and upsert it (`memory-record-operations.service.ts`). That is a read, then a write. On DSQL two such transactions on one row conflict at commit: DSQL's optimistic concurrency refuses the second with SQLSTATE `40001`, and `applyChunkWithRetry` (`memory-changes.service.ts`) re-runs the chunk up to `MAXIMUM_CONFLICT_ATTEMPTS = 3` times, so the retry re-reads and both appends land. On the local Postgres the tests run, the default `READ COMMITTED` raises no conflict, and the second upsert silently overwrites the first. A test of two concurrent appends would then fail, or pass only by luck, for the read-modify-write form.

`document.append` therefore does the concatenation in the database, in the one `INSERT ... ON CONFLICT DO UPDATE` above. On Postgres the conflicting row is locked and the second statement appends to the first one's result. On DSQL the loser of the commit gets `40001` and the existing retry runs it again against the committed content. The read that fills the event's `before` and the status is the only read, and a stale read there changes the event, never the content. Measured nothing on DSQL from this session: the retry path is covered by the existing `isRetryableConflict` tests, and the concurrency test runs on Postgres.

A document is `text`, at most 1 MiB on DSQL (`MEMORY-CONTRACT.md` §1). An append past that fails in the database and answers `internal-error` (risk K19).

### Wiring, dependencies and the service worker

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| R5.1 deps | Add `"@hono/mcp": "catalog:"` and `"@modelcontextprotocol/sdk": "catalog:"` to talos `dependencies` (0.3.5 and 1.32.2 in `pnpm-workspace.yaml`). Covered by the spec and the ADR; no new ADR. `@simplewebauthn/browser` and `/server` are already there. | `apps/talos/package.json`, root `pnpm-lock.yaml` | `pnpm install --frozen-lockfile` passes in CI |
| Composition | `CreateAppOptions` gains `oauth?: { clock?: () => Date }` and `mcp?: { clock?: () => Date; reportFailure?: (error: unknown) => Promise<void> }`. Routes: `.route('/.well-known', discoveryRouter)`, `.route('/oauth', authorizationRouter)`, `.route('/oauth/authorize', consentRouter)`, `.route('/api/oauth/grants', grantsRouter)`, `.route('/mcp', buildMcpRouter(options.mcp))`, all inside the one chained expression. | `api/src/app.ts` [api-composition-root-with-one-error-translation] | `app.test.ts` still passes; the site's `hc<AppRouter>` reaches `api.oauth.authorize.options.$post` and `api.api.oauth.grants.$get` (typecheck) |
| Dev | `process.env.OAUTH_ISSUER ??= 'http://localhost:5180'`; vite proxies `/oauth/authorize`, `/oauth/token`, `/oauth/register`, `/oauth/revoke`, `/.well-known`, `/mcp` to the API | `api/src/main.dev.ts`, `vite.config.ts` | `scripts/dev-server.sh start talos`, then `curl -s localhost:5180/.well-known/oauth-authorization-server` answers the JSON |
| SW | The service worker must not serve the app shell, nor cache, for the API paths outside `/api/` | `site/public/sw.js`: early return for `/oauth/authorize`, `/oauth/token`, `/oauth/register`, `/oauth/revoke`, `/.well-known/`, `/mcp`; `UNCACHED_API_PREFIXES` gains `/api/oauth/` so the grant list stays out of the offline cache like `/api/auth/` | `site/src/sw/service-worker.test.ts` gains "leaves the authorization and MCP paths to the network" and "does not cache the assistant grants" |

### Front end

| Spec ref | Decision | Where it lands | Self-check |
|---|---|---|---|
| R2.2 | Public route `/oauth/consent`, outside `RequireSession`, declared before the catch-all | `site/src/App.tsx`; `loadConsentPage` in `site/src/screen-loaders.setup.ts`, not in `SCREENS_KEPT_FOR_OFFLINE` | `App.test.tsx` "opens the consent page without a session" |
| R2.2 | Page shell | `site/src/routes/ConsentPage.tsx` [route-detail-page], same frame as `LoginPage.tsx` | component test |
| R2.2, R2.3 | Panel reads the authorization parameters from the address, fetches options on mount, shows the client name, the scope sentence, « Autoriser avec ma passkey » and « Refuser » | `site/src/components/organisms/ConsentPanel.tsx` [organism-query-owning]; `consent-panel.core.ts` [core-view-intent] `readAuthorizationQuery(search)` and `selectConsentView({ isPending, isError, isApproved })` returning `loading`, `invalid`, `ready`, `leaving` | `consent-panel.core.test.ts` at 100% |
| R2.3, R2.4 | Options come from a query run on mount (`staleTime: Infinity`, `retry: false`, `gcTime: 0`), so the tap's first await is the WebAuthn call. Approval is a pessimistic mutation: `startPasskeyLogin(options)`, then `POST /oauth/authorize/approval`. A failure refetches the options, since the challenge was spent. | `site/src/lib/queries/consent.queries.ts` [query-module] `useConsentOptions(query)`, [query-pessimistic-mutation] `useApproveConsent()`; reuses `startPasskeyLogin` from `site/src/lib/passkey.adapter.ts` | `ConsentPanel.test.tsx` [test-component-render] with the adapter stubbed |
| R2.4 | Leaving for the client: once `redirectTo` is known, render `<a ref={followLinkOnAttach} href={redirectTo}>` | reuses `site/src/lib/departure.adapter.ts` | component test asserts `location.replace` received `redirectTo` |
| R2.5 | « Refuser » is a link styled as a quiet button to `refusalRedirect` | `ConsentPanel.tsx` | component test reads the `href` |
| R2.6 | Error shown with `role="alert"` from `selectAuthErrorKey(status)` (cancelled, refused, generic) | reuses `site/src/components/organisms/auth-panel.core.ts` | component test for a 401 |
| R2.7 | Mobile first, `w-full max-w-[480px]`, buttons stacked under `sm:` | `ConsentPanel.tsx` | `/visual-validation` at 375 px |
| R4.3 | « Assistants connectés » card after the passkeys card. Hidden while pending and when the list is empty; on a read error it shows `QueryState` with retry. Each row shows the client name, « Connecté le <date> », « Utilisé le <date> » or « Jamais utilisé », and « Révoquer ». A tap turns the row's button into « Confirmer » and « Annuler »; only « Confirmer » revokes. | `site/src/components/organisms/AssistantGrantSettings.tsx` [organism-mutation-panel], holds `confirmingGrantId` in `useState`; `site/src/components/molecules/AssistantGrantRow.tsx` [molecule-presentational]; `assistant-grant-settings.core.ts` [core-view-intent] `selectAssistantGrantSection({ isPending, isError, count })` returning `hidden`, `failed`, `listed`; `SettingsOverview.tsx` renders it between `PasskeySettings` and `NotificationSettings` | core test at 100%; `AssistantGrantSettings.test.tsx` "hides the section when no assistant is connected" and "revokes only after the confirmation" |
| R4.3 | Queries | `site/src/lib/queries/assistant-grants.queries.ts` [query-module] `useAssistantGrants()`, [query-optimistic-mutation] `useRevokeAssistantGrant()` with toast `ASSISTANT_REVOKED_TOAST` added to `mutation-toasts.core.ts` | `mutation-toasts.core.test.ts` gains the key |

### i18n keys (`site/src/i18n/fr.json`, flat keys)

| Key | Text |
|---|---|
| `consent.title` | Autoriser un assistant |
| `consent.question` | {{clientName}} demande l'accès à Talos. |
| `consent.scope` | Il pourra lire et modifier la mémoire, et lancer des sessions Claude Code. |
| `consent.allow` | Autoriser avec ma passkey |
| `consent.deny` | Refuser |
| `consent.invalid` | Demande d'autorisation invalide |
| `consent.leaving` | Retour vers {{clientName}} |
| `settings.assistants.title` | Assistants connectés |
| `settings.assistants.created-on` | Connecté le {{date}} |
| `settings.assistants.last-used` | Utilisé le {{date}} |
| `settings.assistants.never-used` | Jamais utilisé |
| `settings.assistants.revoke` | Révoquer |
| `settings.assistants.revoke-label` | Révoquer {{clientName}} |
| `settings.assistants.confirm` | Confirmer |
| `settings.assistants.revoke-failed` | Échec de la révocation |
| `toast.assistant-revoked` | Assistant révoqué |

Errors reuse `auth.error.cancelled`, `auth.error.refused`, `auth.error.generic` and `common.cancel`. Talos has only `fr.json`.

### CDK

| Change | Where | Test (`cdk/test/stack.test.ts`) |
|---|---|---|
| `ASSISTANT_PATH_PATTERNS` (seven patterns, `/oauth/authorize/*` included) as `api.extraPathPatterns` | `cdk/lib/stack.ts` | "routes the assistant and authorization paths to the API, after /api/*": `CacheBehaviors` lists `/api/*` then the seven patterns, each allowing `GET`, `OPTIONS`, `POST` |
| `OAUTH_ISSUER` | `cdk/lib/stack.ts` `api.environment` | "tells the API it issues assistant tokens for talos.borso.fr only": `OAUTH_ISSUER: 'https://talos.borso.fr'` |

Talos's stack test has no template snapshot, so no snapshot file changes. `infra/` is untouched, so `infra/shared` needs no `shared-deploy`.

## Decisions taken while planning

| # | Decision | Why |
|---|---|---|
| D1 | Tools live in the slice that owns their service: `agent/memory-tools.controller.ts` (ten reading tools), `agent/memory-write-tools.controller.ts` (six writing tools) and `routine/routine-tools.controller.ts` (two session tools). Two files in `agent/` keep each under a screen of definitions. `mcp/` holds the transport, the result shaping and the registry. | Pragma's D1. A tool is a controller role, and the slice stays vertical. |
| D2 | A tool refusal is a thrown `TalosError`, the same as a route. Pragma's `ToolRefusedError`, `refuseTool`, reference resolution, `defineDeletionTool`, `tool-page.core.ts`, `tool-confirmation.core.ts`, `tool-coverage.core.ts` and the `routes` field are not ported. | Nine explicit tools need no coverage gate against routes. Subtract before adding. |
| D3 | `write_changes` advertises `operations` as `unknown[]` with a derived catalogue in its description, not the full operation union. | Measured this session with `z.toJSONSchema`: the request schema is 449 characters with `unknown[]` and 13,383 with the full union. The catalogue derived from `changeOperationSchema` is 1,455 characters for 27 operations. Validation stays `applyChanges`', which answers `memory-refused` with `operationIndex` and `issues`. |
| D4 | One environment variable, `OAUTH_ISSUER`. The consent origin is the issuer, since site and API share `talos.borso.fr`. | Pragma needs two because its API has its own origin on previews. Talos has no preview. |
| D5 | `POST /oauth/authorize/options` also answers `clientName` and `refusalRedirect`. | R2.2 needs the name and R2.5 a safe refusal address with no session and no extra endpoint. |
| D6 | The consent challenge has purpose `consent`, stored in `webauthn_challenge` like the login one. | A challenge minted for one ceremony cannot be spent on the other. The column is `text`, so no migration. |
| D7 | `DELETE /api/oauth/grants/:id` is idempotent and answers `{ ok: true }`. | A 404 would reach the site as `200 text/html` (spec problem 2). |
| D8 | `last_used_at` is written on every valid MCP call, not throttled. | R5.3 says every call. A conflict is swallowed. |
| D9 | `GET /oauth/authorize` errors answer 400 JSON `{ error }`, which the browser shows as the error page. | Pragma's behaviour, already proven with claude.ai. A 400 is not rewritten by CloudFront. |
| D10 | Token replay is reported through `reportUnhandledError(new AssistantTokenReplayedError(clientId))`. | Talos has no tagged-failure reporter. A replay is a security event worth an alert. |
| D11 | Tool answers are the service's own body serialized by `serializeCompactly`, which drops null and empty fields. | R6 says "same as" the route. Talos's bodies are already small except the context, whose size the caller sets with `budget`. |
| D13 | `document.append` concatenates in SQL rather than reading and writing in TypeScript. | R12.3 requires both of two simultaneous appends to land, and the read-modify-write form loses one on Postgres (section above). |
| D14 | The event of an append stores `after = { slug, line }`, not the whole document. | A friction log grows with every line. Storing it twice per event, as `journal.append` does, would grow `memory_event` by the whole log at each friction. |
| D15 | `create_draft` makes its slug from today, the subject (or recipients) and six characters of a uuid. | `draft.upsert` overwrites an existing slug. Two drafts with the same subject on one day must not collide. No slug helper exists, so `normalizeAliasValue` is reused. |
| D16 | Simple writes record `actor = 'assistant'` and `token_name = 'mcp'`; `write_changes` keeps the `actor` the model sends. | R13 says "as write_changes would". `ChangeRequest` requires an actor, and a fixed one keeps the voice tools to the fields R13 names. |
| D17 | A skill's description strips every leading `#` and the spaces after them (`^#+\s*`). | R11.1 says "a leading `#`"; a skill opening with `## Title` would otherwise read `# Title`. |
| D18 | `activate_talos` is first in the tool list. | R10.1 says it is called first, and a model reads the list in order. |
| D12 | The `get_startup_context` description tells the model to pass a smaller `budget` in voice. The default stays 80,000 bytes. | R6 keeps the route's limits. The description is the only lever that changes nothing. |

## Tests per requirement

Talos has two vitest projects. `core` (jsdom) runs `*.core.test.ts`, `*.utils.test.ts`, `*.adapter.test.ts`, `*.schema.test.ts`, `cdk/test/**` and `site/src/**`. `back-e2e` (node, one fork) runs every other `api/src/**/*.test.ts` against a real Postgres that `scripts/local-postgres.sh` starts, through `pnpm run test:e2e`, with `truncateAllTables()` before each test.

| Requirement | Test file | Project |
|---|---|---|
| R1.1, R1.2, R1.3, R1.4, R1.5, R2.1, R2.2, R2.3, R2.4, R2.5, R2.6, R3.1 to R3.4, R4.1, R4.2, S1 | `api/src/oauth/oauth.controller.test.ts` [test-back-e2e]. Passkeys come from `test/software-authenticator.ts`, which gains an option `{ isUserVerified?: boolean }` so the UV-required refusal can be tested. A shared `test/assistant-utils.ts` [test-fixtures-object-mother] holds `useOAuthIssuer`, `buildAssistantHarness`, `connectAssistant` (register passkey, register client, options, assertion, approval, token) and `openMcpClient`. | back-e2e |
| Metadata, judges, expiries, registration window | `api/src/oauth/oauth.core.test.ts`, `redirect-uri.core.test.ts`, `token.core.test.ts` [test-pure-unit] | core |
| Zod inputs | `api/src/oauth/oauth.schema.test.ts` | core |
| R2.3 policy, R2.4 purpose | `api/src/auth/auth.core.test.ts`, `passkey.core.test.ts`, `passkey.adapter.test.ts` (added cases) | core |
| R2.4 refactor holds | `api/src/auth/auth.controller.test.ts` unchanged | back-e2e |
| R5.1, R5.2, R5.3, R5.5, R6 list, R6.1 | `api/src/mcp/mcp.controller.test.ts` | back-e2e |
| Transport | `api/src/mcp/mcp-server.adapter.test.ts` [test-node-adapter], with `@vitest-environment node` as pragma's | core |
| Result shaping, listing | `api/src/mcp/tool-result.core.test.ts`, `tool-listing.core.test.ts` | core |
| R5.6, R7.6, budgets | `api/src/mcp/tool-budget.test.ts` (section Pre-flight gates) | back-e2e |
| R5.4, R6, R10, R11, R12.1 | `api/src/agent/memory-tools.controller.test.ts`: each read tool answers what its route answers for the seeded `test/memory-fixture.ts`; R10 and R11 cases below | back-e2e |
| R6.2, R12, R13 | `api/src/agent/memory-write-tools.controller.test.ts`: `write_changes` records `token_name = 'mcp'`; a bad operation answers `memory-refused` with its `operationIndex`; R12 and R13 cases below | back-e2e |
| R12.3, R12.4 | `api/src/agent/agent.controller.test.ts` (exists) gains "appends a line to a document through POST /api/agent/changes, creating it when missing", "keeps both lines of two appends sent at once", "refuses a line holding a newline" | back-e2e |
| Catalogue | `api/src/memory/operation-catalogue.core.test.ts` | core |
| R10, R11, R12.2, R13 pure parts | `api/src/memory/activation.core.test.ts`, `skills.core.test.ts`, `api/src/agent/voice-operations.core.test.ts`, `agent.schema.test.ts`, `memory-changes.schema.test.ts`, `memory-changes.core.test.ts` (subject of `document.append`) | core |
| R7, R8 | `api/src/routine/routine-tools.controller.test.ts`, fire stubbed with `useTestSecrets({ 'fire-url', 'fire-token', 'secret-phrase' })` and `vi.stubGlobal('fetch', ...)` as `proposals.controller.test.ts` does | back-e2e |
| R7, R8 pure parts | `api/src/routine/claude-code-session.core.test.ts`, `routine.schema.test.ts` | core |
| R2.2, R2.5, R2.6, R2.7 | `site/src/components/organisms/consent-panel.core.test.ts`, `ConsentPanel.test.tsx`, `App.test.tsx` | core |
| R4.3 | `assistant-grant-settings.core.test.ts`, `AssistantGrantSettings.test.tsx` | core |
| SW | `site/src/sw/service-worker.test.ts` | core |
| R1.6 | `cdk/test/stack.test.ts` | core |

## Coverage and mutation gates that apply

- Coverage at 100% per file (statements, branches, functions, lines) for every `*.core.ts`, `*.utils.ts`, `*.adapter.ts` and `*.schema.ts` (`scripts/vitest-coverage-gate.ts`). New gated files: `oauth.core.ts`, `redirect-uri.core.ts`, `token.core.ts`, `oauth.schema.ts`, `tool-result.core.ts`, `tool-listing.core.ts`, `mcp-server.adapter.ts`, `operation-catalogue.core.ts`, `claude-code-session.core.ts`, `activation.core.ts`, `skills.core.ts`, `voice-operations.core.ts`, `consent-panel.core.ts`, `assistant-grant-settings.core.ts`, and the changed `memory-changes.schema.ts`, `memory-changes.core.ts`, `agent-token.core.ts`, `auth.core.ts`, `passkey.core.ts`, `passkey.adapter.ts`, `agent.schema.ts`, `routine.schema.ts`, `mutation-toasts.core.ts`.
- Mutation at 100% (Stryker, `stryker.config.js`) for `api/src/**/*.core.ts`, `*.utils.ts`, `*.adapter.ts` and `site/src/**/*.core.ts`, `*.utils.ts`, `*.adapter.ts`. Pre-push runs it on the pure files a push changes.
- `oauth.repository.ts`, the services, controllers and middleware are not gated and are held by the back-e2e tests.

## Risk register

| ID | Risk | Severity | Mitigation in plan | Detection if it slips |
|---|---|---|---|---|
| K1 | `POST /oauth/authorize/options` and `/approval` reach S3 in production | high | `/oauth/authorize/*` in `ASSISTANT_PATH_PATTERNS` | stack test lists the pattern; after merge `curl -s -o /dev/null -w "%{http_code}" -X POST https://talos.borso.fr/oauth/authorize/options` answers 400, not 403 |
| K2 | Annotations lost: pragma's custom `tools/list` handler rebuilds each tool without `annotations`, so `destructiveHint: true` on `start_claude_code_session` would not reach claude.ai and it would not ask before a launch | high | `listTool` in `mcp-server.adapter.ts` copies `annotations`; also passed to `registerTool` | `mcp.controller.test.ts` "advertises the annotations of every tool"; the owner sees a confirmation prompt on the first launch |
| K3 | A stolen session cookie authorizes a client | high | approval verifies a fresh `consent` assertion and never reads the cookie; UV required | controller tests "refuses an assertion made without user verification" and "refuses a login challenge at approval" |
| K4 | The refactor of `finishAuthentication` breaks sign-in | high | extraction keeps the `authentication` policy (`preferred`, no UV required) | `auth.controller.test.ts` unchanged and green |
| K5 | A token from pragma or any other server is accepted | high | own-table hash lookup; `invalid_target` on foreign `resource`; metadata names only the issuer | S1 test |
| K6 | The service worker serves the app shell for `/oauth/authorize` or caches a JSON document as the entry point | medium | early return in `sw.js` for the API paths outside `/api/` | `service-worker.test.ts` new cases |
| K7 | An API 404 turns into `200 text/html` | medium | no new HTTP route answers 404 (D7) | `grep -n "404" api/src/oauth/*.controller.ts api/src/mcp/*.controller.ts` prints nothing |
| K8 | Concurrent refresh, code claim or `last_used_at` write fails with DSQL `40001` | medium | claim and rotation treat a conflict as lost (`invalid_grant`); the last-use write swallows it | back-e2e tests run on Postgres, which does not raise `40001` the same way. Production shows it as `oauth.last_use_conflict` in the wide event and as `invalid_grant` refreshes in the logs |
| K9 | The hourly registration count races and lets an address register a few more than ten | low | accepted; the sweep bounds the table and a client cannot pass consent | wide event per registration; `SELECT count(*) FROM oauth_client` through `/api/agent/sql` |
| K10 | `query_memory_sql` (and `/api/agent/sql` today) can read `oauth_grant` hashes and `session` rows | low | hashes of 256 random bits give nothing to forge; the same exposure exists today for `session` | none beyond the existing one; recorded as an open question for a later narrowing, not this change |
| K11 | The instruction holds newlines and forges a second line the routine reads, such as `choix:` | low | the secret phrase stays the first line; `destructiveHint: true` makes claude.ai ask the owner before each launch; R7.1 allows newlines, so they stay | the routine run's subject and the session transcript show the full text |
| K12 | The tool list grows past what a voice model reads well | medium | budget test (Pre-flight gates); D3 keeps the operation union out of the schema | `tool-budget.test.ts` fails |
| K13 | A replayed refresh token goes unnoticed | medium | grant deleted and `AssistantTokenReplayedError` reported (D10) | Sentry issue `AssistantTokenReplayedError` |
| K14 | The merge is the first deployment (no preview) | medium | full back-e2e flow with real WebAuthn verification through the software authenticator; stack test for routing | after the deploy, the owner adds the connector in claude.ai; `curl https://talos.borso.fr/.well-known/oauth-protected-resource/mcp` answers talos's metadata |
| K16 | Two appends at once lose a line | high | D13, one statement | `agent.controller.test.ts` "keeps both lines of two appends sent at once" (`Promise.all` of two calls) |
| K17 | The friction's date is the UTC day near midnight | medium | `formatParisDate(now)` with the injected clock | tool test at 23:30 UTC |
| K18 | A draft overwrites another of the same day and subject | medium | D15 suffix | core test builds two slugs from two suffixes; tool test creates two drafts with one subject and finds both |
| K19 | The friction log passes 1 MiB and every append fails | low | none now; at one line per friction this is years away (inferred, not measured) | `internal-error` tool answers and Sentry issues on `document.append` |
| K20 | `activate_talos` answers more than a voice model reads well: four documents plus an 80,000-byte context | medium | R10.2 fixes the default budget, so the plan keeps it; the budget test records the measured size on the fixture | `tool-budget.test.ts` "activate Talos" task fails when it grows past its measured ceiling |
| K21 | A new operation breaks a client that switches over operation names | low | `grep -rn "'document.write'" api/src site/src domain` found only the schema, the handler table and the subject switch | typecheck over the exhaustive table and switch |
| K15 | `OAUTH_ISSUER` missing at runtime | low | CDK sets it; `readOAuthIssuer` throws a named `MissingOAuthConfiguration`, answered 500 and reported | stack test; Sentry |

## Code-quality self-check

- [ ] Type assertions are only `as const` and `as unknown`. The SDK's tool callback input is typed through `ToolDefinition<Schema>`, as pragma does.
- [ ] No `any`.
- [ ] No abbreviations or one-letter locals outside trivial loop indices.
- [ ] Magic numbers and strings extracted to named constants (lifetimes, 4000, 200, ten per hour, 30 days, status codes, header names).
- [ ] No prose comments. `borso/no-comments` refuses every comment a machine does not read, so the why goes in a name or the commit message. Stryker `disable` lines carry their reason, as in pragma.
- [ ] Function names describe the result, not the mechanism.
- [ ] Conventional-commit scope `talos`, and `docs` only for a commit that touches docs alone.
- [ ] Every pure helper lives in a `*.core.ts` or `*.utils.ts` with its sibling test at 100%.
- [ ] Every new file ends in a layer suffix from `docs/standards/01-naming.md` and carries its `// @FollowsBlueprint <id>`, as named in the tables above.
- [ ] Names follow `apps/talos/VOCABULARY.md`: assistant client, assistant grant, owner (never user or member), routine run.
- [ ] No pragma file is changed: `git diff --name-only origin/main | grep apps/pragma` prints nothing.

## Pre-flight gates

Run in order before push, from `apps/talos/`. The plan author ran each gate that can run on the tree as it stands, on 2026-11-29, under node v22.23.5 (the repository asks for 24; pnpm warns and runs).

1. `pnpm --filter @borso-app/talos build`. Ran: `✓ built in 5.16s`.
2. `pnpm run test:e2e api/src/database/migrations.audit.test.ts api/src/routine api/src/auth api/src/oauth api/src/mcp api/src/agent`. Ran on the current tree with the first two paths: `Test Files 2 passed (2)`, `Tests 6 passed (6)`.
3. `pnpm exec vitest run --project core cdk/test/stack.test.ts api/src/auth api/src/oauth api/src/mcp api/src/routine api/src/agent api/src/memory site/src/components/organisms site/src/sw --coverage --coverage.include='api/src/{oauth,mcp}/**' --coverage.include='api/src/**/{operation-catalogue,claude-code-session,activation,skills,voice-operations,memory-changes,agent-token,auth,passkey}.core.ts' --coverage.include='api/src/**/{memory-changes,agent,routine}.schema.ts'`. Ran on the current tree with `cdk/test/stack.test.ts api/src/auth/passkey.core.test.ts`: `Test Files 2 passed (2)`, `Tests 30 passed (30)`.
4. Tool budget, held by `api/src/mcp/tool-budget.test.ts` and run in gate 2. Budgets set by this plan:
   - eighteen tools exactly;
   - the whole `tools/list` answer at most 10,000 characters for eighteen tools (D3 measured 449 for the request schema and 1,455 for the catalogue; pragma's 35 tools measured 17,671, about 500 per tool);
   - each description at most two sentences (R5.6). The sentences R7.6, R10.1, R13.2 and R13.4 require are asserted by phrase: `mcp-runs.<id>` and `get_claude_code_session`; `« Active Talos »`; `get_startup_context` and `search_memory`; `never sends`;
   - "add a friction", "add a todo", "complete a todo", "add a journal entry", "create a draft": 1 call each, answer at most 300 characters;
   - "list the skills": 1 call; "activate Talos": 1 call, ceiling set to its size on `test/memory-fixture.ts` with the four documents seeded, measured once by the implementer and written into the test, because R10.2 fixes its budget;
   - "start a Claude Code session": 1 call, answer at most 200 characters;
   - "follow a session that has not finished": 1 call, at most 300 characters;
   - "add a todo": 1 `write_changes` call, answer at most 400 characters;
   - "read a state value": 1 call, at most 300 characters on the fixture;
   - "load the context in voice": 1 call with `budget: 20000`, at most 20,500 characters.
   A tool over budget is cut down, never given a higher ceiling (lower the water).
5. `pnpm run test:mutation` scoped by pre-push to the pure files changed. The hook runs it; listed because it is the slowest gate.
6. After the merge deploys, `curl -s https://talos.borso.fr/.well-known/oauth-protected-resource/mcp` answers `{"resource":"https://talos.borso.fr/mcp",...}` and `curl -s -o /dev/null -w "%{http_code}" -X POST https://talos.borso.fr/oauth/authorize/options` answers 400.
7. `human:` the owner adds `https://talos.borso.fr/mcp` as a custom connector in claude.ai, approves with his passkey, asks in voice for his todos, and sees claude.ai ask before a `start_claude_code_session` call.
8. `/visual-validation docs/features/talos/mcp-connector/spec/spec.md` against `scripts/dev-server.sh start talos`, at 375 px, for the consent page and Réglages.
9. `/technical-validation docs/features/talos/mcp-connector/spec/spec.md`.

## Open questions / unknowns

- None blocks implementation. K10 (the memory SQL tool can read every table of the schema, credentials' hashes included) predates this feature and is left as it is; narrowing it would change `/api/agent/sql`, which the spec does not ask.
- Unknown, not measured: the latency an MCP call adds by reading `oauth_grant` and writing `last_used_at` on DSQL. The ADR lists it the same way.

## Missing technical skills

- No `/mcp` skill. A skill holding the stateless Streamable HTTP setup, the annotations trap of a custom `tools/list` handler (K2) and the tool budget gate would have saved reading pragma's module and its plan.
- No `/oauth` skill for the RFC 9728, 8414, 7591 and PKCE flow with refresh-token families.
- No `/webauthn` skill for assertion policies (user verification, challenge purposes) and the software authenticator.
