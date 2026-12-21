---
date: 2026-12-19
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#411'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/shell-command.core.ts, scripts/hooks/pull-request-call.core.ts]
time-to-detect: days
tags: [hooks, pull-request, harness, kaizen]
zone: scripts/hooks/pull-request-call.core.ts
recurs: none (the-pull-request-hooks-read-the-checkout read the wrong folder; here the folder is right and the file does not exist yet)
---

# A body the hook read before the command wrote it

## User impact

A session writes a pull request body with a heredoc and opens the pull request in the same Bash call. The hook refuses the call, nothing runs, and the session sends the two halves again as two calls.

| | Seen | Expected |
| --- | --- | --- |
| PR #529's session, 2026-12-19 15:34 | "the body field points at a missing path: …/body2.md. This hook reads it before the command runs, so write it in an earlier call" (measured, that branch's friction log) | the hook checks the body the command is about to write |
| Four earlier sweeps | the same line, each time closed as a no-op (PR #465 row 38, PR #490 row 34, PR #515 row 15, PR #521 row 27, measured in their inventories) | a decision that removes it |

It costs one refused call and one resend each time. It is recorded here because four sweeps saw it and left it.

## Causal chain

- The call was refused although the body it named was valid.
  - `readFile` asked the disk for the body path, and the file was not there yet.
    - A `PreToolUse` hook runs before any part of the command.
      - `listShellCalls` gave each command its heredoc as `stdin` and dropped where the command redirected its output.
        - So the hook could read `--body-file - <<EOF` and could not read `cat > body.md <<EOF` followed by `--body-file body.md`.

## Root cause of occurrence

*Thought a body file is either on disk or unknowable before the command runs. Actually the command's own text holds the body whenever a heredoc writes the file, and the parser already reads heredocs.* (Method)

`scripts/hooks/shell-command.core.ts` read `HereDoc` redirects only. The refusal message turned the gap into a rule for the caller, "write it in an earlier call".

## Detection failure causes

- **Four sweeps:** each inventory closed the row because the session got through with two calls, a reason `/after-task-kaizen` now bans.
- **Tests:** `pull-request-call.core.test.ts` pinned the refusal message for a missing path, so the gap read as intended behaviour.

## Countermeasure

The session of PR #529 wrote the body in one call and opened the pull request in the next.

## Eradication

**Type:** structural impossibility (level 1) for a body written by a heredoc in the same command.

**Reference:** the commit adding this file.

- `ShellCall` carries `output`, the file a command overwrites with `>`. A redirect of a numbered descriptor, such as `2> errors.log`, is not one.
- `readPullRequestCall` remembers each file written so far in the command with its heredoc, and reads a body path from that memory before the disk. A file written after the `gh` call is not seen, and a file written by `echo` still falls back to the disk.

**Proof it can fail:** a `PreToolUse` input whose command writes `nobody.md` with a heredoc holding `short`, then runs `gh pr create --body-file` on it, was refused by `one-pull-request` for what the body lacks, and no longer for a missing path (measured, this sweep, through `scripts/hooks/hook.ts`). `pull-request-call.core.test.ts` holds four cases: a stale file on disk loses to the heredoc, an expanded target is ignored, a write after the call is ignored, an `echo` write is ignored.

**Similar instances:** `grep -rn "world.readText" scripts/hooks/checks` lists the checks that read a file before a command runs. `api-change-needs-validation` and `github-pr-body` read through `readPullRequestCall` and get the same memory. `knowledge-triggers` and `screens-shown` read files the command does not write.
