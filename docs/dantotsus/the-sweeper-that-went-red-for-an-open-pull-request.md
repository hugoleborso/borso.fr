---
date: 2026-12-22
introduced-at: conception
detected-at: ci
severity: low
related-pr: 'none (the branch order predates the pull request)'
fix-commits: [self]
eradication-level: 1
eradication-paths: [.github/workflows/cleanup-orphans.yml]
time-to-detect: hours
tags: [ci, github-actions, previews]
zone: .github/workflows/cleanup-orphans.yml
recurs: none (the earlier entries are about sweeps that could not run or hid a failure)
---


# The sweeper that went red for an open pull request

## User impact

The merge of PR #557 left a red `cleanup-orphans` run
([log](https://github.com/hugoleborso/borso.fr/actions/runs/51196668780)). It
would have been red at every merge and every night while PR #556 stays open.

## Causal chain

- The run failed on `archipel-pr-556`.
  - Why? `archipel` is not a folder of `apps/` on this checkout.
    - Why is that normal? PR #556 is open and adds that app.
      - Why did it fail all the same? The script judged the app's name before it
        read the pull request's state.

## Root cause of occurrence

*Thought every previewed app is in the checkout, actually an open pull request
previews an app nobody else has yet.*

## Detection failure causes

- **Earlier runs:** no app had been added since a run met an open one (inferred).

## Countermeasure

The same change.

## Eradication

**Type:** structural impossibility (level 1). The name is read only in the
branch that destroys, so an open pull request cannot reach it. A closed one with
an unknown app still fails loud.

**Reference:** the commit adding this file.

**Proof it can fail:** not run, because the workflow destroys stacks. `actionlint`
passes, and the move is read in the diff.

**Similar instances:** `grep -rn "all_apps" .github/workflows` finds this one only.
