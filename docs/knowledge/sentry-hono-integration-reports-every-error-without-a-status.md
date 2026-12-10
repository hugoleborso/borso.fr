---
summary: "Sentry's default `Hono` integration reports every error left on the Hono context unless it carries a numeric `status` from 300 to 499, whatever the app's `onError` answered; an error that names its refusal another way needs `honoIntegration({ shouldHandleError })`."
triggers:
  paths:
    - 'apps/*/api/src/helpers/observability/error-reporting.adapter.ts'
  output:
    - 'auto\.http\.hono\.context_error'
    - 'defaultShouldHandleError'
---

# Sentry's Hono integration reports every error without a 4xx status

_PR #450, 2026-12-01._ talos's `app.ts` reported only a failure answered 500.
Sentry still showed six talos issues, 134 events over 14 days, for refusals
answered 400, 401 and 404, with mechanism `auto.http.hono.context_error` and
`handled: no` (measured in the `borsofr` project).

They came from a second reporter. `@sentry/aws-serverless` installs a `Hono`
integration by default (`getDefaultIntegrations({})` lists `Hono` beside
`Express`, `Fastify` and `Koa`, measured). It captures the error Hono leaves on
the context, and its default filter, `defaultShouldHandleError` in
`@sentry/server-utils`, skips an error only when it has a numeric `status`
between 300 and 499. A `TalosError` carries a `code`, so every refusal passed.

The other full-stack apps throw errors with an HTTP `status`, and Sentry shows
none of their 4xx (measured, same query).

What talos does now, in `selectTracedIntegrations`:

- It drops the default integration by name and adds
  `Sentry.honoIntegration({ shouldHandleError: isReportableFailure })`, the
  function `app.ts` also asks, so both reporters agree.
- `error-reporting.adapter.test.ts` runs the real default list through the
  filter and expects exactly one integration whose name contains `hono`. A
  Sentry upgrade that renames the default one fails that test instead of
  reporting refusals again.

A probe bundled with the Lambda's `sentryOrchestrionPlugin` proved the change:
with the defaults, Sentry sent a `TalosError` and a plain `Error`. With the
replacement, only the `Error`. The probe is not a test.
