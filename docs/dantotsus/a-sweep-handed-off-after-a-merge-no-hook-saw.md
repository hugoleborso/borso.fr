---
date: 2026-12-20
introduced-at: implementation
detected-at: review
severity: medium
related-pr: '#495'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/kaizen-sweep-is-seeded.core.ts, scripts/hooks/hook-events.ts, .claude/settings.json]
time-to-detect: hours
tags: [meta, process, self-improvement-loop, hooks, kaizen]
zone: scripts/hooks/checks/merge-deploys-prod.core.ts
recurs: [the-operator-messages-no-message-could-carry]
---

# A sweep handed off after a merge no hook saw

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Sweep of PR #532 | no `claude/lessons-from-pr-532` branch, so the sweep paged the shipping session's transcript from outside: 42 pages and 251k tokens of one agent, with 11:13 to 13:40 UTC still unread | the operator's messages in `operator-messages.md` on the sweep branch |
| Sweep of PR #513 | the same, 12 pages and about 120k tokens | the same |

Measured: `git fetch origin claude/lessons-from-pr-532` failed, and the
paging agent's report.

## Causal chain

- The sweep session started without the operator's messages.
  - Why? The shipping session started it with `create_session` and pushed no seed branch.
    - Why? The seeding step lived in the message of the `merge-deploys-prod` hook, which fires when the session itself merges.
      - Why did it not fire? The operator merged PR #532 on GitHub at 09:06 UTC and told the session "It is merged" at 17:29. No merge call, no hook, no message.
    - Why did nothing stop the `create_session`? The step was text. `the-operator-messages-no-message-could-carry` named the check that would hold it, a PreToolUse check on `create_session`, and left it out for the code balance.

## Root cause of occurrence

*Thought every merge goes through the session's merge call, so its hook is
where the post-merge steps are read, actually the operator merges on GitHub
too, and then the only post-merge step the session takes is the
`create_session` itself.*

`scripts/hooks/checks/merge-deploys-prod.core.ts` fires on
`PULL_REQUEST_TOOLS`, a merge call. The skill sent the reader there:
"seeded as the merge hook's message says".

## Detection failure causes

- **Hooks:** none watched `create_session`.
- **The earlier sweeps:** PR #513's inventory row 18 wrote the cause as unknown, so its decision targeted the knowledge entry, not the hand-off.

## Countermeasure

The `kaizen-sweep-is-seeded` check refuses a `create_session` whose prompt
names `after-task-kaizen` and a pull request number until
`origin/claude/lessons-from-pr-<N>` holds `operator-messages.md`, and says
how to seed it. The merge hook's copy of the step is removed, and the skill
names the check.

## Eradication

**Type:** DevX check (level 2), on the one call every hand-off makes,
whoever merged.

**Reference:** the commit adding this file.

```diff
+  tools: /^mcp__claude-code-remote__create_session$/u,
+    if (pullRequest === undefined || hasOperatorMessages(world, pullRequest)) return PASS;
-(When to invoke). A sweep sent to a new session cannot read this session's
-transcript. Seed it first: push claude/lessons-from-pr-<N>, ...
```

**Proof it can fail:** `node scripts/hooks/hook.ts PreToolUse` on a
`create_session` naming PR #532 printed `[kaizen-sweep-is-seeded] refused:
origin/claude/lessons-from-pr-532 holds no operator-messages.md`, and on PR
#528, whose branch holds the file, passed. Unit suite: 6 tests.

**Similar instances:** `grep -rn "create_session" scripts/hooks .claude/settings.json`
printed nothing before this change. No other post-merge step depends on the
merge hook firing, besides the shared-deploy follow-up, which CLAUDE.md
states on its own.
