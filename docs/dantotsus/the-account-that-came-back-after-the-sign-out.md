---
date: 2026-12-23
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#556'
fix-commits: [self]
eradication-level: 4
eradication-paths: [apps/archipel/site/src/lib/account/account.queries.ts, apps/archipel/site/src/components/organisms/account/AccountScreen.test.tsx]
time-to-detect: 2 days
tags: [react, tanstack-query, archipel, last-loop-lepin, auth]
zone: apps/archipel/site/src/lib/account/account.queries.ts
recurs: [the-poll-that-undid-the-tap-a-second-later]
---

# The account that came back after the sign-out

## User impact

A player opens the account screen and signs out before the read of their
account has answered. The late answer puts their profile back on the screen,
though the session is over. The review of PR #562 found it in Last Loop Lépin,
in the branch's own fix. Archipel, in production, did the same.

| | Seen | Expected |
| --- | --- | --- |
| Archipel, sign-out with a read in flight | The profile and its sign-out button again (measured in a test) | The sign-in form |

## Causal chain

- The profile came back.
  - The answer of `GET /api/me` was written over the signed-out account.
    - `useWritePlayer` wrote the cache with `setQueryData` and left the read running.

## Root cause of occurrence

*Thought `setQueryData` settles what the screen shows, actually a read already
in flight writes after it.*

[TanStack's guide on optimistic updates](https://tanstack.com/query/latest/docs/framework/react/guides/optimistic-updates)
says it above its `cancelQueries` call: "Cancel any outgoing refetches (so they
don't overwrite our optimistic update)". A write that waits for the server's
answer has the same race.

## Detection failure causes

- **Tests:** the account screen's test server answers at once, so no read was ever in flight at the tap.
- **Review:** a validator found it only by holding an answer back on purpose, which the review of PR #562 did for Last Loop Lépin.

## Countermeasure

`useWritePlayer`, the one function every sign-in and sign-out of Archipel goes
through, cancels the read first.

## Eradication

**Type:** detection (level 4)

**Reference:** the commit adding this file.

```diff
-  return (player: PlayerView | null) => {
+  return async (player: PlayerView | null) => {
+    await queryClient.cancelQueries({ queryKey: accountKeys.me() });
```

**Proof it can fail:** without that line, `stays signed out when an account read
begun before the sign-out answers after it` fails, because the sign-out button
is back.

**Similar instances:** `grep -rlE "useSignOut" apps/*/site/src/lib` finds five
applications. Last Loop Lépin was fixed by PR #562. Borsouvertures, Skull King
and Talos read the session once and never again
(`staleTime: Number.POSITIVE_INFINITY`), so no read is in flight once a
sign-out button shows.
