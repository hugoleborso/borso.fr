---
summary: 'Headless Chromium here cannot create a push subscription: `pushManager.subscribe` fails with `push service not available` even with notifications granted, so a claim about a real subscription is held by a unit test of the worker, not a browser pass.'
triggers:
  output:
    - 'push service not available'
    - 'Blocked by this browser'
---

# Headless Chromium has no push service

On 2026-12-03 the image's Chromium, launched by Playwright with
`grantPermissions(['notifications'])` on the page's origin, answered
`pushManager.subscribe({ userVisibleOnly: true, applicationServerKey })`
with `AbortError: Registration failed - push service not available`, and
`Notification.permission` still read `denied` (measured). Through
agent-browser the same tap answered `Blocked by this browser`.

A subscription needs the browser vendor's push service, which a headless
build in this sandbox does not reach. So no browser pass here can create a
subscription, receive a push, or watch one get dropped.

## What to do instead

- Hold what the worker does with a subscription in a unit test that loads
  the worker with stand-in globals, as
  `apps/pragma/site/src/sw/service-worker.test.ts` and
  `infra/cdk/test/unit/retired-service-worker.test.ts` do.
- Hold what the API does with a dead endpoint (404 or 410 prunes it) in the
  API's own tests.
- In a validation report, a row that needs a live subscription is a tool gap
  and cites this entry.
