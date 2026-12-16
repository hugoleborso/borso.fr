---
date: 2026-12-16
introduced-at: implementation
detected-at: review
severity: low
related-pr: '#508'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/no-discarding-reset.core.ts, scripts/hooks/shell-command.core.ts]
time-to-detect: months
tags: [harness, hooks, git, agents]
zone: scripts/hooks/checks/no-discarding-reset.core.ts
recurs: [the-reset-guard-read-the-wrong-checkout, a-warning-that-had-to-become-a-gate]
---

# The guard that refused every discard it saw

## User impact

On PR #508 the session tried a dedupe of two touch scripts, measured that it
added 84 lines for 72 removed, and ran `git checkout -- scripts/browser/` to
drop it. `no-discarding-reset` refused, so the session spent a turn on
`git stash` instead (measured, its transcript at 01:46 UTC). The stash then sat
in a container that a merge hook reads for stranded work.

That turn is not rare. Nineteen sweep inventories, from PR #151 to PR #435,
have a row for this hook (measured,
`grep -l no-discarding-reset docs/features/meta/lessons-from-pr-*/inventory.md`).
The friction logs since 2026-11-29 hold seven more refusals (measured,
`git log -p -- docs/kaizen | grep -c hook:no-discarding-reset`). Agents also
went around it with `git show HEAD:path > path`, which the hook could not see.

## Causal chain

- The session asked git to discard changes, and the hook refused.
  - The hook refused whenever the discard would drop tracked changes
    (`git diff --quiet` exits 1).
    - A discard that drops nothing does nothing. So every `checkout --`,
      `restore` or `reset --hard` that had an effect was refused.
  - The hook cannot tell a probe the session wants gone from work it wants to
    keep. Both are uncommitted changes in the same tree.
  - A second branch refused any discard whose checkout went through a
    variable or a `cd` the hook could not follow. Rows of PRs #216, #334 and
    #422 record it.
- The sweeps decided `no-op` each time, with « the hook did its job » or « the
  guard held ». `/after-task-kaizen` has since said that reason is never a
  no-op.

## Root cause of occurrence

*Thought the danger was the discard itself, actually the danger was the work
having no other copy.* (Method) The hook added on 2026-08-20 (`d6dd5ba5a`) stopped the command instead of
keeping a copy of what it removes. Once a copy exists, the discard is safe to
run, whatever the session meant.

## Detection failure causes

- **Sweeps:** each one saw a refusal followed by a stash that worked, and read
  it as the guard succeeding. None counted the rows across inventories.

## Countermeasure

None needed. No work was lost on PR #508. The dedupe was stashed on purpose.

## Eradication

**Type:** structural impossibility (level 1). The hook no longer refuses. It
rewrites each discarding git command in place, as
`{ mkdir -p ~/.cache/discarded-work && git diff --binary … > <stamp>.patch && <the command>; }`,
and tells the session the `git apply` line that brings the patch back. A reset,
a staged restore or a `--source` restore diffs against `HEAD`. A plain
`checkout --` or `restore` diffs the working tree against the index, which is
exactly what it drops. The diff runs at the command's own place in the shell,
with its own `-C`, so the directory tracking and the « checkout the hook could
not read » refusal are gone, 168 lines down to 103. If the diff fails, `&&`
stops the discard.

The property the old hook had and this one drops: the work stayed in the
working tree, untouched, until the session chose. Now it moves to a patch the
session must apply back. A `reset --hard` over staged changes keeps the
working tree's version and not an index state that differed from it. The
patch lives in the container, as the working tree did.

`listCommandSpans` in `scripts/hooks/shell-command.core.ts` gives each command's
span from the `unbash` parse already in use. A quoted string or a heredoc that
mentions `git reset --hard` is not a command, so it is left alone, as before.

`noDiscardingReset` now runs before `noSwallowedPush`. `renderContexts` applies
only the first rewrite, so a call that both discards and pipes a push keeps its
patch and loses only the `pipefail` prefix.

**Reference:** this entry's commit, in the kaizen pull request of PR #508.

**Proof it can fail:** in a scratch repository with `a.txt` modified and
`b.txt` staged then modified again, the rewritten `git -C <repo> reset --hard`
exited 0 and left `a b` in the tree. `git apply` of the newest patch brought
back `A2 B3` (run 2026-12-16 in this sweep). The unit tests pin each rewrite,
and Stryker scores the hook 100% (118 mutants killed, 1 timed out).

**Similar instances:** `merge-strands-no-work` still refuses a merge while a
stash exists. With no refusal sending sessions to `git stash`, fewer stashes
should reach it. That is inferred, and the next sweeps' logs will show it.
