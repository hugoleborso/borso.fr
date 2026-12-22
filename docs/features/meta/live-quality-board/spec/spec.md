# The 3S board reads Sentry and pragma by itself when it opens

For the operator, who asked on 2026-12-22 whether the board can pull its own data. Between two refreshes, last done on 2026-11-26, the board showed numbers nobody could date from the page.

## Behaviours

1. Opening the board queries Sentry and pragma with the reader's own connectors, over the last seven days in production. No session, credential or schedule is involved. Measured on 2026-12-22: the three calls in `scripts/quality/dashboard/live-datasets.json` answer rows.
2. One table shows, per application, the requests, the mean, the p50 and the p95 of the API as Sentry timed them, and the errors recorded. An application with errors and no request shows a dash for its times, never zero.
3. A list names each unresolved Sentry issue seen in the window, with its application, its events and a link. A line counts the bugs pragma users reported and nobody shipped.
4. A source that is still loading, refused or failed shows a dash. It never shows zero.
5. The page says when the session-refreshed part was built. That part holds CloudWatch, CI, `pnpm audit`, the weak points and the defect map, which no connector reaches.
6. `borsouvertures` counts as an app with an API, because `borsouvertures-prod-api` exists since its accounts shipped. Its latency, 5xx and throttles show on the board. They carry no ceiling until the operator sets one.

7. The page carries no explanatory paragraph. The operator found it had far too much text on 2026-12-22. The summary is one count, an error title holds on one line, and a card has a heading and its values.

The Sentry times are measured inside the Lambda, so they are lower than the API Gateway ones of the Speed card, which include the cold start.

## Out of scope

A scheduled refresh of the CloudWatch, CI and audit part. The operator decides it, because it adds a recurring job.
