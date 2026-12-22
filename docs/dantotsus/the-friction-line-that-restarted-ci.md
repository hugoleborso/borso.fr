---
date: 2026-12-21
introduced-at: conception
detected-at: local
severity: low
related-pr: '#544'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/gh-pr-create.core.ts]
time-to-detect: minutes
tags: [meta, kaizen, hooks, ci]
zone: scripts/hooks/checks/gh-pr-create.core.ts
recurs: none (PR #534's sweep, rows 31 and 32, saw the same sequence and called the commit the log's design)
---

# The friction line that restarted CI

## User impact

The operator waits on CI before he merges. On PR #544 the first CI run was
cancelled a minute after it started, and every job ran again for a commit that
changed one Markdown line.

| | Seen | Expected |
| --- | --- | --- |
| 00:27:11 | `open-pr` refused the body, 145 of 100 characters on a validation item, and the hook appended that refusal to the tracked friction log | the refusal logged |
| 00:27:19 | The pull request opened on `81a01c9f4` with the log line still uncommitted | the pull request opens on a clean branch |
| 00:27:42 | The Stop hook asked for a commit. `e7e078dd1` pushed the one line | no commit after the opening |
| CI | `ci` on `81a01c9f4` cancelled. `ci`, `preview`, `screenshots` and `architecture` ran again on `e7e078dd1` (measured, `actions/runs?branch=claude/mockup-gate-new-screens`) | one run per job |

## Causal chain

- The first CI run of PR #544 was cancelled and redone.
  - A commit was pushed eight minutes after the pull request opened.
    - The friction log held a line written after the last commit.
      - The hook that refused the first body appends the refusal to
        `docs/kaizen/<branch>.md`, a tracked file, at the moment it refuses.
        - Nothing between that refusal and the opening call looks at the
          working tree. The opening call is the last moment the session
          can still commit without restarting CI, and `gh-pr-create` checked
          only the body.

## Root cause of occurrence

*Thought a refusal of the opening call leaves the branch as it was, actually
the refusal itself writes to a tracked file, so every refused first attempt
dirties the branch it is about to open.* (Machine)

PR #534's sweep saw the same pair, a budget refusal then a Stop hook asking for
the log line (rows 31 and 32), and decided "no-op: committed, as the log's
design intends". The commit was right. The moment was wrong, and that sweep
did not ask what the late push cost.

## Detection failure causes

- **Hooks:** the Stop hook fires at the end of the turn, after the opening
  call, when a commit already means a second CI run.
- **CI:** cancelling the superseded run is its concurrency rule working, so
  nothing reports the waste.

## Countermeasure

`gh-pr-create` refuses to open a pull request over uncommitted changes, once
the body has passed. It prints `git status --porcelain`, so the session commits
the log line and pushes before the pull request exists.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this entry.

```ts
const budget = checkBudget(call.title, call.body.text);
if (budget.kind === 'refuse' || call.kind !== 'create') return budget;
const status = world.run('git', ['status', '--porcelain']);
if (status.stdout === '') return PASS;
```

An edit of an open pull request's body still passes, because its CI has
already started and the body costs no run.

**Proof it can fail:** fed a REST create through `scripts/hooks/hook.ts` in
this sweep's checkout, with six modified files, the hook exited 2 with
`[open-pr] A commit pushed after the pull request opens cancels its first CI
run and starts another.` and the six paths. Mutation score 100 % on
`gh-pr-create.core.ts`.

**Similar instances:** any write after the last commit, not only a friction
line. The same refusal covers them, since it reads the whole working tree.
