---
summary: 'talos has no preview, so its passkey on rpID talos.borso.fr, its CloudFront path routing and anything that needs real time to pass can only be checked after the merge deploys to production. Locally, rate-limit buckets outlive a run and the first phone tap lands on the splash.'
triggers:
  output:
    - 'TALOS_RP_ID'
    - 'talos has no preview'
    - '"error":"rate-limited"'
    - 'isRealTouch.{0,3}false'
  commands:
    - 'dev-server\.sh start talos'
---

# Checks on talos that only production can run

talos deploys only to production. `apps/talos/cdk/bin/cdk.ts` refuses any other stage, because a preview would publish private data. So a validator on the dev server cannot reach three things.

| What | Why the dev server cannot show it | What holds it before the merge |
| --- | --- | --- |
| A passkey ceremony on rpID `talos.borso.fr` | `main.dev.ts` sets `TALOS_RP_ID` to `localhost`. A virtual authenticator signs for that rpID only | the passkey core and adapter tests, which use the rpID they are given |
| CloudFront sending a path to the API, such as `/oauth/*` or `/mcp` | only a deployed stack has the distribution. The dev server's Vite proxy is not CloudFront | `apps/talos/cdk/test/stack.test.ts`, which reads the synthesized behaviours |
| A rule that needs elapsed time, such as a client swept after 30 days | the browser cannot wait | an e2e test that moves the injected clock |

A visual validation marks these rows UNVERIFIABLE. The pull request lists them as gaps that point here. After the merge, check the first two once on `https://talos.borso.fr` with `curl` and a real phone.

## What it cost

PR for the MCP connector, 2026-11-29: five visual-validation runs each reported the same three rows as UNVERIFIABLE, and the PR body checker refused gaps with no entry to point at.

## The local rate-limit buckets outlive a validation run

The dev API counts client registrations per address in `auth_attempt`, in the local Postgres every run shares. Two validation runs of PR #435 found the `client-registration` bucket full from earlier runs (27 attempts), so every registration answered 429 for the first 20 minutes. A fresh `x-forwarded-for` gave no fresh bucket on dev. Before counting a limit, empty the bucket in the local database: `DELETE FROM auth_attempt WHERE ip_hash LIKE 'client-registration:%'`.

## The first phone tap after `phone.sh start` lands on the splash

Talos shows a full-screen « TALOS » splash for about four seconds. The first `scripts/phone.sh touch` after `phone.sh start` landed on it and reported `isRealTouch: false`. Wait for a selector of the page before the first touch.
