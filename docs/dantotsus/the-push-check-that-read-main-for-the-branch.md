---
date: 2026-12-10
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#487'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/screens-shown.core.ts, scripts/hooks/checks/screens-shown.core.test.ts]
time-to-detect: weeks
tags: [hooks, git, harness, visual-validation]
zone: scripts/hooks/checks
recurs: none (no other hook reads @{upstream}, by grep)
---

# The push check that read main for the branch

## User impact

The Stop hook `screens-shown` refused a turn of the shipping session as "pushed a change to a screen" when the push carried one line of `docs/kaizen/`. The session spent a turn proving the push touched no screen.

| | Seen | Expected |
| --- | --- | --- |
| push of `70310606`, whose diff from `25eb9b69` is one docs file | `[screens-shown] This turn pushed a change to a screen and posted no new screenshot.` at 17:15:04 | the turn ends |

## Causal chain

1. After PR #480 merged, the session restarted its branch from `origin/main`. `git checkout -B <branch> origin/main` sets the new branch's upstream to `origin/main`, and `git config branch.claude/relaxed-archimedes-x3169b.merge` read `refs/heads/main` (measured).
2. Later pushes named the branch explicitly, so they never reset that upstream.
3. `hasPushedAScreenUnshown` read `git reflog -n 2 @{upstream}`, the last two moves of `origin/main`. Those were merges of other pull requests that changed `apps/*/site/src/`.
4. The check diffed them and refused the turn.

## Root cause of occurrence

**Method.** The check took `@{upstream}` for "where this branch was pushed". That holds for a branch created by `git push -u`, not for one restarted from a remote ref, which this repository's own rule asks for after a merge (CLAUDE.md, *Git Operations*). `@{push}` would not help either: with `push.default=simple` and an upstream named differently, git answers `cannot resolve 'simple' push to a single destination` (measured).

## Detection failure causes

- Every test faked the reflog's answer and never named the ref it was asked for, so the question was never checked.
- The friction line of 17:15 recorded the refusal. Only this sweep went back to the place and read the branch's upstream.

## Countermeasure

None during the session. It logged the refusal and ended the turn.

## Eradication

**Type:** DevX check (level 2). The check now reads the current branch with `git symbolic-ref --quiet --short HEAD` and the reflog of `refs/remotes/origin/<branch>`, which only a push to that branch moves. A detached head lets the turn end. A test asserts the ref the check asks for.

**Proof it can fail:** the new test *reads the pushed branch, never the upstream a restart from main left set* expects `refs/remotes/origin/claude/x` as the reflog argument. The old code asks for `@{upstream}` and fails it.

**Rejected, structural (level 1):** making every restart set its upstream to its own name. The restart is a git command an agent types, and no hook can hold every form of it.
