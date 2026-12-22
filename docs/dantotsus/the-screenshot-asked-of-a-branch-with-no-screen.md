---
date: 2026-12-22
introduced-at: implementation
detected-at: local
severity: medium
related-pr: '#546'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/hook-runner.adapter.ts]
time-to-detect: minutes
tags: [hooks, harness, git, agents]
zone: scripts/hooks/hook-runner.adapter.ts
recurs: [the-pull-request-hooks-read-the-checkout, the-reset-guard-read-the-wrong-checkout]
---

# The screenshot asked of a branch with no screen

## User impact

| | Seen | Expected |
| --- | --- | --- |
| End of a turn that pushed the sweep of PR #546 | `screens-shown` blocked the turn, "This turn pushed a change to a screen" | nothing, the branch changes no file under `apps/` |

The same reading made `api-change-needs-validation` compare the main folder's
HEAD when `gh pr create` names no head, so it would have passed any branch.

## Causal chain

- The Stop hook asked for screenshots of a branch without screens.
  - Why? It asked git for the current branch and got `main`.
    - Why? The runner starts every git command in `$CLAUDE_PROJECT_DIR`, the main folder in a desktop session.

      ```ts
      spawnSync(command, args, { cwd: PROJECT_DIRECTORY, input, encoding: 'utf8' }); // ❌ not the session's folder
      ```
  - Why a screen change? The last move of `origin/main` was PR #546, which deleted talos screens, and a deleted file is on neither side of the comparison with `main`.

## Root cause of occurrence

*Thought the project directory is where the session works, actually it is where
the harness was loaded from, and the hook input's `cwd` says where the session works.*

`HookInput.cwd` was already read by the function that logs refusals,
`locateCallerCheckout`, in the same file.

## Detection failure causes

- **Unit tests:** each check gets a fake world, so none runs in two folders.
- **Earlier fixes:** PR #243's sweep corrected the hooks that named a pull request, one by one, and left the runner's default.

## Countermeasure

The runner resolves the caller's checkout once, and every command a check runs starts there.

## Eradication

**Type:** structural impossibility (level 1). A check has no way left to run
git in the main folder without naming it.

**Reference:** the commit adding this file.

```diff
-  run: runCommand,
+    run: runIn(checkout),
```

**Proof it can fail:** the Stop input of the blocked turn, with
`CLAUDE_PROJECT_DIR` set to the main folder, blocks through the old runner and
exits 0 through the new one (measured 2026-12-22).

**Similar instances:** `grep -rn "projectDirectory" scripts/hooks` lists the
rest. They build absolute paths to scripts, or stand in for a missing `cwd`.
