---
date: 2026-12-19
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#526'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/kaizen.sh]
time-to-detect: months
tags: [kaizen]
zone: scripts/kaizen.sh
recurs: none (the first entry on the balance's input)
---

# The balance a worktree agent could not read

## User impact

A worktree agent told not to commit ran `scripts/kaizen.sh balance` on its
own changes and read `added 0, removed 0`. It could not tell whether its code
earned its place until the main session committed it. 24 inventories mention
an empty or uncommitted balance (`grep -il "balance.*0\|0/0\|uncommitted"`
over the inventories, this session).

## Causal chain

- The `gate-from-git` agent of PR #526 read `added 0, removed 0`.
  - `balance` diffed `origin/main...HEAD`, committed history only.
    ← `scripts/kaizen.sh`, the `numstat` line before this commit
    - CLAUDE.md says subagents never commit, so an agent's work is always
      uncommitted and often untracked.

## Root cause of occurrence

*Thought the balance runs after the last commit, actually agents need it
while they write, and they never commit.* The gate was written for the
pre-push and CI moments only.

## Detection failure causes

- **Kaizen:** the PR #525 sweep decided "no-op: the sweep runs it after the
  last commit, as the skill says" (row 15). "A rule allows it" is a no-op
  reason the skill forbids.
- **Tests:** `scripts/kaizen.test.ts` built every case from commits.

## Countermeasure

`balance` compares the merge base with the working tree and adds untracked
files, so it counts what an agent wrote whether or not it is committed.

## Eradication

**Type:** structural impossibility (level 1). No input exists that the
balance cannot see. On a clean checkout, as in CI and pre-push, the count is
the same as before.

**Proof it can fail:** with an untracked `scripts/zz-probe.ts` of one line,
the balance went from `added 20` to `added 21` (this session). The test
"counts what an agent wrote and never committed, untracked files included"
writes a modified, a new and a new test file without committing and expects
`added 2, removed 3`.

**Library:** none. `git diff` and `git ls-files` are the role.
