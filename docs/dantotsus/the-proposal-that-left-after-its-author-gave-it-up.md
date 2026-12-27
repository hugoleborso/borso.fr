---
date: 2026-12-27
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#568'
fix-commits: [613c02cac]
eradication-level: 1
eradication-paths: [apps/mois-des-darons/site/src/lib/query-client.setup.ts, apps/mois-des-darons/site/src/lib/query-client.setup.test.ts]
time-to-detect: 3 days
tags: [mois-des-darons, offline, tanstack-query, mutations]
zone: apps/mois-des-darons/site/src/lib
recurs: none (the-change-that-left-the-screen-before-the-network-came-back loses a write, this one sends a write its author gave up)
---

# The proposal that left after its author gave it up

## User impact

A daron with no network pressed `Proposer quand même`, then `Ne pas proposer`. Seen by the visual validator of PR #606 on 2026-12-26, in a browser set offline.

| | Seen | Expected |
| --- | --- | --- |
| The send, offline | The button greyed, with no message for the 21 s it was watched | `Pas de réseau. Vérifie ta connexion et réessaie.` |
| Back online, after giving up | The task was proposed by itself | Nothing is sent |

The plain proposal form showed the same grey button. How many members met it in production is unknown.

## Causal chain

- The task appeared under `Au vote` after its author had given it up.
  - Why? The request left when the network came back.
    - Why? TanStack Query had paused the mutation instead of running it, and a closed sheet does not cancel it.
      - Why? The client named no network mode, and the default waits for a connection.

        ```ts
        mutations: { retry: 0 }, // ❌ offline, waits instead of failing
        ```

## Root cause of occurrence

*Thought `retry: 0` makes a write fail once and say so, network or not. Actually a write made offline does not run at all, so it cannot fail.*

The [network mode guide](https://tanstack.com/query/latest/docs/framework/react/guides/network-mode) says:

> In this mode, Queries and Mutations will not fire unless you have network connection. This is the default mode.

The [mutations guide](https://tanstack.com/query/latest/docs/framework/react/guides/mutations) adds:

> If mutations fail because the device is offline, they will be retried in the same order when the device reconnects.

## Detection failure causes

- **Typing and linter:** the option is optional, and its default is valid.
- **Local and CI:** the tests made `fetch` reject, which is a network that fails while the browser says it is online. None told the library it was offline.
- **Review:** three writes of the boards carried `networkMode: 'always'`, so the trap was known on those three lines and nothing said the other writes lacked it.

## Countermeasure

A write made offline fails at once, and its form shows the message it already had. Verified by the second visual run of PR #606, rows 04b and 05c, offline then online again.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** commit [`613c02cac`](https://github.com/hugoleborso/borso.fr/commit/613c02cacb8449e3d361268a51b677e661119b1c).

```diff
-    mutations: { retry: 0 },
+    mutations: { retry: 0, networkMode: 'always' },
```

The client holds the mode for every write of the app, so a new one cannot forget it. The three lines that repeated it are gone.

**Proof it can fail:** `query-client.setup.test.ts` runs a write with the library told it is offline. With the option removed, the write stays paused:

```
× fails a write at once while the phone is offline, and never sends it later
Error: Test timed out in 60000ms.
```

**Similar instances:** `grep -rn "new QueryClient(" apps/*/site/src` found six other applications on the default: Archipel, Banana Rush, Borsouvertures, Last Loop, Skull King and Talos. The operator chose that their actions fail at once too, and the pull request that adds this file does it. Setting the mode alone would have made some failures silent and two automatic writes of Banana Rush loop, so every write was read first, in `docs/features/meta/offline-writes-fail-at-once/spec/spec.md`. Pragma sets the mode already.
