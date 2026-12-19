---
date: 2026-12-15
introduced-at: conception
detected-at: review
severity: low
related-pr: '#504'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/shell-command.core.ts, scripts/hooks/shell-command.core.test.ts, scripts/hooks/pull-request-call.core.test.ts, .claude/skills/open-pr/SKILL.md]
time-to-detect: weeks
tags: [hooks, harness, self-improvement-loop, github]
zone: scripts/hooks
recurs: [the-body-we-posted-was-not-the-file-we-checked]
---

# A refusal eleven sweeps walked around

## User impact

Eleven branch friction logs carry the same `hook:open-pr` line (measured with
`grep -l 'is a shell expansion' docs/kaizen/claude/*.md`). Each time a session
wrote `D=<scratchpad>/pr && gh api ... -F body=@$D/body.md`, the hook refused
the call that opens the pull request, and the session retyped the path by
hand. The operator got the same line in every sweep's log, and every sweep
read it again.

| | Seen | Expected |
| --- | --- | --- |
| `B=/abs/body.md && gh api .../pulls -F body=@$B` | refused, "a shell expansion" | the hook reads `/abs/body.md` |

## Causal chain

- The open-pr hook refused a body path written as `$B`.
  - `readWord` in `scripts/hooks/shell-command.core.ts` marked any word with
    a `$` part as expanded, whatever the variable held.
    - The parser saw the assignment `B=/abs/body.md` in the same command and
      dropped it, because it only kept commands that have a name.
  - The PR #465 sweep saw the line and recorded `no-op: the refusal named
    the literal-path form`. That reason is "the hook worked", and the line
    came back nine more times.

## Root cause of occurrence

**Method.** The hook reads the command before the shell runs it, so it
treated every variable as unknowable. A variable assigned a literal earlier in
the same command is as knowable as the literal.

## Detection failure causes

- Each sweep judged its own log. None grepped the earlier logs, so a line
  that recurred eleven times read as one line eleven times.

## Countermeasure

None was needed beyond the eradication.

## Eradication

Level 1, structural impossibility. `listShellCalls` now records each bare
assignment whose value is literal, and reads `$NAME` and `${NAME}` through
it. Every hook built on `listShellCalls` gains this, the open-pr and session
hooks included. `${NAME%x}`, `$(...)` and variables assigned from an
expansion stay unreadable. `/open-pr` step 5 says which form is read. Proved
by `scripts/hooks/pull-request-call.core.test.ts`, which reads the body of
`B=/s/body.md && gh api repos/o/r/pulls -F body=@$B`, and by mutation testing
at 100% on the parser.
