# Talos memory as a remote MCP connector

The owner wants to talk to Talos in the Claude app's voice mode. He adds `https://talos.borso.fr/mcp` as a custom connector in his personal Claude account. Claude can then do on the memory what a Talos session does: read it, write it, start a Claude Code session and follow it. Only the owner can connect.

The owner settled these points on 2026-11-29 and they are not reopened here: read and write from the start; Talos is its own OAuth authorization server, as pragma is ([ADR-2026-10-23T0228](../../../../adr/2026-10-23T0228-pragma-is-its-own-oauth-authorization-server.md)); MCP is served from the API Lambda, as pragma does ([ADR-2026-10-23T0227](../../../../adr/2026-10-23T0227-pragma-serves-mcp-from-its-api-lambda.md)); the authorization page requires Talos's existing passkey; there is no new user and no sign-up; every OAuth client is revocable; the session-launch tool is annotated `destructiveHint: true`.

Today a session reaches the memory only with one of the three agent tokens (`lecture`, `build`, `mac`) through `/api/agent/*`. claude.ai connectors cannot carry a static token: they need OAuth with discovery, dynamic client registration and PKCE (inferred from pragma, whose design ADR-2026-10-23T0228 targets claude.ai connectors).

## Data shape

```ts
// oauth_client: one per Claude account (or other assistant) that registered.
interface AssistantClient {
  id: string;              // uuid, the OAuth client_id
  name: string;            // client_name from registration, 200 characters at most
  redirectUris: string[];  // https, or loopback http
  registeredAt: Date;
  registeredFrom: string;  // hash of the registering address (the hourly limit counts in auth_attempt)
}

// oauth_authorization_code: one-use, 60 seconds.
interface AssistantAuthorizationCode {
  codeHash: string;        // SHA-256, primary key
  clientId: string;
  redirectUri: string;
  codeChallenge: string;   // PKCE S256
  expiresAt: Date;
}

// oauth_grant: what a client holds once the owner allowed it.
interface AssistantGrant {
  id: string;              // uuid
  clientId: string;
  accessTokenHash: string;
  accessExpiresAt: Date;   // one hour
  refreshTokenHash: string;
  refreshFamily: string;   // hash of the family secret every refresh token of the grant starts with
  refreshExpiresAt: Date;  // 90 days
  createdAt: Date;
  lastUsedAt: Date | null;
}
```

### Records

| Record | Its own record, or part of what | Created from | Operator's answer |
| --- | --- | --- | --- |
| oauth_client | own record, one per assistant account that registers | `POST /oauth/register`, called by claude.ai | Talos owns its clients, tables and tokens, shared with nothing in pragma (brief and precision of 2026-11-29) |
| oauth_authorization_code | part of one consent, one use, 60 seconds | the consent page, after the passkey | Talos is its own authorization server and consent needs the passkey (brief of 2026-11-29) |
| oauth_grant | own record, one per allowed client, shown and revoked in Réglages | the token exchange that follows consent | every OAuth client is revocable (brief of 2026-11-29); showing them in Réglages is the author's choice, put to the operator in the pull request |

A routine run started from MCP is an ordinary `routine_run` row with trigger `message`. Its subject is the fire text after `message: `, cut to 200 characters, so it starts with `[mcp-run <id>]`. No column is added.

The memory event of a write made through MCP carries `token_name = 'mcp'`, distinct from `lecture`, `build`, `mac` and the PWA's null.

## R1. Discovery and registration

- R1.1 `GET /.well-known/oauth-protected-resource` and `/.well-known/oauth-protected-resource/mcp` answer RFC 9728 metadata naming `https://talos.borso.fr/mcp` as the resource and `https://talos.borso.fr` as the authorization server.
- R1.2 `GET /.well-known/oauth-authorization-server` answers RFC 8414 metadata with the four endpoints below, code flow only, PKCE `S256` only, public clients only (`token_endpoint_auth_methods_supported: ["none"]`).
- R1.3 `POST /oauth/register` (RFC 7591) registers a public client. Redirect addresses are `https://`, or loopback `http://` on any port. Anything else is refused with `invalid_redirect_uri`.
- R1.4 One address may register ten clients an hour; the eleventh is refused with 429. A registration refused for its redirect address does not count.
- R1.5 A client older than 30 days that holds no grant is deleted the next time any client registers.
- R1.6 CloudFront sends `/mcp`, `/oauth/authorize`, `/oauth/token`, `/oauth/register`, `/oauth/revoke` and `/.well-known/oauth-*` to the API, as pragma's stack does. `/oauth/consent` stays a page of the site.

## R2. Authorization requires the passkey

- R2.1 `GET /oauth/authorize` checks the client, the redirect address and the PKCE challenge. A bad client or redirect address never redirects to the client: it redirects to the site's own `/oauth/consent?error=<code>`, which shows the error in French. A valid request redirects to the site's `/oauth/consent` with the same parameters.
- R2.2 The consent page names the client, says it will read and write the memory and start Claude Code sessions, and offers « Autoriser avec ma passkey » and « Refuser ».
- R2.3 « Autoriser » runs a fresh WebAuthn assertion against the existing passkeys, rpID `talos.borso.fr`, user verification required. The session cookie is not enough: it is `SameSite=Strict`, so it is not sent on the navigation that comes from claude.ai, and the owner asked for the passkey at this step.
- R2.4 `POST /oauth/authorize/options` answers the assertion options and stores the challenge as the login ceremony does. `POST /oauth/authorize/approval` takes the authorization parameters and the assertion. It verifies the assertion with the same code as `/api/auth/login/verification`, under the same per-address attempt limit, then answers `{ redirectTo }` holding the code and the `state`. It sets no session cookie.
- R2.5 « Refuser » redirects to the client with `error=access_denied` and the `state`.
- R2.6 A failed assertion issues no code and shows the error on the page.
- R2.7 The page works at 375 px wide.

## R3. Tokens

- R3.1 `POST /oauth/token` exchanges a code once, bound to its client, redirect address and PKCE verifier. A second exchange is refused with `invalid_grant`.
- R3.2 It answers an opaque access token (one hour) and refresh token (90 days). Only SHA-256 hashes are stored.
- R3.3 Every refresh rotates both tokens. Presenting any older refresh token of the grant's family revokes the whole grant.
- R3.4 `POST /oauth/revoke` (RFC 7009) revokes the grant of the token it is given, and answers 200 for any token, known or not. A request with no token answers 400 `invalid_request`, as RFC 7009 section 2.2.1 allows.

## R4. Revoking a client

- R4.1 `GET /api/oauth/grants` (session required) lists the grants: client name, created, last used.
- R4.2 `DELETE /api/oauth/grants/:id` (session required) revokes one. Its tokens stop working at the next call.
- R4.3 The Settings screen shows a section « Assistants connectés » with that list and a « Révoquer » button per line, after a confirmation. The section is hidden when the list is empty.

## R5. MCP endpoint

- R5.1 `POST /mcp` is stateless (Streamable HTTP, JSON answers, no session id), built per request with `@modelcontextprotocol/sdk` behind `@hono/mcp`, both already in the catalog. `GET` and `DELETE` answer 405.
- R5.2 A call without a valid, unexpired access token answers 401 with `WWW-Authenticate: Bearer resource_metadata="https://talos.borso.fr/.well-known/oauth-protected-resource/mcp"`.
- R5.3 A valid call updates the grant's `lastUsedAt`.
- R5.4 Each tool calls the services in `api/src/agent/` and `api/src/memory/`. No tool calls the HTTP API, and no rule is copied.
- R5.5 A refusal (`TalosError`) is a tool error carrying its code. An unexpected throw is reported to error tracking and answers `internal-error`.
- R5.6 Tool descriptions are written for a model in voice mode: one sentence on when to use it, one on what it returns, in English.

## R6. Tools

Each tool takes the same limits as its route.

| Tool | Does | Same as |
|---|---|---|
| `get_startup_context` | the memory context a session reads first, `{ budget? }` | `GET /api/agent/context` |
| `read_page` | one memory page by slug | `GET /api/agent/page` |
| `search_memory` | full-text search, `{ query, limit? }` | `GET /api/agent/search` |
| `query_memory_sql` | one read-only SQL query | `POST /api/agent/sql` |
| `write_changes` | one batch of changes, the same `ChangeRequest` | `POST /api/agent/changes` |
| `read_document` | one memory document by slug | `GET /api/agent/document` |
| `read_state` | one state value by key | `GET /api/agent/state` |
| `start_claude_code_session` | starts the routine with an instruction | R7 |
| `get_claude_code_session` | the state of a session it started | R8 |
| `activate_talos` | tone, rules and current situation, called first | R10 |
| `list_skills`, `get_skill` | skills, loaded on demand | R11 |
| `list_frictions`, `add_friction` | the friction log | R12 |
| `add_todo`, `complete_todo`, `add_journal_entry`, `create_draft` | the four writes voice needs most | R13 |

- R6.1 Read tools are annotated `readOnlyHint: true`. `write_changes` is annotated `destructiveHint: false`, `readOnlyHint: false`.
- R6.2 `write_changes` records its events with `token_name = 'mcp'`.

## R7. Starting a Claude Code session

- R7.1 `start_claude_code_session` takes `{ instruction }`, 1 to 4000 characters after trimming, no NUL character.
- R7.2 It draws a uuid `id`, then fires the routine with `fireRoutine('message', '[mcp-run <id>] <instruction>')`, so the routine reads `message: [mcp-run <id>] <instruction>`.
- R7.3 On success it stores a routine run with that `id`, trigger `message`, the subject cut to 200 characters and the session address, and answers `{ id, sessionUrl }`.
- R7.4 Without `fire-url` it answers the tool error `not-configured`; when the fire fails, `routine-fire-failed`. Neither stores a run.
- R7.5 It is annotated `destructiveHint: true`, so claude.ai asks the owner before each call (verified by the owner on pragma's delete tool).
- R7.6 Its description says the routine writes its result to the state key `mcp-runs.<id>` when it ends, and that `get_claude_code_session` reads it.

## R8. Following a session

- R8.1 `get_claude_code_session` takes `{ id }` (a uuid).
- R8.2 It answers the routine run (`sessionUrl`, `firedAt`) and, when the state key `mcp-runs.<id>` exists, its value (`{ status, summary, links }` as Talos writes it). Without the key it answers `status: "running"`.
- R8.3 An id with no routine run answers the tool error `routine-run-not-found`.

## R10. Activating Talos

The operator added R10 to R13 on 2026-11-29, through the Talos session that commissioned this feature. He will open a voice conversation by saying « Active Talos ».

- R10.1 `activate_talos` takes no input. Its description says to call it first when the user says « Active Talos ».
- R10.2 One call answers, in this order: the documents `talos/vocal` (voice rules), `talos/claude-md`, `talos/regles` and `preferences/redaction`, then the startup context of `get_startup_context` at its default budget.
- R10.3 A missing document is skipped without an error. The answer names which ones were missing, so the model knows.
- R10.4 Skills are never part of this answer.
- R10.5 Talos publishes these documents from its own repository. This feature only reads them.

## R11. Skills on demand

- R11.1 A skill is the memory document `talos/skills/<name>`. Its first non-empty line, stripped of a leading `#`, is its one-line description.
- R11.2 `list_skills` answers `{ name, description }` for every document whose slug starts with `talos/skills/`, sorted by name.
- R11.3 `get_skill` takes `{ name }` and answers the document's content, or the tool error `memory-not-found`.

## R12. Frictions

- R12.1 `list_frictions` answers the content of the document `etat/frictions`, or an empty content when it does not exist.
- R12.2 `add_friction` takes `{ what, cause, culprit }` and appends one line `- <YYYY-MM-DD> | <what> | <cause> | en cause : <culprit>` to the end of `etat/frictions`, creating it when missing. The date is today in Europe/Paris. `what` keeps the owner's words.
- R12.3 The append happens on the server in one transaction: the client never sends the whole document, and two appends at once both land.
- R12.4 It goes through the change pipeline as a new operation `document.append { slug, line }`, so it records a memory event with `token_name = 'mcp'` like every other write, and agents gain the same operation on `POST /api/agent/changes`. A line holding a newline is refused.

## R13. Simple writes for voice

Each tool builds one operation of the change pipeline and applies it as `write_changes` would.

- R13.1 `add_todo` takes `{ text, list?, dueDate? }` and applies `todo.add` (list defaults to the personal list).
- R13.2 `complete_todo` takes `{ id }` and applies `todo.update` marking it done today. Its description tells the model to find the id with `get_startup_context` or `search_memory` first.
- R13.3 `add_journal_entry` takes `{ heading, markdown }` and applies `journal.append` to today's journal.
- R13.4 `create_draft` takes `{ channel, recipients, subject?, body }` and applies `draft.upsert` with status `pret` (`READY_DRAFT_STATUS`) and today's date. Its description says it never sends anything.

## R14. Documents

- R14.1 `MEMORY-CONTRACT.md` and `CONTRAT.md` describe the MCP endpoint, the tools, the `document.append` operation, the `mcp` token name and the `mcp-runs.<id>` state key the routine writes.
- R14.2 `VOCABULARY.md` gains « Assistant client » and « Assistant grant », with an `INVARIANTS.md` in each new folder.
- R14.3 An ADR records that Talos reuses pragma's OAuth design with a passkey assertion at consent instead of the session.

## Out of scope

- Other users, sign-up, scopes narrower than the whole memory.
- The routine's side in the Talos repository, which writes `mcp-runs.<id>`, and the documents `talos/vocal`, `talos/claude-md`, `talos/regles` and `talos/skills/*`, which Talos publishes.
- `/api/agent/lint`, `/export`, `/status` and the graph tools. A session in voice has no use for them, and the tool list stays short for the model.
- A preview: Talos has none, so the merge is the first deployment.
