---
date: 2026-12-24
introduced-at: conception
detected-at: local
severity: low
related-pr: '#478'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts]
time-to-detect: weeks
tags: [hooks, validators, worktrees, agents, meta]
zone: scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts
recurs: [the-template-our-own-hook-refused]
---

# The brief that named two branches

## User impact

| Four validator briefs of PR #574, 2026-12-24 | Seen | Expected |
| --- | --- | --- |
| The reset the agent must run | Two `git reset --hard`, onto two branches, then a sentence saying which one to review | One |

Each of the four agents logged it (06:31, 06:59, 07:14 and 07:28). All four chose the right branch, whose name the brief repeated. The spec path existed on both, so a wrong choice would have reviewed old code without an error.

## Causal chain

- The agent read two resets.
  - The session wrote the one it needed, onto `claude/mois-des-darons-screens-fit`, and added the one the hook asked for.
    - The hook refused the brief without a reset onto the branch of the main checkout.

      ```ts
      ...(isOnBranch && !prompt.includes(`\`${composeReset(branch)}\``) // ❌ one branch only
      ```

      - The main checkout was on another branch. PR #574 was built in a worktree beside it.

## Root cause of occurrence

*Thought a session works on the branch its main checkout is on, actually one session can hold several branches, each in a worktree.* (Method)

`git worktree list` is what CLAUDE.md's *Parallel agents* sends every writing agent to, and the shipping session ran its merge check from `.claude/worktrees/mois-pr` (transcript, 08:56).

## Detection failure causes

- **Tests:** one test asserted the misconception. It refused a reset onto `claude/feature-2` from `claude/feature`.
- **Review:** the refusal prints lines to add, and a brief that obeys it passes.

## Countermeasure

The hook takes the branch from the brief. Both templates say « the branch under review » and no longer « this session's branch ».

## Eradication

**Type:** structural impossibility (level 1), by removal. The hook no longer has a branch of its own to compare with, so it cannot ask for a second reset.

**Reference:** the commit adding this file.

```diff
-      ...(isOnBranch && !prompt.includes(`\`${composeReset(branch)}\``)
-        ? [describeBase(branch)]
-        : []),
+      ...(isOnBranch && base === null ? [describeBase(branch)] : []),
```

A brief that names no reset is still refused. The check on uncommitted files applies only when the brief names the checkout's own branch.

**Proof it can fail:** `passes a brief that resets onto another branch, whatever this checkout holds` is red on the previous hook, which answers `refuse`.

**Similar instances:** `grep -rn "symbolic-ref" scripts/hooks` lists the checks that read the checkout's branch.
