---
status: open
found-in: '#509'
right: "the operator's own computer"
---

# Postgres on the operator's Mac

Install Postgres 16 on the Mac, so `scripts/dev-server.sh start <app>` runs an app with its API and its seeded database there.

```bash
brew install postgresql@16
```

Auto mode refused this install to the sweep of PR #509 on 2026-12-17. The formula is keg-only. `scripts/local-postgres.sh` already reads Homebrew's path.

## Done when

`scripts/local-postgres.sh start pragma` prints a `postgresql://` URL on the Mac, and `scripts/dev-server.sh start pragma` prints the site's URL.
