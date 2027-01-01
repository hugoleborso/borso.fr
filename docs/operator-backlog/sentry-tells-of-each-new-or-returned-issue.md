---
status: open
found-in: '#633'
right: 'Write access to the borsofr Sentry organisation, which a session has once its account connects Sentry'
---

# Sentry tells of each new or returned issue

Create one alert rule in project `borsofr`, environment `prod`, for every
application, the ones created later included:

- triggers `first_seen_event` and `regression_event`, any of them
- no filter on `app` or on the error
- email the issue owners, falling back to active members

BORSOFR-Q shows the need. Sentry marked it regressed on 2026-12-07 at 10:13 UTC,
and no rule fired.

The rules that name one error stay. Removing the ones this rule covers is a
separate deletion, with its own confirmation.

## Done when

`find_alert_rules` lists the rule with both triggers.
