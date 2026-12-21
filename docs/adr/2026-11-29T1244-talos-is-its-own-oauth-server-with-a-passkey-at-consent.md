# ADR-2026-11-29T1244: talos is its own OAuth server, and consent takes a fresh passkey assertion

- **Status:** superseded by ADR-2026-12-19T1234
- **Date:** 2026-11-29
- **Deciders:** Hugo Borsoni
- **Tags:** mcp-connector, security, data

## Context

The owner wants to reach the Talos memory from the Claude app in voice mode, as a custom connector at `https://talos.borso.fr/mcp` ([spec](../features/talos/mcp-connector/spec/spec.md)). A claude.ai custom connector authenticates with OAuth: protected resource discovery (RFC 9728), server metadata (RFC 8414), dynamic client registration (RFC 7591) and an authorization code with PKCE. pragma already serves exactly this from its API Lambda ([ADR-2026-10-23T0228](./2026-10-23T0228-pragma-is-its-own-oauth-authorization-server.md), [ADR-2026-10-23T0227](./2026-10-23T0227-pragma-serves-mcp-from-its-api-lambda.md)). Talos has one user, its owner, who signs in with a passkey (rpID `talos.borso.fr`) and then holds a session cookie set `SameSite=Strict` (`apps/talos/api/src/auth/auth.controller.ts`). Today the memory is reached only through three static agent tokens. No code is shared across apps, so pragma's module cannot be imported.

## Criteria

| Criterion | Raised by | Weight | Why it matters | How it is measured |
|---|---|---|---|---|
| Only the owner can connect | operator | high | The memory is private; anyone who completes consent reads and writes all of it. | Consent issues a code only after a passkey assertion verifies. |
| Works as a claude.ai connector | operator | high | The point of the feature is voice mode in the Claude app. | The connector completes discovery, registration, consent and a tool call. |
| No new identity, vendor or secret | author | medium | Each is an operator step and a new failure point for a one-person app. | Count of new SSM parameters, vendors and accounts. |
| Protocol code we own | author | medium | Security code we write needs the strongest gates. | Lines under `apps/talos/api/src/oauth/`, held at the app's coverage and mutation gates. |

## Decision

**Port pragma's authorization server and stateless MCP endpoint into talos, with a fresh passkey assertion at consent.** Talos serves the discovery documents, `/oauth/register`, `/oauth/authorize`, `/oauth/token`, `/oauth/revoke` and `POST /mcp` from its API Lambda. Clients are public with PKCE `S256`. Access tokens live one hour, refresh tokens 90 days and rotate, a replayed refresh token revokes its grant, and only hashes are stored. The consent page does not trust the session cookie: it runs a WebAuthn assertion of an existing passkey, verified by the same code as the login ceremony, and only then issues the code.

**Talos's server is separate from pragma's, and the two trust nothing of each other.** Other people can reach pragma's MCP server, so the owner ruled on 2026-11-29 that pragma is a pattern to follow, not a server to reuse. Talos has its own `/mcp` endpoint, its own authorization server, its own clients, codes and tokens, and its own tables in its own database. A pragma token is worthless at Talos, and a Talos token is worthless at pragma. They share no server and no data.

**The code is an adapted copy, not a shared package.** The repository forbids cross-app imports, and `pnpm-workspace.yaml` holds no shared runtime package for API code: only `apps/*` and `infra/*`, and `infra/cdk` is CDK constructs. Creating one would move pragma's security code under two owners' tests, change pragma in a feature that is about Talos, and redeploy pragma on merge. The copy is held by Talos's own coverage and mutation gates. If a third app needs the same server, that is the trigger to extract a package.

It wins because it is the only option that satisfies both high criteria with no new identity.

## Consequences

- `+` The owner connects with the passkey he already has. No account, vendor or secret is added.
- `+` A stolen session cookie cannot authorize a new assistant, because consent asks the passkey again.
- `+` Each Claude account holds its own grant, listed and revocable from Settings.
- `-` Talos now owns a second copy of security-critical protocol code. A fix in pragma's OAuth module must be ported by hand, and no external audit has read either copy.
- `-` Dynamic registration is an open endpoint. It is rate limited per address and unused clients are swept, but anyone can register a client (they cannot pass consent).
- `-` Every MCP call costs one database read to resolve the token. Not measured.
- `~` A grant survives the removal of the passkey used at consent. Revocation is explicit, from Settings or `/oauth/revoke`.

## Alternatives considered

### Option A — Port pragma's server, passkey assertion at consent (chosen)

- **Raised by:** operator
- **Summary:** as in *Decision*.
- **Strengths:**
  - Consent proves possession of the owner's passkey at that moment.
  - Same flow as pragma, already proven against claude.ai.
- **Costs:**
  - A few hundred lines of protocol code and three tables in talos.
- **Rationale:** it meets both high criteria and adds nothing outside the database.

### Option B — Port pragma's server, session cookie at consent (rejected)

- **Raised by:** author
- **Summary:** do what pragma does: the consent page accepts the signed-in session and only asks to confirm.
- **Strengths:** one less ceremony for the owner.
- **Costs:** the cookie is `SameSite=Strict`, so the navigation that arrives from claude.ai carries none, and the owner would sign in anyway; relaxing it to `Lax` weakens every route of the app.
- **Rejection rationale:** loses on "only the owner can connect", since a session cookie alone would authorize a client. Shifting weights would not flip it, because the owner asked for the passkey.

### Option C — Paste an agent token into the connector (rejected)

- **Raised by:** author
- **Summary:** reuse the static Bearer tokens of `/api/agent/*`.
- **Strengths:** no protocol code.
- **Costs:** claude.ai custom connectors offer OAuth, not a static header (inferred from the connector form, which asks only for an OAuth client id and secret; not tested here).
- **Rejection rationale:** loses on "works as a claude.ai connector". It would win for a terminal client that accepts a header.

### Option D — Hosted provider (Auth0, WorkOS, Cognito) (rejected)

- **Raised by:** author
- **Summary:** delegate registration and login to a vendor.
- **Strengths:** protocol code maintained by the vendor.
- **Costs:** a vendor account, a secret, and a second identity for the owner that does not use the Talos passkey.
- **Rejection rationale:** loses on "no new identity, vendor or secret" and on the passkey requirement.

## Scores

|             | A: port + passkey | B: port + cookie | C: agent token | D: hosted |
|---|---|---|---|---|
| Only the owner | ✓ passkey at consent | ✗ cookie alone suffices | ✓ secret token | ✗ vendor identity |
| claude.ai connector | ✓ pragma's flow | ✓ pragma's flow | ✗ no static header | ✓ documented for MCP |
| Nothing new | ✓ none | ✓ none | ✓ none | ✗ vendor and secret |
| Code we own | ✗ the endpoints | ✗ the endpoints | ✓ none | ✓ almost none |

## Implementation pointers

- Spec: [`docs/features/talos/mcp-connector/spec/spec.md`](../features/talos/mcp-connector/spec/spec.md) R1 to R5
- Plan: `docs/features/talos/mcp-connector/plan/plan.md`
- Commit: stamped by `/after-task-kaizen` on merge
- Files: `apps/talos/api/src/oauth/`, `apps/talos/api/src/mcp/`, `apps/talos/api/src/auth/auth.service.ts`, `apps/talos/cdk/lib/stack.ts`
- Related ADRs: builds on ADR-2026-10-23T0228 and ADR-2026-10-23T0227
