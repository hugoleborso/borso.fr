---
date: 2026-12-20
introduced-at: conception
detected-at: local
severity: low
related-pr: '#493'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/agent-runs-in-worktree.core.ts]
time-to-detect: days
tags: [hooks, agents, harness, kaizen, self-improvement-loop]
zone: scripts/hooks/checks/agent-runs-in-worktree.core.ts
recurs: none (the PR #532 and PR #534 sweeps saw it and wrote no-ops)
---

# A read-only brief the worktree guard sent to main

## User impact

Three sweeps in a row lost a call to the same refusal. The sweeps of PR #532 (row 53), PR #534 (row 36) and PR #535 each sent a transcript reader as `general-purpose` with no `isolation`, and `agent-runs-in-worktree` refused it (measured, the three friction logs). Each sweep resent it as `Explore`. The operator saw nothing directly. Each refusal cost one call and a rewritten brief, and the two earlier sweeps closed it as a no-op.

## Causal chain

- A sweep's transcript reader was refused.
  - Why? It was sent as `general-purpose` without `isolation`.
    - Why? The sweep omitted `subagent_type`, and the harness default is `general-purpose`. The knowledge entry every sweep reads said "Delegate it to one subagent" and named no type.
  - Why did the refusal not stop the next sweep? Its one remedy was the wrong one for a reader:

```ts
'... Add `isolation: "worktree"`, or `"remote"` for a remote agent.',
```

    - A reader that follows it starts on `main` and reads `main`, the trap PR #518's sweep row 17 measured. The sweeps knew better and switched to `Explore`, so each wrote "the hook named the fix" as a no-op.

## Root cause of occurrence

Thought: an Agent call without isolation is a writing agent that forgot its worktree. Actually: the most common call without isolation on a sweep is a reader with no type, and the default type is the writing one. The hook's own read-only set (`READ_ONLY_AGENTS`, added after PR #518) shows the two cases exist, and its refusal named only one.

## Detection failure causes

- The hook did detect it, every time. Its message pointed a reader at the worktree that starts on `main`.
- The sweeps closed it as a no-op because the session got through another way, which `/after-task-kaizen` names as never a no-op. No check reads a decision column.

## Countermeasure

The knowledge entry now says "one `Explore` subagent". Verified by reading the trigger text the PR #535 sweep's hook printed.

## Eradication

The refusal names both remedies. A reader goes as `subagent_type: "Explore"` without isolation, because a worktree starts on main. A writer adds `isolation: "worktree"`.

```diff
-  'Add `isolation: "worktree"`, or `"remote"` for a remote agent.'
+  'Add `isolation: "worktree"`, or `"remote"` for a remote agent. An agent that only reads goes as `subagent_type: "Explore"` without isolation, because a worktree starts on main.'
```

Level 2. The hook cannot tell a reader from a writer by its prompt, so it cannot pick the type itself. Making `Explore` the default type is a harness setting outside this repository. The test pins the new line, and `pnpm exec vitest run scripts/hooks/checks/agent-runs-in-worktree.core.test.ts` passes 12 of 12. Similar instances: `grep -rh "agent-runs-in-worktree" docs/features/meta/*/inventory.md` finds the three rows.

| Way | Run | Result |
| --- | --- | --- |
| An isolated agent that can write, still opened on `main`, in [the entry on `worktree.baseRef`](./the-isolated-agent-read-main-instead-of-its-session-branch.md) | an `Agent` call with `isolation: "worktree"`, replayed on Claude Code 2.1.358 | passes |
