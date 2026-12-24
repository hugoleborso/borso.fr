---
date: 2026-12-24
introduced-at: conception
detected-at: local
severity: low
related-pr: none (the default of the harness)
fix-commits: [self]
eradication-level: 1
eradication-paths: [.claude/settings.json]
time-to-detect: unknown, the behaviour is the default of the harness
tags: [harness, claude-code, tooling, meta]
zone: .claude/settings.json
recurs: none (the merge guard entry is about a check found by a relative path)
---

# The shell that stayed in the last folder

## User impact

| | Seen | Expected |
| --- | --- | --- |
| Four reads of the PR #576 session | `No such file or directory`, on paths that exist | the files |
| Three calls of its sweep | the same | the files |

Each one was sent again, which costs a turn at the size of the whole session.

## Causal chain

- A relative path was read from the wrong folder.
  - Why? The shell was still in `apps/mois-des-darons`.
    - Why? An earlier call began with `cd`, and Claude Code carries the folder to the next call of the main session.
      - Why did the later calls ignore it? They were written from the repository root, as every path in the instructions is.

## Root cause of occurrence

*Thought each call starts at the root, actually only a subagent's does, and the
main session keeps the last `cd`.*

## Detection failure causes

- **The harness:** a call that moves the folder prints nothing about it.
- **Earlier sweeps:** a failed read is sent again within seconds, so nobody logged it.

## Countermeasure

A session can prefix each call with `cd` to the root. That is a habit to hold on
every call, so it fails on the one that forgets.

## Eradication

**Type:** structural impossibility (level 1). The setting makes each call start
from the project folder.

**Reference:** the commit adding this file.

```diff
+  "env": {
+    "CLAUDE_BASH_MAINTAIN_PROJECT_WORKING_DIR": "1"
+  },
```

**Proof it can fail:** in a scratch repository, a scripted model sent
`cd sub && pwd`, then `pwd`. Without the setting the second printed `sub`. With
it, the second printed the root (measured). A session already open keeps the
former behaviour.

**Similar instances:** `grep -n '"command"' .claude/settings.json` shows each hook
already named from `$CLAUDE_PROJECT_DIR`, since [`the-merge-guard-that-a-cd-switched-off`](./the-merge-guard-that-a-cd-switched-off.md).
