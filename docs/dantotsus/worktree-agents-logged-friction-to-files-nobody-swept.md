---
date: 2026-12-15
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#493'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/kaizen.sh, scripts/kaizen.test.ts]
time-to-detect: weeks
tags: [kaizen, agents, harness, self-improvement-loop, meta]
zone: scripts/kaizen.sh
weak-point: gate-measures-nothing
recurs: [the-sweep-handed-a-log-it-had-already-read]
---

# Worktree agents logged friction to files nobody swept

## User impact

The user is the sweep, and through it the operator. PR #493's log, read by
this sweep, held five lines from other branches: three dated 2026-12-09 from
`lint-rule-fixer` and two dated 2026-11-27 from `impl-kaizen-log` (friction
log L133 to L137). Their source files sat on `main` since PR #430 and a
2026-12-09 commit, unread.

| | Seen | Expected |
| --- | --- | --- |
| A worktree agent's `scripts/kaizen.sh log` | a line in `docs/kaizen/worktree-agent-<id>.md` inside its worktree | a line in the branch log the pull request ships |
| `main` | `docs/kaizen/worktree-agent-a530b0f074764f5aa.md` and `-a54f36b1bc20402d8.md` | no log named after a throwaway branch |

## Causal chain

- PR #493's log carried lines of two older branches.
  - The shipping session folded its agents' `worktree-agent-*.md` files into
    its own log. A worktree starts from `main`, so the two orphans on `main`
    were among them.
    - The orphans reached `main` when earlier sessions brought a worktree's
      changes back whole, log file included.
      - `scripts/kaizen.sh` `log_owner` kept the log in the current checkout
        whenever it sat on a branch. A Claude Code agent worktree sits on
        `worktree-agent-<id>`, so each agent wrote a file named after a branch
        that never ships. (Method)
        - The script's header chose this on purpose: "an agent in its own
          worktree ... writes its own file, so the main session merging that
          worktree adds a file and never meets a conflict". It assumed agent
          branches merge. They are copied, then thrown away.

## Root cause of occurrence

*Thought an agent's worktree branch is merged like a feature branch, so a log
named after it travels with it. Actually the main session copies files out of
it, and the branch name is a throwaway, so the log either goes nowhere or
lands on `main` under a name no sweep reads.* (Method)

## Detection failure causes

- **The sweep's instruction** told each sweep to also read
  `.claude/worktrees/*/docs/kaizen/*.md`, which works around the files rather
  than removing them, and reads nothing once the container is gone.
- **No gate** looks for a `docs/kaizen/worktree-agent-*.md` on `main`.
- **Rare until PR #493:** few agents ran in worktrees before that PR made it
  mandatory, so the files were few.

## Countermeasure

The two orphan files are deleted. The skill no longer asks the sweep to read
worktree logs.

## Eradication

**Type:** DevX check (level 2).

**Reference:** `scripts/kaizen.sh` `log_owner` sends a branchless checkout and
a `worktree-agent-*` branch alike to the first worktree of
`git worktree list --porcelain`, the main checkout. `scripts/kaizen.test.ts`
holds the case. The text `worktree-agent-starts-on-branch` adds to briefs now
says lines go to the branch log in the main checkout.

**Proof it can fail:** before the change, this sweep's `transcript` agent
logged two lines and they landed in
`.claude/worktrees/agent-ad8c451050e28170d/docs/kaizen/worktree-agent-ad8c451050e28170d.md`
(measured). After it, the `impl-meta` agent's line from its worktree landed at
the end of `docs/kaizen/claude/lessons-from-pr-493.md` in the main checkout,
and no `worktree-agent-*.md` was created (measured).

**Similar instances:** `ls docs/kaizen | grep worktree-agent` lists any orphan
left on a branch.
