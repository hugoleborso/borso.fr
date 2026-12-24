---
date: 2026-12-24
introduced-at: conception
detected-at: local
severity: medium
related-pr: none (the shared folder predates the parallel validators, and it bit on #558)
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/agent-work-folder.core.ts, scripts/hooks/checks/agent-work-folder.core.test.ts]
time-to-detect: weeks
tags: [meta, agents, review, hooks]
zone: .claude/skills/technical-validation/template.md
recurs: [two-coverage-runs-shared-one-scratch-folder]
---

# The log two validators wrote at once

## User impact

The operator saw nothing. On PR #558, seven `technical-validator` lines report a test log that held another application's results, and two report a backup restored from another agent's folder or not at all.

| | Seen | Expected |
| --- | --- | --- |
| `core.log` of the Banana Rush review | Skull King's test results | Banana Rush's |
| `core.log` of the Archipel review | Talos test files, with an `EXIT 0` the agent never wrote | Archipel's |

Each agent noticed and ran its suite again. An unnoticed one would have graded a red suite as passing.

## Causal chain

- A validator read another application's results.
  - Why? Two validators redirected their suite to `<scratchpad>/core.log`.
    - Why the same file? Every agent of a session shares one scratchpad, and each chose the obvious name.
      - Why no folder of its own? CLAUDE.md asks for `<scratchpad>/<its-label>/`, and the brief template of neither validator carried a label or a folder.

## Root cause of occurrence

*Thought a validator is alone on its machine because it runs in its own worktree, actually the scratchpad is outside every worktree and shared by all of them.*

The technical validator's definition said so in as many words: "You run in your own worktree, reset onto the SHA you review, so tests and probes run there and no other agent sees them." It then sent backups "to your scratchpad".

## Detection failure causes

- **Hooks:** `agent-work-folder` creates the folder a brief names, and passed a brief that named none.
- **Friction log:** every validator logs as `technical-validator` or `visual-validator`, so their lines read as one agent's.

## Countermeasure

Both brief templates carry `work_dir`, a folder no other agent has, whose last part is the agent's label. Both definitions write logs, backups and probes there and log friction under that label.

## Eradication

**Type:** DevX check (level 2). `agent-work-folder` refuses a validator call whose brief names no folder of its own under the scratchpad.

**Reference:** the commit adding this file.

```diff
+    if (!isValidator || folders.length > 0 || LABELLED_PLACEHOLDER.test(prompt)) return PASS;
+    return refuse(RULE, 'a validator brief names no work folder of its own', [
```

**Proof it can fail:** its test sends `Review the branch.` to `technical-validator` and gets the refusal. A brief with a folder passes.

**Similar instances:** `grep -n "Scratch files go in" .claude/workflows/feature-pipeline.js` shows the workflow already names a folder for its other agents. Its two validators had none, and now do.
