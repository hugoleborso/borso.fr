# Sentry reports only talos's unexpected failures

## Who it is for

The operator, who reads the Sentry issue list to find what broke in production. Today talos fills that list with refusals it answered on purpose, so a real crash hides among them.

## Evidence

Measured on 2026-12-01 in the `borsofr` Sentry project, over the last 14 days. Six of the ten unresolved issues are talos `TalosError` events with mechanism `auto.http.hono.context_error`, `handled: no`:

- `relation "memory_page" does not exist` on `POST /api/agent/sql`, 66 events. This is an agent's invalid query, answered 400.
- `invalid-agent-token` on `GET /api/agent/export`, 37 events, answered 401.
- `opération invalide` on `POST /api/agent/changes`, 16 events, answered 400.
- `clé inconnue : focus` and `clé inconnue : talos.instructions` on `GET /api/agent/state`, 11 events, answered 404.
- `page inconnue : …` on `GET /api/agent/page`, 3 events, answered 404.
- `column "slug" does not exist` on `POST /api/agent/sql`, 1 event, answered 400.

`app.ts` already reports only a failure answered 500 (`isUnexpectedFailure`). The events come from a second reporter. Sentry's default `Hono` integration captures every error left on the Hono context, and its default filter (`defaultShouldHandleError` in `@sentry/server-utils`) skips an error only when it carries a numeric `status` between 300 and 499. A `TalosError` carries a `code`, not a `status`, so every refusal passes the filter.

## Behaviour

Changed on 2026-12-31 by [the assistant that guessed the names it was told to look up](../../../../dantotsus/the-assistant-that-guessed-the-names-it-was-told-to-look-up.md). Rule 1 hid a defect that rang 19 times, and 32 calls a week were still refused a month later. Three refusals now reach Sentry, because the caller wrote a wrong call: `memory-refused`, `memory-not-found` (a key or a target outside the list the API serves) and `invalid-agent-token`. A page or a document that does not exist is `memory-slug-absent`. It is the answer to a question and stays out of Sentry.

1. Any other failure talos answers with a named refusal or a client error (4xx, or the 502 and 503 a `TalosError` names) reaches Sentry from neither reporter.
2. A failure talos answers 500 still reaches Sentry, once.
3. One function, `isReportableFailure` in `error-response.core.ts`, decides both reporters, so they cannot drift apart again.

Proof: a probe bundled with the same `sentryOrchestrionPlugin` the Lambda bundler uses (`infra/cdk/src/internal/handler-bundler.mjs`) throws a `TalosError('invalid-agent-token')` and a plain `Error` through a Hono app. With the default integrations, Sentry sends both. With `selectTracedIntegrations`, it sends only the plain `Error`.

## Out of scope

- The other full-stack apps. Their refusals carry an HTTP `status`, and Sentry shows none of their 4xx (measured, same query).
- Resolving the existing issues in Sentry. They stop receiving events once this deploys.
