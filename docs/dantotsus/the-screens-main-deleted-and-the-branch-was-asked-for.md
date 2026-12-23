---
date: 2026-12-23
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#516'
fix-commits: [self]
eradication-level: 1
eradication-paths: [scripts/hooks/checks/screens-shown.core.ts]
time-to-detect: 6 days
tags: [harness, hooks, agents, screenshots, git]
zone: scripts/hooks/checks/screens-shown.core.ts
recurs: none (a-screen-pushed-without-its-picture missed a changed screen, and this one invented one)
---

# The screens main deleted and the branch was asked for

## User impact

After the merge of PR #562 the session pushed one documentation file, and the
Stop hook held its reply to ask for new screenshots. The operator got a second
message explaining why there were none.

| | Seen | Expected |
| --- | --- | --- |
| 2026-12-23 08:12:38 UTC | "This turn pushed a change to a screen and posted no new screenshot" | The turn ends |

## Causal chain

- The hook blocked the end of the turn.
  - It compared the last two positions of the branch, and that range held the merge of `main`.
    - PR #563 had deleted four Archipel components in it, such as `ConfirmEmailPanel.tsx`.
      - `(onMain === null || after !== onMain)` counts a file `main` does not hold as a change of the branch.

## Root cause of occurrence

*Thought a file missing from `main` is a screen the branch made, actually it is
also a screen `main` deleted.*

The line already read both sides. For a new screen, `after !== onMain` compares
a text with `null` and is true. So the first half added only the wrong case.

## Detection failure causes

- **Tests:** the case "a screen the branch deleted" was written with a `main` that does not hold the file, which is the state after `main` deleted it. The test asserted the defect.

## Countermeasure

The half that added the wrong case is deleted, and the test's `main` now holds
the screen the branch deletes.

## Eradication

**Type:** structural impossibility (level 1)

**Reference:** the commit adding this file.

```diff
-      return (onMain === null || after !== onMain) && !isCommentOnlyEdit(path, before, after);
+      return after !== onMain && !isCommentOnlyEdit(path, before, after);
```

**Proof it can fail:** with the old line, `lets a push end whose screen change
only came from merging main` fails on the deleted file.

**Similar instances:** `grep -rn "'origin/main'" scripts/hooks --include=*.ts`
lists the hooks that compare with `main`. No other one reads a missing file as a
change.
