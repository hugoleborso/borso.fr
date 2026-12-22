---
date: 2026-12-22
introduced-at: conception
detected-at: review
severity: high
related-pr: '#546'
fix-commits: none (proposal under review)
eradication-level: 5
eradication-paths: []
time-to-detect: 7 days
tags: [harness, hooks, git, agents, kaizen, meta]
zone: scripts/install-repo-deps.sh
recurs: [the-friction-line-refused-because-the-session-had-its-own-worktree]
---

# The worktree that ran last week's hooks

> Proposal. The operator picks an option under *Countermeasure*. PR #509's sweep saw the same stale folder and shipped a warning (its inventory, row 20), which the stale folder could not print.

## User impact

A session of the desktop app works in its own worktree, cut from today's `main`. Its hooks, skills and agent definitions come from the main checkout, which was at 1370e4811 of 2026-12-15, 64 commits behind (measured 2026-12-22).

| | Seen | Expected |
| --- | --- | --- |
| Git commit in the shipping session | pre-commit named a script `main` had moved, and the session had to pass `core.hooksPath` by hand | this branch's pre-commit |
| Visual validator | told to run `scripts/browser/broken-images.sh`, deleted by 1bba63c6a | the current definition |
| `npx oxfmt --version` in the sweep session | ran | refused by `npx-runs-pnpm-exec` |
| `/after-task-kaizen` in the sweep session | a 15,176-character copy | the current skill, 5,000 characters |

Every hook merged since 2026-12-15 is off in these sessions.

## Causal chain

- A desktop session obeys rules a week old.
  - Why? `$CLAUDE_PROJECT_DIR` in `.claude/settings.json` resolves to the main checkout, and so does the skill folder the harness prints.
    - Why is that folder old? Merges happen on GitHub, sessions work in worktrees, and nothing moves the main checkout.
  - Why do git hooks follow it? The app writes `core.hooksPath=/Users/<user>/dev/borso.fr/.husky/_` in each worktree's `config.worktree`, over the relative `.husky/_`.
  - Why did nobody see it? The warning PR #509's sweep added lives in `scripts/install-repo-deps.sh`, and the copy that runs is the main checkout's, which predates the warning.

## Root cause of occurrence

*Thought a session in a worktree runs the harness of its worktree, actually
the desktop app runs the main checkout's, so a merged hook protects nobody
until that folder is pulled.*

Read this session: `git config --show-origin --get-all core.hooksPath` in the
worktree prints the relative path from `.git/config`, then the absolute one
from `config.worktree`, which wins. The hook that refused `npx prettier` was
`no-prettier`, a check `main` has deleted.

## Detection failure causes

- **SessionStart:** the warning ships in the folder it warns about.
- **CI:** it runs the branch's files, so every hook is current there.
- **PR #509's sweep:** it treated the stale folder as something to tell the reader, and left it stale.

## Countermeasure

| Option | What he sees day to day | Cost |
| --- | --- | --- |
| A. At session start, fast-forward the main checkout when it is on `main` with nothing modified (recommended) | `~/dev/borso.fr` moves to the latest `main` on its own. Hooks, skills and agents are current from the next session on | A session already open sees its hooks change under it |
| B. He pulls the folder himself | Nothing changes, and rules go stale between two pulls | One manual step, for ever |
| C. `hook.ts` hands over to the worktree's own `hook.ts` | Hooks are current, skills and agents are not | A second entry point to maintain, and git hooks need their own fix |

A replaces the warning, so it adds no line. All three need one pull of the
folder first, because the code that runs there is the old one.

## Eradication

**Type:** knowledge (level 5) until he picks. Option A is a structural
impossibility (level 1) for a clean checkout on `main`.

**Reference:** none, proposal.

```diff
-git -C "$main_checkout" diff --quiet origin/main -- .claude ||
-  log "WARN: Claude Code loads skills from $main_checkout, ..."
+[ "$(git -C "$main_checkout" branch --show-current)" != main ] ||
+  git -C "$main_checkout" merge --ff-only -q origin/main || log "WARN: ..."
```

**Proof it can fail:** not run, because it would move his folder.

**Similar instances:** `git worktree list` with `git config --get core.hooksPath`
in each. The two worktrees the app made carry the absolute path. The `agent-*`
ones Claude Code made do not.
