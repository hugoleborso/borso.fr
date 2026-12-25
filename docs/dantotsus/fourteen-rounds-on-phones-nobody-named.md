---
date: 2026-12-25
introduced-at: conception
detected-at: review
severity: high
related-pr: '#558'
fix-commits: none (proposal under review)
eradication-level: 5
eradication-paths: [.claude/agents/visual-validator.md]
time-to-detect: days
tags: [meta, review, agents, cost, self-improvement-loop]
zone: .claude/agents/visual-validator.md
weak-point: prose-stands-in-for-a-check
recurs: [one-hundred-and-twenty-three-reports-for-one-rule, the-screen-sizes-that-never-held-the-next-one]
---

# Fourteen rounds on phones nobody named

Analysis. The operator has not chosen the fix yet.

## User impact

The session of PR #582 cost $844.69 (`get_session`, session still running), against a target of $150. It is the second one in a row, after $901.91 for PR #558.

| | Seen | Expected |
| --- | --- | --- |
| Validation reports of Pragma's three specs | 90 (28, 15 and 47) | one full run and a few rechecks for each |
| Visual rounds after the test data was fixed, from 24 December 05:06 | 14 | the end of the search |
| Failing rows in those rounds | 91, of which 48 name a screen smaller than 375 x 667 | none on a size nobody asked for |

The reports were counted with `git diff --diff-filter=A` on the merge. The 48 rows were matched by a pattern on the size they quote, so the number is close and not exact.

## Causal chain

- The checks ran 14 more rounds after PR #558's fix.
  - Why? Each round found new failures.
    - Why, with the data fixed? The data no longer moved, and the screens did. The rows name 320 x 568, 375 x 553, 568 x 320, then 732 to 738 px high.
      - Why did that fail the report? A defect seen is a FAIL, on any size the validator picks.
        - Why did each fix open the next? The fix wrote a rule for that height, and the spec gained it as a promise. Behaviour 33 of `screens-fit` now names nine heights. The next round checked each of them.

## Root cause of occurrence

*Thought fixing the test data bounds the search, actually the window is one more input the tester picks, and nothing names the smallest phone an application must hold.*

`docs/standards/05-frontend-architecture.md` says a screen fits "at 375 by 667 pixels and at 1280 by 720", and nothing on smaller ones. The validator's definition asks, on a scene, for "each height from 550 to 960 px in steps of 20".

## Detection failure causes

- **The previous entry:** its limit says "nothing has measured yet how many this leaves". This is that measure.
- **Hooks:** none reads the size a row was judged at.

## Countermeasure

None shipped. The choice is the operator's, because it decides which phones may show a defect.

- **A. The smallest phone is 375 x 667, held upright.** Nothing is checked below. A member with a smaller phone, or one held sideways, may meet a cut screen, and nobody is told before.
- **B. The smallest phone is 320 x 568, held upright.** Sideways is not checked. More screens need a layout of their own, and part of the 14 rounds stays.
- **C. As today.** Any size counts, and the search has no end.

A is recommended. It is the size the standard already names. Which phones members use was not measured.

## Eradication

**Type:** knowledge (level 5), until the choice is made. Then one line in the standard names the size, the validator's sweep starts there, and `screen-fits` already stays silent below 375 x 667.

**Reference:** none yet.

**Proof it can fail:** none yet.

**Limit:** the number of rounds stays without an upper bound.

**Similar instances:** PRs #552 and #557 took 18 rounds between them on the same question, as the validator's definition records.
