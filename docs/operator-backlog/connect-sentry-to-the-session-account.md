---
status: open
found-in: '#633'
right: 'The connectors of the claude.ai account the sessions run on'
---

# Connect Sentry to the session account

Connect Sentry, organisation `borsofr`, region `https://de.sentry.io`, to the
claude.ai account that runs the kaizens. On 2026-12-31 the account of the
sessions had no Sentry connector (`ListConnectors`, measured), and the first
account had one.

`kaizen-judges-open-issues` refuses each kaizen pull request until
`search_issues` answers in its session, because a kaizen that cannot read Sentry
cannot say which issues a merge repaired.

## Done when

`search_issues` answers in a new session of that account.
