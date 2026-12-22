---
date: 2026-12-22
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#512'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/no-discarding-reset.core.ts]
time-to-detect: 6 days
tags: [hooks, validators, worktrees, agents, meta]
zone: scripts/hooks/checks/no-discarding-reset.core.ts
recurs: [the-guard-that-refused-every-discard-it-saw]
---

# The brief our own hook refused

## User impact

| | Seen | Expected |
| --- | --- | --- |
| A validator's first command, `git reset --hard <branch>` | refused, with a longer command to send instead | it runs |
| The friction log | a line saying uncommitted work was discarded, in a worktree that held none | no line |

## Causal chain

- The validator followed its brief to the letter and was refused.
  - Why? `no-discarding-reset` refuses every hard reset that does not first save a patch.
    - Why in a fresh worktree, where the patch is empty? The hook reads the words of the command and never the state of the checkout.
      - Why does the brief ask for it? An agent's worktree starts on main, and `worktree-agent-starts-on-branch` requires that very sentence in every brief.

## Root cause of occurrence

*Thought a hard reset always drops work, actually it drops only tracked changes,
and a new worktree has none.*

One hook required the command, and another refused it.

## Detection failure causes

- **Unit tests:** the hook's stub world answered every git call the same, so no case described a clean checkout.
- **The earlier sweeps** filed its refusals as « the hook did its job », which was true of the dirty trees they came from.

## Countermeasure

None was needed, because the command the hook printed ran.

## Eradication

**Type:** structural impossibility (level 1). When the reset is the whole
command, the hook asks git for tracked changes and passes when there are none.
A command that names another checkout or does something first is still refused,
because the hook has not read the tree it will meet.

**Reference:** the commit adding this file.

```diff
-    if (saved === command) return PASS;
+    if (saved === command || hasNothingToDiscard(spans, world)) return PASS;
```

**Proof it can fail:** the test runs one reset against a clean checkout, which
passes, and against a dirty one, an unreadable one and another folder's, which
are refused.

**Similar instances:** `grep -ln "tools: /^Bash" scripts/hooks/checks/*.core.ts`
lists the checks that read a command. `merge-strands-no-work` is the other one
that turns on uncommitted changes, and it already asks git.
