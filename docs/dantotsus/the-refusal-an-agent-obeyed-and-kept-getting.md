---
date: 2026-12-27
introduced-at: conception
detected-at: local
severity: low
related-pr: '#420'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/agent-after-route.core.ts]
time-to-detect: days
tags: [hooks, harness, agents, process, meta]
zone: scripts/hooks/checks/agent-after-route.core.ts
recurs: [the-refusal-a-validator-could-not-answer, the-hook-that-watched-only-the-agents]
---

# Route hook: 29 refusals after a subagent ran `/route` instead of none

## User impact

The operator saw nothing. The agent that wrote the browser test of PR #623 was told at each command to do something it had done.

| Moment | Seen | Expected |
| --- | --- | --- |
| PR #623, 27 December, 17:35 to 18:15 | 29 refusals after the agent ran `/route`, on reads too (friction log) | none |
| `great-faraday-xr6eht`, 26 December, from 20:02 | 296 refusal lines in one friction log, and the same remark from the agent at 20:07 (counted with `grep -c`) | none |

## Causal chain

- The agent ran `/route`, and the next command was refused again.
  - The hook looks for the skill call in the file `transcript_path` names, and finds none.
    - That file is the session's. The agent's calls are written to another one, `<session>/subagents/agent-<id>.jsonl`.
      - Replayed in this sweep: an agent called `/route`, then searched every transcript for the call. Its own file held it, the session's did not.
  - The agent was asked at all, because the hook runs on every caller but the two validators.

    ```ts
    if (appFile === null || VALIDATORS.has(String(input.agent_type))) return PASS; // ❌ every other agent is asked
    ```

## Root cause of occurrence

*Thought a subagent that is refused reads the session's transcript, so it can answer like the session, actually it reads that file and writes in another, so nothing it does changes the answer.*

[the-hook-that-watched-only-the-agents](./the-hook-that-watched-only-the-agents.md) measured the first half on 27 November: « A subagent's hook input carries the main session's `transcript_path` », and concluded that « a build agent's first app edit meets the same refusal as the session's own ». Nobody measured what happens after the refusal.

## Detection failure causes

- **Unit tests:** one test held the belief as its title, « refuses a subagent too, since it reads the same session transcript ». Its fake transcript was the only one.
- **Sweep of PR #596:** it met the same refusal on a validator and explained it by the missing Skill tool. It added the validators to a list, and the agents that do have the tool stayed.
- **The friction logs:** the agent of 26 December wrote the exact symptom, and no sweep of that branch opened a row for it.

## Countermeasure

The hook no longer speaks to a subagent. Sizing the work is the session's act, since it writes the brief. The session is refused as soon as an agent's change reaches its own checkout.

The property dropped: code an agent writes in its worktree before the session ran `/route` is refused when it arrives, and no longer while it is written. That earlier refusal never reached the session.

## Eradication

**Type:** structural impossibility (level 1). The question is no longer put to a caller that cannot answer it, and the list of exceptions is gone.

**Reference:** the commit adding this file.

```diff
-    if (appFile === null || VALIDATORS.has(String(input.agent_type))) return PASS;
+    if (input.agent_id || appFile === null) return PASS;
```

**Proof it can fail:** the test `passes a subagent, whose own skill calls the session transcript never shows` is red on the previous code.

**Similar instances:** `grep -ln transcript_path scripts/hooks/checks/*.core.ts` finds one other check, `screens-shown`, which runs on `Stop`, an event of the session alone.
