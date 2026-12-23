---
date: 2026-12-23
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#521'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts]
time-to-detect: 2 days
tags: [hooks, validators, worktrees, agents, meta]
zone: .claude/skills/technical-validation/template.md
recurs: [the-brief-our-own-hook-refused]
---

# The template our own hook refused

## User impact

| | Seen | Expected |
| --- | --- | --- |
| A validator brief copied from its template since PR #521, 2026-12-21 | Refused, then sent again with one more line | Sent at once |

Measured on this sweep, whose two briefs were refused.

## Causal chain

- The brief was refused for lacking its base line.
  - The template ended that line with "log in the main checkout", and the hook wanted "log".
    - PR #521 shortened the sentence in the hook, because a log line now reaches the worktree the session runs in.
      - Both templates kept the longer one.

## Root cause of occurrence

*Thought the sentence lived in the hook, actually two templates carry a copy the
hook compares to the letter.*

`worktree-agent-starts-on-branch.core.ts` read `prompt.includes(line)`.

## Detection failure causes

- **Tests:** the hook was tested on the sentence it composes itself, never on the briefs the templates give.
- **Review:** the refusal looks like a brief typed by hand, and earlier sweeps closed it as that.

## Countermeasure

Both templates end the line as the hook does.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file. The hook looks for what the agent
must run, the reset onto the branch and the advice on git commands, and no
longer for its own sentence. The words around them can change on either side.

```diff
-    const lines = wanted.filter((line) => !prompt.includes(line));
+      ...(isOnBranch && !prompt.includes(`\`${composeReset(branch)}\``)
```

**Proof it can fail:** with the comparison to the letter back, `accepts a brief
that gives the reset and the guard advice in other words` fails.

**Similar instances:** `grep -rn "prompt.includes\|\.includes(" scripts/hooks/checks --include=*.core.ts`
lists the hooks that look for a text in a call.
