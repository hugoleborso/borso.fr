---
date: <YYYY-MM-DD>                  # when the Dantotsu was written
introduced-at: <stage>              # conception | implementation | self-validation | code-review
detected-at: <layer>                # typing | linter | local | ci | review | qa | staging | production | operator-deploy
severity: <level>                   # low | medium | high
related-pr: '#<n>'                  # the PR where the defect first lived, or none (<reason>)
fix-commits: [<sha>, …]             # commits on main that moved the eradication; [self] = the commit adding this file; or none (<reason>)
eradication-kind: <kind>            # removed | structure | check | patch | detection | knowledge; the level is computed from it and the proof
eradication-paths: [<path>, …]      # the files the eradication lives in, or that are gone; every kind but knowledge needs one that is not markdown
time-to-detect: <minutes/hours/days>
tags: [<topic>, …]                  # reuse existing tags: cdk, cloudfront, s3, ci, pnpm, dsql, github-actions, …
zone: <path>                        # where the defect LIVED (not where the fix landed); must exist in the tree
weak-point: <id>                    # optional; an id from docs/quality/weak-points.md
recurs: [<earlier-slug>, …]         # the entry this repeats, or none (<why it is a different class>)
---

# <App or tool>: <what was measured> instead of <the standard>

## User impact

What the user saw against what they should have seen, with exact numbers
and who measured them.

| | Seen | Expected |
| --- | --- | --- |
| <moment> | <what the user saw> | <what they should have seen> |

## Causal chain

- <What the user saw, with its measure>
  - because <the state of the code that makes it happen, its value instead of the expected one>

    ```ts
    <the faulty line, as it was>
    ```

    - because <why it was written so, down to the false idea of its author>

**Trigger.** <The gestures, and the command that replays them.>

## Root cause of occurrence

*Thought <the belief>, actually <the fact>.* (<Man · Machine · Method · Material>)

<The source you read, linked, with the quoted passage.>

## Detection failure causes

- **<Layer>:** <the specific reason it missed the defect>

## Options

<What others ship for this problem, what you thought of, and leaving it as it
is. Each one was built and run on the defect and on harder cases.>

| Option | Seen at | Result |
| --- | --- | --- |
| <option> | [<who ships it>](<page read>) or ours | <what was measured, case by case> |

## Countermeasure

<The minimal change that repairs this occurrence, and how it was verified.>

## Eradication

<What is gone or refused, so that the next author with the same false idea cannot write the defect in any application.>

**Reference:** commit [`<sha>`](url), or "the commit adding this file" for `fix-commits: [self]`. Its pull request is the one `git log` names, never a number guessed before it opens.

```diff
- <removed>
+ <added>
```

<A `removed` entry ends on these two lines, any other kind on the table.>

**Gone:** <the exemption, copy, step or file that let the defect in>
**Search:** `<command>`, <what it prints, which shows no other copy is left>

| Way | Run | Result |
| --- | --- | --- |
| <the reported defect> | `<path from the root of the script that ran it, or of a test titled with the way>` | refused |
| <each way the dantotsu-reviewer returned, or that came back since> | `<command or test>` | passes |
