---
date: 2026-12-16
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#359'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/install-repo-deps.sh]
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
  - Prettier still ran, though the repository dropped it on 2026-10-27. The
    hosted image ships Prettier 3.8.1 at `/opt/node22/bin/prettier`, from
    `/opt/node-tools`, and `pnpm exec prettier` falls back to it (measured).
    The environment has no setup script, so the image alone put it there.
  - The refusal said « Format only the files you changed, with oxfmt », which
    told the session to keep formatting by hand.
- Thirty-one sweep inventories name the hook
  (`grep -l no-prettier docs/features/meta/lessons-from-pr-*/inventory.md`).
  The rows of PRs #478, #493 and #494-496 decide `no-op` because the hook held
  or worked. PR #501's row fixed how the refusal is logged, not the refusal.
  PR #505's sweep hit it and its inventory has no row for it.

## Root cause of occurrence

*Thought refusing Prettier taught the session to format with oxfmt, actually
the image keeps Prettier on the path, and the refusal cost the rest of the
command.* (Method) The repository guarded the call instead of removing the
binary the image provides. The operator asked why Prettier was still used,
which is the question this entry answers.

## Detection failure causes

- **Sweeps:** each sweep read the refusal as a guard working. `/after-task-kaizen`
  now says « the hook worked » is never a no-op, but the earlier rows predate
  that line.

## Countermeasure

None needed beyond the eradication. No file was formatted by Prettier.

## Eradication

**Type:** structural impossibility (level 1). In a hosted session,
`scripts/install-repo-deps.sh` links `~/.local/bin/prettier` to the
repository's oxfmt. That folder comes before `/opt/node22/bin` on the path,
so every `prettier` call runs oxfmt, which takes the same `--write` and
`--check`. No Prettier runs, so nothing is refused, and the `no-prettier`
hook is deleted with its test. A local session is left alone, because the
link would shadow the operator's own Prettier on his Mac.

**Reference:** this entry's commit, in the kaizen pull request of PR #507.

**Proof it can fail:** with the link, `pnpm exec prettier --check` on a
misformatted file printed oxfmt's « Format issues found » and exited 1, and
`--write` rewrote `const  a=1` to `const a = 1;` (run 2026-12-16 in this
sweep). Before it, `pnpm exec prettier --version` printed Prettier's `3.8.1`.

**Similar instances:** `ls /opt/node22/bin /opt/node24/bin` lists the other
global tools the image ships. ESLint also competes, with oxlint. No friction
line since 2026-11-01 runs it (measured, `grep -i "exec eslint\|npx eslint"`
on the logs), so it gets no link.
