---
date: 2026-12-31
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#478'
fix-commits: [self]
eradication-kind: structure
eradication-paths: [.claude/settings.json, scripts/hooks/check-settings.ts, scripts/hooks/settings-hooks.core.ts, scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts]
time-to-detect: minutes
tags: [agents, harness, git, hooks]
zone: .claude/settings.json
recurs: [six-worktrees-opened-on-the-commit-the-work-had-left, a-read-only-brief-the-worktree-guard-sent-to-main]
---

# Claude Code: an isolated agent reads the files of `main` instead of those of its session's branch

## User impact

On PR #478 the session sent six agents to compare the rules of its branch with
those of `main`. Each opened on `main`, so it compared `main` with `main`
until it noticed and moved its worktree.

| | Seen | Expected |
| --- | --- | --- |
| First commit of the six worktrees | `b68846335`, the tip of `main` (measured by that session) | `7c036f5c6`, the last commit of `claude/serene-cray-yi7599` |
| Lines 7 to 9 of `apps/banana-rush/api/src/games/INVARIANTS.md` | the list of columns the branch had removed | « A game starts once, even when the host taps start twice at the same instant » |
| Files that differ between the two commits | 105, with the 89 `INVARIANTS.md` to compare (measured, `git diff --shortstat`) | 0 |

The detour cost each agent its first steps and put no wrong file in the pull
request. Their 13 friction lines stayed in the worktrees. Agents logged the same
start on 20 September, 23 October, 23 November and 26 November. On
17 December an `Explore` agent declined the reset its brief ordered and read
`main`.

## Causal chain

- An agent opens the `INVARIANTS.md` of `main`, with `join_code` and
  `max_players`, instead of the one its session had just rewritten.
  - because Claude Code opens its worktree on `b68846335` instead of
    `7c036f5c6`. `worktree.baseRef` holds `fresh`, its default. This is the
    line of defect, as Claude Code 2.1.341 and 2.1.358 run it:

    ```bash
    git worktree add --no-track -B worktree-agent .claude/worktrees/agent b68846335
    ```

    `fresh` exists « so the worktree starts from a clean tree matching the
    remote », and « subagent worktrees use the same base branch as `--worktree` »
    ([documentation](https://code.claude.com/docs/en/worktrees)).

    - because the session sends `isolation: "worktree"` with the brief
      « compare with `main` », and counts on the worktree to hold the other half
      of the comparison, its own branch.
      - because it believed that the worktree of an agent opens on the branch
        of the session.

**Trigger.** From a branch, call `Agent` with `isolation: "worktree"` and have
the agent read a file the branch changed. A scripted model on the real Claude
Code and the real commits replays it in seconds.

## Root cause of occurrence

*Thought the worktree of an agent opens on the branch of its session, as `git
worktree add` does. Actually Claude Code opens it on `origin/main` while
`worktree.baseRef` holds `fresh`, its default, and on the session's commit when
it holds `head`.* (Material)

The author of the six calls wrote it the same day, in
[the first dantotsu](./six-worktrees-opened-on-the-commit-the-work-had-left.md):
« the main session expected a worktree to start from its own branch ». Its
commit and `7c036f5c6` carry the same `Claude-Session` link. That session can no
longer be opened, so its whole brief was not read again.

Two texts fed the belief. The `Agent` tool says « an isolated copy of the repo »
and names no starting commit (read in the requests of 2.1.318, 2.1.332 and
2.1.341). Plain `git worktree add`, run in the same checkout, opens
`7c036f5c6` (replayed). The sweep of PR #263 had written the belief on
5 November, « a worktree is cut from HEAD ». Our own rule never corrected it.
`0618e8b83` asks for `isolation: "worktree"` since 5 June, and `a9c72cedd` and
`cf9fb626a` after it, each for what a worktree separates.

## Detection failure causes

- **The agent, on its first read:** the 89 files exist on `main` under the same
  names, so each read succeeds with the old text. In September the whole
  application was missing from `main`, and three agents of four logged it at once.
- **The sweeps of PR #389 and PR #410:** both saw the start on `main` and filed
  it outside the repository, « none, git rule » and « the harness picks the
  base ». Only the text of `EnterWorktree` names `worktree.baseRef`, once that
  tool is loaded.
- **`docs/knowledge/README.md`:** it filed the behaviour of a tool as « just a
  fact, we adapt » on 3 May. Claude Code added the key on 7 May, in 2.1.133.
- **`docs/quality/working-conditions.md`:** it counts « branched from main ».
  The lines of November say « started on main », so its wall counted none.

## Options

| Option | Seen at | Result |
| --- | --- | --- |
| `worktree.baseRef: "head"` in `.claude/settings.json` | [Claude Code](https://code.claude.com/docs/en/worktrees) | the agent opens on the session's commit, pushed or not, and reads the right rule |
| A `WorktreeCreate` hook that runs `git worktree add … HEAD` | [Claude Code](https://code.claude.com/docs/en/worktrees) | the agent reads the right rule. The hook replaces the whole creation, and removing worktrees becomes ours |
| `git remote set-head origin <branch>` before each call | [issue 48095](https://github.com/anthropics/claude-code/issues/48095) | works on a pushed branch. Before the first push git answers « Not a valid ref » and the agent opens on `b68846335` |
| Leave it, with the reset each brief orders since 10 December | ours | the agent still opens on `main` and repairs itself if it obeys. Five dantotsus of December repair that order or its effects |

## Countermeasure

`.claude/settings.json` holds `"worktree": { "baseRef": "head" }`. In the replay
of PR #478 the key alone changes, and the agent goes from the old rule to the new
one.

## Eradication

The belief is now true in every application. The `Agent` tool, an agent file
with `isolation: worktree` and `agent()` in a workflow all open through that key.
`check-settings.ts`, run at the commit and in CI, refuses `.claude/settings.json`
once the key leaves `head`.

`head` does not carry what the session has not committed. The hook refuses an
isolated agent, or a workflow that isolates one, while such files exist, and
lists them. It compares commits and not names, so a brief that names the
session's last commit by its SHA is refused like one that names its branch.

Two parts are gone. The hook no longer orders a reset, and neither do the
validation templates. The advice on git commands went too, because Claude Code
accepts those commands since 2.1.345 (replayed: four refusals in 2.1.341, four
answers in 2.1.358).

**Reference:** the commit adding this file.

```diff
+  "worktree": { "baseRef": "head" },
```

A brief that names an older commit or another branch passes, because the agent
works where the brief sends it. An agent name built while a workflow runs
escapes the hook. That agent opens on the session's last commit, no longer on
`main`.

| Way | Run | Result |
| --- | --- | --- |
| The key set to `fresh`, or taken out of `.claude/settings.json` | `node scripts/hooks/check-settings.ts` | refused |
| while the local settings open worktrees on main | any isolated agent, in `scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts` | refused |
| while the checkout holds a change its worktree would not see | any isolated agent, in `scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts` | refused |
| the session's last commit, which lacks the change | a brief whose reset names it by branch, SHA, short SHA or `HEAD`, in `scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts` | refused |
| that resets its agents onto a commit it computes | a workflow, in `scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts` | refused |
| whose agent file asks for a worktree | a workflow, in `scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts` | refused |
| that calls another one | a workflow, in `scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts` | refused |
