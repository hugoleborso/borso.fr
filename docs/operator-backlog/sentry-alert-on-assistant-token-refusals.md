---
status: open
found-in: 'claude/better-auth-migration'
right: 'The Sentry console of project `borsofr`'
---

# Sentry alert on assistant token refusals

Create one Sentry alert rule per app, for pragma and talos, that fires when the assistant token refusals the API reports in a day exceed the daily count of the week before the Better Auth switch merged. A refused refresh is how a connector that lost its grant at the switch shows up, so this rule is the zero-defect alarm of `docs/features/meta/shared-account-handling/spec/spec.md`.

Find the event to filter on with `grep -rn "oauth.client" apps/pragma/api/src apps/talos/api/src`. Each refusal is reported with the tag `oauth.client` set to the client id. Before the switch, pragma reports only a replayed refresh token this way and answers an unknown one with no event (read in `apps/pragma/api/src/oauth/token.service.ts` on 2026-12-19). The baseline is therefore the count of the event the merged code sends, read in Sentry over the days before the merge. If no such count exists, use zero and fire on the first event.

Filter each rule on tag `app` equal to the app's slug and on environment `prod`. Send it to the issue owners, falling back to active members, as `borsouvertures-sentry-alert-rules.md` did.

## Done when

Project `borsofr` lists one rule for pragma and one for talos, each filtering on the token refusal event, the `app` tag and environment `prod`, with the threshold written in an `## Evidence` section beside the baseline it came from.
