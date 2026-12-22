---
date: 2026-12-22
introduced-at: conception
detected-at: review
severity: high
related-pr: '#546'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/install-repo-deps.sh]
time-to-detect: 7 days
tags: [harness, hooks, git, agents, kaizen, meta]
zone: scripts/install-repo-deps.sh
recurs: [the-friction-line-refused-because-the-session-had-its-own-worktree]
---

# The worktree that ran last week's hooks

> The operator chose option A on 2026-12-22, « Oui, automatique ». PR #509's sweep saw the same stale folder and shipped a warning (its inventory, row 20), which the stale folder could not print.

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

A shipped. The folder needed one pull first, because the code that runs there
is the old one, and this sweep did it on his yes.

## Eradication

**Type:** DevX check (level 2). Session start moves the folder, and warns when
it cannot, because the folder is on another branch, modified or diverged. The
session that moves it can still hold the skills it loaded before.

**Reference:** the commit adding this file.

```diff
+git -C "$main_checkout" fetch -q origin main || true
+if [ "$(git -C "$main_checkout" branch --show-current)" = main ] && git -C "$main_checkout" diff --quiet HEAD; then
+  git -C "$main_checkout" merge -q --ff-only origin/main || true
+fi
```

**Proof it can fail:** the block run on a scratch clone at 1370e4811 (measured
2026-12-22). Modified, on a topic branch or diverged, the clone stayed where it
was and the warning printed. Clean on `main`, it moved to 64bbe486a in silence.

**Similar instances:** `git worktree list` with `git config --get core.hooksPath`
in each. The two worktrees the app made carry the absolute path. The `agent-*`
ones Claude Code made do not.
