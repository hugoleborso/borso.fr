---
date: 2026-12-24
introduced-at: conception
detected-at: local
severity: low
related-pr: '#557'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/dev-server.sh, packages/shared/build/local-api-proxy.config.ts]
time-to-detect: days
tags: [meta, agents, dev-server, self-improvement-loop]
zone: scripts/dev-server.sh
recurs: [the-second-agent-that-had-no-server]
---

# The second worktree that ran the first one's API

## User impact

The operator saw nothing. On PR #558, seven friction lines report a worktree that could not run its own API.

| | Seen | Expected |
| --- | --- | --- |
| `scripts/dev-server.sh start pragma` in a second worktree | the site alone, on an API running the other checkout's code, so a new route answered 404 | the whole application of that worktree |
| The same without `--as` | "pragma (main) already runs", with the other checkout's address | the same |
| A write from the site on the next free port | refused, until an agent wrote a forwarder that changes `Origin` | accepted |

Agents started the API and Vite by hand on ports of their own, or mocked every `/api` answer.

## Causal chain

- The second worktree got the first one's API.
  - Why? The script started `pnpm dev:site` when any checkout already ran the application.
    - Why? Its API port is a constant in `main.dev.ts` and in `vite.config.ts`, so two of them collide.
      - Why did that stand? The entry of 2026-12-22 on this script wrote "its API ports and its local database exist once" and built on it. PR #563's sweep closed the same friction as a no-op on that sentence.

## Root cause of occurrence

*Thought the API port and the database of an application exist once per machine, actually the database is already one per checkout and the port already reads the environment.*

`scripts/local-postgres.sh` says "One database per checkout, not per app", and each `main.dev.ts` reads `process.env.PORT ?? DEFAULT_API_PORT`. Only the proxy of Vite ignored the variable.

## Detection failure causes

- **Sweeps:** the limit was written down in an entry, and a written limit reads as a decision. Neither sweep opened `scripts/local-postgres.sh`.

## Countermeasure

None apart from the eradication.

## Eradication

**Type:** structural impossibility (level 1). A git worktree derives its API and socket ports from its path, as its database name already is, so two checkouts share nothing. The proxy follows `PORT` and gives each request the `Origin` of the site's usual port. The label defaults to the checkout's folder name, so two checkouts never read each other's state.

**Reference:** the commit adding this file.

```diff
-      '/api': `http://localhost:${LOCAL_API_PORT}`,
+      '/api': proxyToLocalApi(LOCAL_API_PORT, LOCAL_SITE_PORT),
```

**Proof it works:** Archipel ran from this checkout on 5181 and from a worktree on 5182, whose API listened on 24692 with a database of its own. A write to Last Loop Lépin sent with a foreign `Origin` reached validation through the worktree's site (measured).

**Limit:** a passkey still works only on the site's usual port, because the browser signs the address it is on. Two port pairs collide once in about 5,000 pairs of checkouts (computed from the range).

**Similar instances:** `grep -n "proxyToLocalApi(" apps/*/vite.config.ts` lists the eight applications with an API, and all of them follow.
