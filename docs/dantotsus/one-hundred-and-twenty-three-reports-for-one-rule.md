---
date: 2026-12-24
introduced-at: self-validation
detected-at: review
severity: medium
related-pr: '#558'
fix-commits: none (proposal under review)
eradication-level: 5
eradication-paths: [.claude/skills/visual-validation/SKILL.md, .claude/agents/visual-validator.md]
time-to-detect: days
tags: [meta, review, agents, cost, self-improvement-loop]
zone: .claude/agents/visual-validator.md
weak-point: prose-stands-in-for-a-check
recurs: [twelve-visual-runs-each-reopened-by-the-last-fix, nine-review-rounds-each-met-a-file-for-the-first-time]
---

# One hundred and twenty-three reports for one rule

**Status:** proposal. The operator chooses the eradication, because each option changes what may ship.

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

The options, for his choice.

| Option | What he sees | Cost |
| --- | --- | --- |
| Two checks per application, then ship. A defect found in the second check on data the spec names is fixed. The rest is listed in the pull request | Two or three lines of small known defects under a pull request | A rare long name can look bad in production until he asks for the fix |
| The first check fixes the data once, such as the longest name each field accepts. Later checks use that data and no other | No list. Fewer runs, with no upper limit | A defect outside that data ships unseen |
| As today | A screen that held against everything a tester tried | $900 on a change like this one |

The first is recommended, because it alone has an end.

## Eradication

**Type:** knowledge (level 5), until he chooses. The first option would be a level 2 check, a refusal of the third dispatch in `validation-runs-as-its-agent`, which already lists the reports of the folder.

**Reference:** none yet.

**Proof it can fail:** none yet.

**Similar instances:** `docs/dantotsus/twelve-visual-runs-each-reopened-by-the-last-fix.md` (12 runs on PR #493) and `docs/dantotsus/nine-review-rounds-each-met-a-file-for-the-first-time.md` (9 rounds on PR #193). PRs #552 and #557 took 18 rounds between them, as the validator's definition records.
