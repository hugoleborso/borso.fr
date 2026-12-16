---
date: 2026-12-16
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#359'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/no-prettier.core.ts, scripts/hooks/shell-command.core.ts]
time-to-detect: weeks
tags: [harness, hooks, agents]
zone: scripts/hooks/checks
recurs: none (the first entry on no-prettier)
---

# The hook that sent agents back to format by hand

## User impact

`no-prettier` refused a whole Bash call 19 times between 2026-11-29 and
2026-12-15, across main sessions and worktree agents (measured,
`git log --since=2026-11-15 -p -- docs/kaizen | grep -c hook:no-prettier`).
Each refusal dropped every step of the call, the edit and the test run
included, so the session reran them. On PR #505's sweep the lost call held a
Python edit and a mutation run.

## Causal chain

- A Bash call was refused whole.
  - Most of the 19 calls edit files with `python3`, `sed` or a heredoc, then
    format with Prettier (read from the lines' `where`).
    - A shell edit skips the `format-write` hook, which formats only `Edit`
      and `Write`, so the session formats by hand and reaches for Prettier.
  - Since PR #359 (2026-11-15) the commit formats what it stages
    (`.husky/pre-commit`), so formatting by hand was never needed.
  - The guard still matters. The session image ships Prettier 3.8.1 at
    `/opt/node22/bin/prettier`, so `pnpm exec prettier` runs it though no
    package installs it (measured, with the hook off). Deleting the hook was
    tried in this sweep and reverted for that reason.
  - The refusal said « Format only the files you changed, with oxfmt », which
    told the session to keep formatting by hand.
- Thirty-one sweep inventories name the hook
  (`grep -l no-prettier docs/features/meta/lessons-from-pr-*/inventory.md`).
  The rows of PRs #478, #493 and #494-496 decide `no-op` because the hook held
  or worked. PR #501's row fixed how the refusal is logged, not the refusal.
  PR #505's sweep hit it and its inventory has no row for it.

## Root cause of occurrence

*Thought refusing Prettier taught the session to format with oxfmt, actually
the session needed no formatter at all, and the refusal cost the rest of its
command.* (Method)

## Detection failure causes

- **Sweeps:** each sweep read the refusal as a guard working. `/after-task-kaizen`
  now says « the hook worked » is never a no-op, but the earlier rows predate
  that line.

## Countermeasure

None needed beyond the eradication. No file was formatted by Prettier.

## Eradication

**Type:** structural impossibility (level 1). `no-prettier` no longer refuses.
It rewrites the call, putting `true` in place of each Prettier command, and
lets the rest run. Its context says the commit formats what it stages. Every
`ShellCall` now carries its source span, so the hook replaces exactly the
Prettier command, with its redirections, inside a chain, a pipeline or a
substitution. A call can no longer be lost to a formatter step.

**Reference:** this entry's commit, in the kaizen pull request of PR #507.

**Proof it can fail:** fed `ls >/dev/null; pnpm exec prettier --check <file>; echo done`,
`scripts/hooks/hook.ts` answered `updatedInput` `ls >/dev/null; true; echo done`
(run 2026-12-16 in this sweep). The hook's tests reach a mutation score of
100.

**Similar instances:** `grep -rn "kind: 'refuse'\|refuse(" scripts/hooks/checks/*.core.ts`
lists the other refusing hooks. A refusal whose fix is mechanical, like this
one, can rewrite instead, as `no-swallowed-push` already does for pipefail.
