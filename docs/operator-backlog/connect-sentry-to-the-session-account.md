---
status: open
found-in: '#633'
right: 'The connectors of the claude.ai account the sessions run on'
---

# Connect Sentry and Pragma to the session account

Connect to the claude.ai account that runs the kaizens:

- Sentry, organisation `borsofr`, region `https://de.sentry.io`
- Pragma, the server of `https://pragma-music.fr`

On 2026-12-31 the account of the sessions had neither (`ListConnectors`,
measured), and the first account had Sentry.

`kaizen-judges-open-issues` refuses each kaizen pull request until
`get_issue_activity` answers in its session, because a kaizen that cannot read
Sentry cannot say which issues a merge repaired. It reads the reports of Pragma
from production without the connector. Marking one `shipped` needs
`save_improvement`, which only the connector gives, so until then its row stays
`open` and says so.

## Done when

`get_issue_activity` and `list_improvements` answer in a new session of that
account.
