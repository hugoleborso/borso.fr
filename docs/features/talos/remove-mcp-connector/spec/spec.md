# Talos no longer serves its remote MCP connector

Who it is for: Hugo, who now speaks to Talos through the voice mode of Claude Code and decided on 2026-12-22 that the connector at `https://talos.borso.fr/mcp` is no longer used. What changes for him: Talos has one less public door to his memory, and « Réglages » no longer has a place for « Assistants connectés ». The next maintainer inherits no OAuth server and no tool list in `apps/talos`.

The connector is already off in his Claude account, and the `talos` repository publishes nothing for it.

## Behaviours

- B1 The API has no route at `/mcp`, `/oauth/*`, `/.well-known/*` or `/api/oauth/*`. Each answers 404 from the API, with a session or without one.
- B2 CloudFront sends only `/api/*` to the API, and the Lambda has no `OAUTH_ISSUER` variable.
- B3 `/api/agent/*` keeps its routes, inputs, answers and the three tokens `lecture`, `build` and `mac`. `GET /api/agent/context` returns the same text, byte for byte. The documents `talos/*` and the states `mcp-runs.*` stay readable there.
- B4 Sign-in, passkey registration, passkey removal, sign-out and the session cookie work as before. A session opened before the deployment stays open. Better Auth gets the same base URL in production, `https://talos.borso.fr`, now derived from `TALOS_RP_ID`.
- B5 « Réglages » shows « Scan », the passkeys, the notifications and the sign-out, in that order, and never « Assistants connectés ».
- B6 `/oauth/consent` is not a screen any more. It behaves as any unknown address of the app: « Jour » for a signed-in owner, the sign-in page otherwise.
- B7 A decision on a proposal still fires the routine. « Lancements » still lists the 20 newest stored runs, those the connector started included.
- B8 The service worker still keeps `/api/auth/` and `/api/push/` out of its cache and serves the other reads and screens as before.
- B9 No data is deleted. No migration is added, and `drizzle-kit generate` finds nothing to change, so the Drizzle definitions of the OAuth tables stay.
- B10 pragma keeps its connector, its OAuth server and every answer they give. The OAuth code of `packages/shared/account-handling` that pragma alone still uses now lives in `apps/pragma/api/src/`, in the folders `oauth/`, `auth/` and `helpers/crypto/`, because a shared module needs two importing apps. Hugo chose this on 2026-12-22 over an exception in `scripts/quality/check-shared-package-admission.ts`.

## Out of scope

- Dropping the OAuth tables, the documents `talos/*` and the states `mcp-runs.*`. Hugo decides on them in the pull request.
- Any change to what pragma's connector does. Only the place of its code changes (B10).
