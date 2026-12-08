---
date: 2026-12-08
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#465'
fix-commits: [self]
eradication-level: 5
eradication-paths: [.claude/agents/technical-validator.md, .claude/agents/visual-validator.md, docs/knowledge/the-worktree-guard-reads-shell-text.md]
time-to-detect: weeks
tags: [harness, agents, visual-validation, tooling]
zone: .claude/agents/technical-validator.md
recurs: none (the-worktree-guard-reads-shell-text is a knowledge entry, not a dantotsu)
---

# The validator briefs the worktree guard refused

## User impact

On PR #465, four of the five validator runs lost calls to commands their own
brief told them to type. The worktree guard refused each one, and the agent
had to find a form that passed before it could go on.

| | Seen | Expected |
| --- | --- | --- |
| `technical-validator`, rounds 1 and 2 | 4 refusals of `vitest --changed $(git rev-parse <sha>)`, the form `technical-validator.md` prescribed (measured, friction log lines of `tv-rest-r1` and `tv-rest-r2`) | the prescribed command runs |
| `visual-validator` and the round-1 fix agent | every inline `agent-browser eval "..."` refused as "runs a string through eval", in 3 agents (measured, lines of `vv-rest`, `vv-rest2` and `fix-r1`) | the overflow check the brief prescribes at every width runs |

## Causal chain

- A validator spent calls rewriting a command its brief dictates.
  - The guard refused the command.
    - The guard reads shell text in a worktree-isolated agent. It refuses
      `git` inside a command substitution, and any command line that runs
      `eval`.
      - `technical-validator.md` said to pass SHAs as `$(git rev-parse <ref>)`.
        `visual-validator.md` gave the overflow check as an inline
        `agent-browser eval "..."`.

## Root cause of occurrence

*Thought a command written into an agent brief runs as written, actually a
validator runs worktree-isolated, behind a guard that refuses shapes of
command the brief's author never ran there.*

Each line was added by a sweep to fix another defect (a short SHA that
selected no test, an overflow `scrollWidth` missed). Its author tested the
command in a main session, where no guard runs.

## Detection failure causes

- The knowledge entry on the guard triggers on its refusal texts. "Runs a
  string through eval" was not one of them, and a refusal is no tool output,
  so the entry printed to none of the three agents.
- Agents log the refusal and move on. Nothing reads a brief against the
  guard.

## Countermeasure

None was needed in the PR. Each agent split the call or wrote a script file.

## Eradication

**Type:** Triggered knowledge entry and brief change (level 5)

**Reference:** the commit adding this file.

```diff
-- Pass `<base>` and `<reviewed-sha>` as `$(git rev-parse <ref>)`.
+- Pass `<base>` and `<reviewed-sha>` as full 40-character SHAs. Print each
+  with `git rev-parse <ref>` as a call of its own, then paste it.
```

`visual-validator.md` now runs the overflow check, and every page script,
from a `.js` file through a `.sh` file run with `bash`, the form all three
agents found. The knowledge entry gains the eval refusal as a trigger.

A level 2 check was weighed and rejected. A gate that greps the briefs for
`$(git` and `eval "` would copy the guard's refusal list, which lives in
Claude Code and changes between releases. A copy drifts, as
`docs/dantotsus/` records for every hand-kept list. The brief is the one place
these commands come from, so it is where they change.

**Similar instances:** `grep -rn '\$(git\|eval "' .claude/agents .claude/skills`
listed the two lines fixed here, plus `base_ref=$(git merge-base ...)` in
`technical-validation/SKILL.md`, which the main session runs outside any
worktree, so the guard never reads it.
