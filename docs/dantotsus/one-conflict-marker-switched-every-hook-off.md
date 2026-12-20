---
date: 2026-12-19
introduced-at: implementation
detected-at: review
severity: high
related-pr: '#448'
fix-commits: [self]
eradication-level: 4
eradication-paths: [scripts/hooks/load-checks.core.ts, scripts/hooks/hook.ts]
time-to-detect: hours
tags: [hooks, harness, agents, git]
zone: scripts/hooks/hook.ts
recurs: [the-hook-that-needed-the-install-it-was-meant-to-run]
---

# One conflict marker switched every hook off

## User impact

On PR #495 the session merged `origin/main` into its branch on 2026-12-19 at 10:50 UTC. The merge left conflict markers in one hook check. For the next minute no guard of `scripts/hooks` ran, and nothing told the session.

| | Seen | Expected |
| --- | --- | --- |
| Nine hook runs, 10:50 to 10:51 | `hook_non_blocking_error` on `PreToolUse`, `PostToolUse` and `Stop`, shown to the operator only (measured, the transcript) | the session reads that its guards are down |
| `Agent` call "Resolve merge with main", 10:50 | ran with no `isolation`, in the shared checkout (measured, the transcript) | `agent-runs-in-worktree` refuses it |
| The session's next message | no word about hooks | the first thing it repairs |

Every session that merges `main` and gets a conflict in any file `hook-events.ts` imports is exposed. The work was not damaged this time, because the agent only resolved the conflicts.

## Causal chain

- A subagent ran in the shared checkout with no guard, and three Bash calls ran unchecked.
  - Every hook process exited 1, which Claude Code treats as a non-blocking error.
    - `hook.ts` awaited `import('./hook-events.ts')`, and the import threw `SyntaxError [ERR_INVALID_TYPESCRIPT_SYNTAX]: Merge conflict marker encountered`.
      - `hook-events.ts` imports every check statically, so one unparseable file fails them all.
        - `loadChecksOrRerun` rethrew every failure but a missing package, and nothing caught it.

## Root cause of occurrence

*Thought a hook that crashes is a hook that fails loudly, because the process exits non-zero. Actually Claude Code blocks a call only on exit 2. Any other code lets the call through and prints the error where only the operator reads it.* (Method)

The planted reproduction, on this branch before the fix: with `<<<<<<< HEAD` on a line of `scripts/hooks/checks/api-change-needs-validation.core.ts`, `hook.ts` exited 1 with an empty stdout for a `PreToolUse` input (measured).

## Detection failure causes

- **Harness:** exit 1 is "non-blocking" by contract, so the model sees nothing.
- **Tests:** `session-start-loads-no-package.test.ts` covers a missing package, the only load failure anyone had met.
- **Earlier record:** `the-hook-that-needed-the-install-it-was-meant-to-run` fixed one cause of a failed load and kept the rethrow for all others.

## Countermeasure

The subagent finished the merge and the checks loaded again at 11:00 (measured, the next `Agent` call was refused by three checks). Nothing else was done in the session.

## Eradication

**Type:** detection (level 4), with a refusal for subagent calls.

**Reference:** the commit adding this file.

When the checks do not load, `hook.ts` now runs one stand-in check, `hooks-down`, built by `standInForUnloadableChecks` in `load-checks.core.ts`.

- An `Agent` or `Task` call is refused, exit 2, with the file and the error. A subagent cannot start while no guard runs.
- Every other `PreToolUse`, `PostToolUse` and `SessionStart` event passes and carries the same two lines as context, so the session reads them and can still use Bash and Edit to repair the file.
- The refusal goes through the runner, so `scripts/kaizen.sh log` records it as `hook:hooks-down`.

It stops at level 4 because the cause stays possible: one static import list still fails as a whole. Loading each check alone would isolate a broken one, and would also hide a check that silently stopped loading.

**Proof it can fail:** with the same marker planted after the fix, a Bash `PreToolUse` input printed `[hooks-down] No hook check ran on this call, because the checks do not load: file:///…/api-change-needs-validation.core.ts:1 SyntaxError [ERR_INVALID_TYPESCRIPT_SYNTAX]: Merge conflict marker encountered.` as `additionalContext` with exit 0, and an `Agent` input exited 2 with the same lines on stderr (measured, this sweep). `load-checks.core.test.ts` holds both, at 100% mutation score.

**Similar instances:** `grep -rn "process.exit(1)\|exitCode = 1" scripts/hooks/*.ts` finds only `check-settings.ts`, a gate the git hooks run, where exit 1 stops the commit. `installAndRerun` in `hook.ts` exits with the status of the rerun, which now carries the stand-in.
