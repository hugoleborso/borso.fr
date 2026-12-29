---
date: 2026-12-24
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#576'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts, .claude/settings.json]
time-to-detect: 15 minutes
tags: [kaizen, self-improvement-loop, hooks, harness, process]
zone: scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts
recurs: [the-kaizen-that-waited-for-a-click]
---

# The kaizen question in the other box

## User impact

| | Seen | Expected |
| --- | --- | --- |
| After the merge of PR #576 | « Je lance le kaizen de la pull request 576 ici ? » with buttons | the sweep already running |
| The operator, 15 minutes later | « pourquoi tu demandes ? friction » | no message to write |

He had ordered on 2026-12-14 that a due sweep starts without his approval, and
had complained of the same wait two days earlier.

## Causal chain

- The sweep waited from 10:16 to 10:31 UTC for an answer nobody owed.
  - Why? The merge reply filled the end-of-turn box of the desktop app with the question.
    - Why there? The app's prompt asks for each follow-up as that box's question, with a button.
      - Why did the standing order lose? The merge hook said to "surface" the follow-ups, which reads as telling him about them.
    - Why did no hook object? The check of PR #546 read the two tools that start a session. A question starts none.

## Root cause of occurrence

*Thought the order was broken by a wrong call to start a session, actually it is
broken by any path that ends in his hands, and the box is the one the app
proposes first.*

## Detection failure causes

- **Hooks:** the check was written from the call that had failed, so it covered that tool.
- **The merge hook:** its reminder said "surface the three post-merge follow-ups".

## Countermeasure

The check reads the box, and refuses a question that names a kaizen. The merge
reminder now says to start a due kaizen without asking.

## Eradication

**Type:** DevX check (level 2). The box belongs to the app, so its question
cannot be removed from here.

**Reference:** the commit adding this file.

```diff
-  tools: /^(mcp__claude-code-remote__create_session|mcp__ccd_session__start_session)$/u,
+  tools: /^(mcp__claude-code-remote__create_session|mcp__ccd_session__start_session|mcp__ccd_turn__wrap_up)$/u,
```

**Proof it can fail:** the question of 10:16, fed to `scripts/hooks/hook.ts`,
exits 2 with `refused: the operator ordered on 2026-12-14 that a due sweep starts unasked`.

**Similar instances:** `grep -rn "claude-code-remote__" scripts/hooks .claude/settings.json`
found `no-relayed-merge-clearance`, blind to the desktop senders. It reads them
from this commit on.

The check now declares the action `end the turn`, and
`scripts/hooks/agent-actions.core.ts` holds its names.

| Way | Run | Result |
| --- | --- | --- |
| The box under the name the cloud gives it, `WrapUp`, in [Kaizen: 24 of December's 168 dantotsus remove what let the defect in, and 64 add a check, instead of the reverse](./the-case-stopped-showing-and-its-cause-stayed.md) | `node scripts/hooks/hook.ts`, with this entry's matcher on the transcript of 29 December | passes |
