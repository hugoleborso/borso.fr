---
status: done
summary: A member allows an assistant from its consent request, sees it in a list and disconnects it, and a new password from an admin ends it too.
artifacts:
  - apps/mois-des-darons/api/src/oauth/
  - apps/mois-des-darons/api/src/helpers/crypto/
  - apps/mois-des-darons/api/src/accounts/account-handling.adapter.ts
  - apps/mois-des-darons/api/src/accounts/accounts.repository.ts
  - apps/mois-des-darons/api/src/database/migrations/0004_assistants.sql
  - apps/mois-des-darons/test/mcp-utils.ts
  - apps/mois-des-darons/test/route-gates.test.ts
  - apps/mois-des-darons/VOCABULARY.md
---

## For the next slices

- `requireBearer` in `api/src/oauth/bearer-session.middleware.ts` guards `/mcp` in slice 10. After it, `getMemberId(context)` gives the member. No route uses it yet. It reads real time, because the provider dates its tokens in real time. Slice 10 injects a clock for the tools only.
- `connectAssistant(browser)` in `test/mcp-utils.ts` gives `{ clientId, accessToken, refreshToken }`. Slice 10 adds the MCP client there, and `@modelcontextprotocol/sdk` to `package.json`.
- Autoriser of slice 15 opens at `/?client_id=…&sig=…`. `GET /api/oauth/consent` with that query answers `{ clientName, pseudo }`. `POST /api/oauth/consent` takes `{ decision: 'allow' | 'deny', oauthQuery }`, where `oauthQuery` is the address query without its `?`, unchanged. It answers `{ redirectTo }`.
- An expired, changed or unknown request answers 400 `authorization-request-invalid`, a new refusal code. The page then says to start again from Claude.
- `GET /api/assistant-grants` answers `{ grants: [{ id, clientName, createdAt }] }`. `DELETE /api/assistant-grants/:id` answers 204.
- A test that calls `vi.resetModules()` must not load a pure module that has its own tests, or its mutants survive. `account-handling.adapter.test.ts` replaces the two OAuth adapters for that reason.

## Choices, for the pull request

- The consent request and the code last ten minutes, as the plan says. pragma gives both one minute, through the same setting, which is too short to sign up on the page.
- An access token opens nothing without its consent row. A code given before a disconnection and spent after it is therefore useless.
- 20 registrations per hour and per address, against 10 in pragma, because several friends may connect through the same Claude servers.
- An assistant can be connected and disconnected after the end. The spec does not say, and it can then only read. Slice 10 still has to refuse its writes.
- Signing out of the browser leaves the assistants connected. They ask for a new access token by themselves.
- No date of last use, since the spec does not ask for it. That leaves out pragma's `assistant_grant_use`.
- Assistants registered and never allowed are not swept, unlike in pragma. The app lives one month.
- No product event for assistants, since the spec lists five.

## Differences from the plan's file list

- No `oauth.environment.ts`: `accounts.environment.ts` already reads the same two variables.
- One `oauth.repository.ts` holds what the plan put in three.

## Checks

The 431 core tests pass at 100% coverage and the 150 back-end tests pass on Postgres. No mutant survives in the pure and adapter files changed. Lint, format, types and knip pass. Discovery, registration, the redirect to the consent address and a refused renewal answered through the local site. DSQL was not called, and no real Claude client connected.
