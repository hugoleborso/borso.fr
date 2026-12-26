---
date: 2026-12-26
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#544'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/mockup-before-new-screen.core.ts]
time-to-detect: days
tags: [hooks, process, agents, meta]
zone: scripts/hooks/checks/mockup-before-new-screen.core.ts
recurs: [the-five-screens-the-mockup-hook-never-saw]
---

# The hook that answered every command

## User impact

The operator saw nothing. Agents of PR #589 read the same refusal 75 times in 56 minutes, from 23:14 to 00:10 (counted in the friction log).

| Call | Seen | Expected |
| --- | --- | --- |
| `git status --short`, `cat plan.md`, `sleep 420` | « CardAnalysisScreen.tsx adds a screen the operator has not seen as a mockup » | nothing |
| The planners of other features, in worktrees of their own | the same refusal | nothing |

Two agents logged it as noise. The refusals were half of the 144 lines of the log, and hid the others.

## Causal chain

- A read-only command was refused.
  - Why? The hook asked whether the branch holds a new screen without a mockup, whatever the call did.

    ```ts
    run: (_input, world) => { // ❌ the call is not read
      const screen = listBranchAddedFiles(world, SITE_COMPONENTS).find(…)
    ```

    - Why the branch? A shell command can write a file under any name, so the hook looked at the result instead of the command.
      - Once the file existed, the answer was the same after each call, until the spec linked a mockup. That took 56 minutes, and no subagent could shorten it, because only the main session shows the operator a mockup.

## Root cause of occurrence

*Thought a check that reads the branch speaks when the branch goes wrong, actually it speaks after every call for as long as the branch stays wrong.* (Method)

## Detection failure causes

- **Unit tests:** each ran the hook once, on a write. None ran a second call on the same branch.
- **Sweep of PR #552:** it met ten false refusals of this hook and corrected which files it lists, not when it speaks.

## Countermeasure

The operator chose between two mockups at 00:10, and the spec linked them.

## Eradication

**Type:** structural impossibility (level 1). The hook reads the call, and answers only one that names the new screen.

**Reference:** the commit adding this file.

```diff
-    const screen = listBranchAddedFiles(world, SITE_COMPONENTS).find((path) =>
-      SCREEN_FILE.test(path),
-    );
+    const call = JSON.stringify(input.tool_input);
+    const screen = listBranchAddedFiles(world, SITE_COMPONENTS).find(
+      (path) => SCREEN_FILE.test(path) && call.includes(path.slice(path.lastIndexOf('/') + 1)),
+    );
```

**Proof it can fail:** `passes a call that does not name the new screen, such as a later read` is red on the previous code.

**What stays possible:** a script that writes a screen without its name in the command passes until the next call that names the file.

**Similar instances:** `grep -ln "listBranchAddedFiles\|status', '--porcelain" scripts/hooks/checks/*.core.ts`. `agent-after-route` also reads the branch after each call, and never fired in this task. It stops once `/route` has run, which any session can do.
