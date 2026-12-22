---
date: 2026-12-22
introduced-at: conception
detected-at: local
severity: low
related-pr: '#494'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/dev-server.sh]
time-to-detect: weeks
tags: [meta, agents, dev-server, self-improvement-loop]
zone: scripts/dev-server.sh
recurs: [the-no-op-that-named-its-fix]
---


# The second agent that had no server

## User impact

None on screen. Four agents of PR #557 were refused a server for their own
checkout. Two started Vite by hand with no API, one read a static build with
the API stubbed, and one could not open its screens.

## Causal chain

- `scripts/dev-server.sh start borsouvertures --as fix-3` exited 1.
  - Why? Another checkout's server was running.
    - Why is that a refusal? Its API ports and its local database exist once.
      - Why refuse the site with them? The script starts `pnpm dev`, which is
        the site, the API and the database in one command. The agent needed the
        site only.
        - Why did that hold since PR #494? The sweeps of PRs #505 and #552 read
          the refusal as a rule working, and closed the row as a no-op.

## Root cause of occurrence

*Thought a second checkout needs a second whole app, actually it needs its own
site, and one API can answer both.*

## Detection failure causes

- **Sweeps:** the row was filed under a named wall, `one-dev-server-per-app`,
  and a wall with a name looked decided.

## Countermeasure

None before this one. Each agent worked around it.

## Eradication

**Type:** structural impossibility (level 1). The refusal is gone. When an API
already runs, `start` runs `pnpm dev:site` in the caller's checkout. Vite takes
the next free port and sends every `/api` call to the running API, so no page
splits its calls between two sessions, the trap of PR #494.

**Reference:** the commit adding this file.

```diff
-      echo "[dev-server] $APP already runs, and a second one would share …" >&2
-      exit 1
+      command="$SITE_ALONE"
```

**Proof it works:** two checkouts started side by side answered on 5173 and
5174, and the second one's process ran in its own worktree. On last-loop-lepin a
write from either site reaches validation, and one from port 9999 answers 403.
When the first server stops, the next `start` runs the whole app (measured).

**Limit:** the API runs the first checkout's code. The script prints it, and an
agent that changed the API still waits. last-loop-lepin accepts writes from
ports 5173 to 5175, so from three sites. A passkey works on the first site only. The wall leaves `working-conditions.md`.

**Similar instances:** `grep -n "exit 1" scripts/dev-server.sh` lists the
refusals left, and each is a server that did not start.
