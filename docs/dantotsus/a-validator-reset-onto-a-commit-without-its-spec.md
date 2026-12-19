---
date: 2026-12-16
introduced-at: self-validation
detected-at: local
severity: low
related-pr: '#511'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts, scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts]
time-to-detect: minutes
tags: [agents, validation, git, hooks]
zone: scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts
recurs: [the-validator-opened-a-checkout-holding-only-the-plan]
---

# A validator reset onto a commit without its spec

## User impact

On PR #511 the first visual validator logged at 01:43: "spec.md absent from the worktree after git reset --hard f73a62161; present only in the main checkout". It read the spec from the main checkout instead, while its own worktree served code from the commit (friction log of `claude/last-loop-lepin-elevation-grid-1797384134`, measured). No wrong verdict came of it. The run cost the operator nothing he saw, and it could have graded a spec the code under test never met.

## Causal chain

- The validator's worktree held no spec.
  - The worktree was reset onto `f73a62161`, the branch's last commit.
    - The session had written the spec and dispatched the validator before committing it.
      - `/visual-validation` step 0 says to push first, and nothing held it.
        - `worktree-agent-starts-on-branch` checked the brief's text, never the checkout's state.

## Root cause of occurrence

*Thought a worktree agent sees the session's checkout. Actually it sees one commit, and every uncommitted file of the session is absent from it.* (Method)

The same gap let a validator open a checkout holding only the plan on PR #193 ([`the-validator-opened-a-checkout-holding-only-the-plan`](the-validator-opened-a-checkout-holding-only-the-plan.md)). That entry's hook checks which agent runs a validation, not what it will find.

## Detection failure causes

- **The hook:** it refused a brief without the reset line, and passed one whose commit lacked the files under test.
- **The skill:** step 0 is an instruction, and the session read it after the dispatch.

## Countermeasure

The session committed the spec, and the next run (0147) read it from its own worktree.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file.

`worktree-agent-starts-on-branch` now refuses a worktree dispatch of an agent whose type ends in `-validator` while `git status --porcelain` lists any change outside `docs/kaizen/`. Its message names the commit and lists the uncommitted paths. The friction log stays out of it, because agents append to it from their worktrees during every run.

**Proof it can fail:** `worktree-agent-starts-on-branch.core.test.ts` holds a refusal over an uncommitted spec, a pass over the friction log alone, and a pass for an agent that is not a validator.

**Rejected:** refusing every worktree agent. An implementation agent is dispatched while earlier agents' work waits to be brought back, so it would block the flow CLAUDE.md's *Parallel agents* describes.
