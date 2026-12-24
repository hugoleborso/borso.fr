---
date: 2026-12-24
introduced-at: self-validation
detected-at: review
severity: medium
related-pr: '#558'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/validation-runs-as-its-agent.core.ts, scripts/hooks/checks/validation-runs-as-its-agent.core.test.ts, .claude/agents/visual-validator.md]
time-to-detect: days
tags: [meta, review, agents, cost, self-improvement-loop]
zone: .claude/agents/visual-validator.md
weak-point: prose-stands-in-for-a-check
recurs: [twelve-visual-runs-each-reopened-by-the-last-fix, nine-review-rounds-each-met-a-file-for-the-first-time]
---

# One hundred and twenty-three reports for one rule

## User impact

The session of PR #558 cost $901.91 (`get_session`, read during this sweep, with the session still running), against a target of $150 per feature.

| | Seen | Expected |
| --- | --- | --- |
| Visual reports in the `screens-fit` folders | 63, of which 15 for Archipel, 14 for Talos and 13 for Pragma | one per application, then rechecks |
| Technical reports in the same folders | 60, of which 14 for Archipel | two per revision |

Both counts come from `ls docs/features/*/screens-fit/validation`.

## Causal chain

- Archipel was still failing at its fifteenth visual report.
  - Why? Thirteen of the fifteen found one to nine failures after the fixes of the one before.
    - Why new failures? 163 of the 256 failing rows of the visual reports are `D` rows, defects the validator saw that no spec line names (counted in the tables).
      - Why does each run find more? Each run tries harder data than the last. Archipel's went from group names of 24 letters W, to 150,000 generated names, to a title of nine emoji. Pragma's went from names of 60 characters to one of 120.
        - Why does that reopen the work? A `D` row fails the report, a failing report is never accepted, and a fix calls for a recheck. A revision after round 2 is a new round 1.

The recheck of PR #493's entry was in force. It bounds the rows of a run, never the number of runs, and never the data.

## Root cause of occurrence

*Thought the checks end when nothing is wrong any more, actually a tester who may choose any input always finds one more, so the end has to be a decision.*

The visual validator's definition holds both halves: "each one you see while proving the rows above gets its own row", and "it FAILs, even when no spec line names it". Neither says which data the application must hold.

## Detection failure causes

- **Hooks:** `validation-runs-as-its-agent` refuses a full second run, and counts nothing.
- **Cost:** it is read after the merge, by this sweep.
- **The operator:** he wrote nothing between 01:04 and 13:35 on 23 December, while most of the runs went by, and his standing order is never to block on him.

## Countermeasure

The operator chose on 2026-12-24, among three options, "Fix the test data once", and added « Je veux pas mettre des bugs en production ». So a defect is never listed and shipped, which rules out a cap on the number of checks.

- The first check of a feature writes a *Test data* section before it opens the application. It reads each bound from the code that enforces it and covers all the application accepts: the longest text of each field, in words, in one word and in wide capitals, and each list empty, at one and at its limit. The hard data comes in the first check instead of the fifteenth.
- Later checks use that data and try no other.
- A defect seen is still a FAIL, whatever data showed it.

## Eradication

**Type:** DevX check (level 2). `validation-runs-as-its-agent` refuses a recheck whose brief does not name the report holding the data.

**Reference:** the commit adding this file.

```diff
-  if (reportPath === undefined || rows !== 'all') return PASS;
+  if (rows !== 'all') return refuseOtherTestData(prompt, folder, world);
```

**Proof it can fail:** its test briefs a recheck without `test_data`, then with another report, into a folder whose first report holds the section. Both are refused, and the refusal prints the line to add.

**Limit:** the hook holds that the data is named, not that it is complete. The number of checks has no upper limit, and nothing has measured yet how many this leaves.

**Similar instances:** `docs/dantotsus/twelve-visual-runs-each-reopened-by-the-last-fix.md` (12 runs on PR #493) and `docs/dantotsus/nine-review-rounds-each-met-a-file-for-the-first-time.md` (9 rounds on PR #193). PRs #552 and #557 took 18 rounds between them, as the validator's definition records.
