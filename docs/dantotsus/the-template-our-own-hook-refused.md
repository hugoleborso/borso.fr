---
date: 2026-12-23
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#521'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/worktree-agent-starts-on-branch.core.test.ts]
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

`worktree-agent-starts-on-branch.core.ts` reads `prompt.includes(line)`.

## Detection failure causes

- **Tests:** the hook was tested on the sentence it composes itself, never on the briefs the templates give.
- **Review:** the refusal looks like a brief typed by hand, and earlier sweeps closed it as that.

## Countermeasure

Both templates end the line as the hook does.

## Eradication

**Type:** DevX check (level 2)

**Reference:** the commit adding this file. The hook's own test runs it on both
templates.

**Proof it can fail:** with the longer sentence back in a template, `accepts the
brief that the template of technical-validation gives to copy` fails.

**Similar instances:** `grep -rn "Your worktree starts on main" .claude scripts`
finds the two templates, the hook and its test.
