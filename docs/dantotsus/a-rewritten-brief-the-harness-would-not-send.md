---
date: 2026-12-16
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#478'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/check.core.ts, scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts]
time-to-detect: days
tags: [agents, harness, hooks, validation]
zone: scripts/hooks/checks/worktree-agent-starts-on-branch.core.ts
recurs: [six-worktrees-opened-on-the-commit-the-work-had-left]
---

# A rewritten brief the harness would not send

## User impact

On PR #513 the operator asked for an archived race replay. Both validations ran inside the implementing session, so neither was independent.

| | Seen | Expected |
| --- | --- | --- |
| `technical-validator` dispatch at 02:05 | refused: "A settings hook changed this tool call's input. That is allowed only for calls that run in the same environment as the hook" (friction log of `claude/jolly-cerf-t6qcuk`, measured) | an isolated reviewer reads the diff |
| Both validation reports | "Not independent", walked by the session that wrote the code (`docs/features/last-loop-lepin/archived-race-replay/validation/`, measured) | written by agents that never saw the implementer's reasoning |
| The same call on this sweep | denied by the auto mode classifier as "Auto-Mode Bypass" (measured, 2026-12-16) | the agent runs |

Every worktree-isolated agent of a session on a branch hits it, since `/technical-validation`, `/visual-validation` and CLAUDE.md's *Parallel agents* all ask for `isolation: "worktree"`.

## Causal chain

- The validators did not run, and the session validated its own work.
  - Claude Code refused the `Agent` call, once with its own message and once through the auto mode classifier.
    - `worktree-agent-starts-on-branch` returned an `updatedInput` that appended a reset line and the guard rule to the brief.
      - The `Verdict` type let any check rewrite any field of any tool's input.
        - PR #478's sweep shipped the rewrite with "Not proven here: that Claude Code applies an `updatedInput` to an `Agent` call", and no later sweep sent a worktree agent from a branch and read the result.

## Root cause of occurrence

*Thought a hook may change any tool call it can see, because the hook contract carries `updatedInput` for every `PreToolUse` event. Actually Claude Code 2.1.348 accepts a changed input only for a call that runs in the hook's own environment, a Bash command, and refuses a changed `Agent` call.* (Method)

The refusal text is in the installed binary, `/opt/claude-code/bin/claude` (measured with `grep -ao`). The rewrite of a Bash command by `no-swallowed-push` ran normally in this sweep (measured).

## Detection failure causes

- **Typing:** `Verdict`'s `rewrite` carried `updatedInput: Record<string, unknown>`, so a prompt rewrite type-checked.
- **Local validation:** the hook's unit test asserted the rewrite object, never that Claude Code runs it.
- **The sweep of PR #478:** it ran as a subagent with no `Agent` tool and wrote the gap down as "not proven" instead of asking the main session to prove it.

## Countermeasure

PR #513 shipped with both reports marked "Not independent", and the Notable section of its body says so. This sweep's probe agents carried the guard rule and the commit in their briefs, so the hook passed them unchanged and they ran (measured, two probes).

## Eradication

**Type:** Structural impossibility (level 1), with the hook turned into a refusal.

**Reference:** the commit adding this file.

- `Verdict`'s `rewrite` now carries `command: string`. `renderOutcome` rebuilds `updatedInput` as the call's own input with that command. No check can express a rewrite of a prompt, a path or any non-command field.
- `worktree-agent-starts-on-branch` refuses a worktree brief that lacks the reset line or the guard rule, and prints both lines to append verbatim. It now looks for the reset line itself, not the bare commit, because one of this sweep's briefs named the commit only for comparison and its agent never reset.
- `/technical-validation` step 7 says the brief carries the reset line.

**Proof it can fail:** fed `{"hook_event_name":"PreToolUse","tool_name":"Agent","tool_input":{"prompt":"Restore.","isolation":"worktree"}}` to `scripts/hooks/hook.ts` on `claude/lessons-from-pr-513`, the hook exited 2 with the reset line onto `e46f4810d` and the guard rule. A piped `git push` still comes back with `set -o pipefail;` in front and its `timeout` kept. `worktree-agent-starts-on-branch.core.test.ts` and `check.core.test.ts` hold both.

**Rejected:** a `WorktreeCreate` hook that opens each worktree at the session's commit would remove the reset line entirely. The binary shows it replaces worktree creation with constraints on where the folder lives, and no session here has run one. It stays a candidate for the sweep that can prove it.

**Similar instances:** `grep -rn "kind: 'rewrite'" scripts/hooks/checks` lists `no-swallowed-push` and `no-discarding-reset`, both Bash only.
