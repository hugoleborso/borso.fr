---
date: 2026-12-22
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#546'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts, .claude/settings.json]
time-to-detect: 4 minutes
tags: [kaizen, self-improvement-loop, hooks, harness, process]
zone: scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts
recurs: [the-prompt-that-outranked-claude-md, a-sweep-handed-off-after-a-merge-no-hook-saw]
---

# The kaizen that waited for a click

## User impact

| | Seen | Expected |
| --- | --- | --- |
| After the merge of PR #546 | a card, "Kaizen de la PR 546", that starts nothing until clicked | the sweep already running |
| The operator | « Pourquoi tu me demandes ? » | no message to write |

He ordered on 2026-12-14 that a due sweep starts without his approval.

## Causal chain

- The sweep waited from 01:53:43 to 01:57:03 UTC, until he complained.
  - Why? The session called `start_session` with `initiation: own_initiative`, which draws a card.
    - Why that value? The app's prompt gives it to work "you propose yourself that the user has not told you to do".
      - Why did it read as that? The standing order is in the repository, and the app's prompt speaks of the latest message.
    - Why did no hook object? `kaizen-sweep-is-seeded` watched `mcp__claude-code-remote__create_session`, the hosted call alone.

## Root cause of occurrence

*Thought a sweep nobody typed for is the session's own idea, actually the
operator ordered every due sweep in advance, so it is work he asked for.*

The skill reads "it starts the sweep in a new session, in that reply, unasked".
The app's prompt reads "`user_asked` starts it now because the user told you
to". Both hold once the order counts as his.

## Detection failure causes

- **Hooks:** the check named one of the two tools that start a session. `a-sweep-handed-off-after-a-merge-no-hook-saw` was written from hosted sessions.
- **The session:** it knew the rule, and said so once he asked (01:57:15).

## Countermeasure

The check also reads `mcp__ccd_session__start_session`, and refuses a sweep
sent as `own_initiative`. Its message names the value to pass, and the way out
when the app refuses it on a turn an event began.

## Eradication

**Type:** DevX check (level 2). The call belongs to the app, so its card cannot
be removed from here.

**Reference:** the commit adding this file.

```diff
-  tools: /^mcp__claude-code-remote__create_session$/u,
+  tools: /^(mcp__claude-code-remote__create_session|mcp__ccd_session__start_session)$/u,
```

**Proof it can fail:** the call of 01:53:43, fed to `scripts/hooks/hook.ts`,
exits 2 with `refused: own_initiative waits for a click`. On the operator's Mac
it is off until [`the-worktree-that-ran-last-weeks-hooks`](./the-worktree-that-ran-last-weeks-hooks.md)
is settled.

**Similar instances:** `grep -rn "claude-code-remote__" scripts/hooks .claude/settings.json`
also finds `no-relayed-merge-clearance`, on `send_message`. The desktop app
sends with `SendMessage`, and no sighting shows a merge cleared through it.
