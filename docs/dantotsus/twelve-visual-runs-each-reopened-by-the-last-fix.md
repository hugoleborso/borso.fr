---
date: 2026-12-15
introduced-at: self-validation
detected-at: review
severity: medium
related-pr: '#493'
fix-commits: [self]
eradication-level: 5
eradication-paths: [docs/dantotsus/twelve-visual-runs-each-reopened-by-the-last-fix.md]
time-to-detect: days
tags: [meta, review, agents, cost, self-improvement-loop]
zone: .claude/skills/visual-validation/SKILL.md
weak-point: prose-stands-in-for-a-check
recurs: [nine-review-rounds-each-met-a-file-for-the-first-time]
---

# Twelve visual runs, each reopened by the last fix

## User impact

The operator paid $498.09 for PR #493, against a $150 target per feature
(`get_session`, measured; `docs/quality/feature-cost.md`). The flow promises
one visual validation at the end and at most two technical rounds. The branch
holds 12 visual reports, 11 of them FAIL, and 12 technical reports.

| | Seen | Expected |
| --- | --- | --- |
| Visual validation | 12 full runs between 2026-12-11 23:53 and 2026-12-15 10:50; FAIL rows per run 8, 4, 2, 3, 6, 2, 1, 0, 1, 1, 1, 1 | one run at the end |
| Technical review | 12 reports; three revisions each restarted at round 1 | two rounds per revision |
| Spec rows each visual run walked | 66, growing to 91 | the spec's rows, once |

## Causal chain

- Each run walked every spec row and drove the app by hand.
  - After a FAIL, a fix agent fixed the failed rows, and the main session
    dispatched a new full run to confirm them.
    - The new run re-checked 70 to 90 rows to confirm one to six, and often
      found a new failure the fix or the run's own setup had introduced
      (rows 08, 99 and 113 of the PR body; friction lines L51, L99).
      - The limits live only in prose. `CLAUDE.md` says the visual run
        happens "once, at the end". `/technical-validation` says "There is no
        round 3" and lets a revision start a new round 1. Nothing counts
        reports in the feature's `validation/` folder. (Method)
  - Half the runs' time went to reaching states the dev server could not
    reach on its own, see
    [the-dev-server-ran-no-schedule](./the-dev-server-ran-no-schedule.md).

## Root cause of occurrence

*Thought a full validation run is the way to confirm a fix. Actually a full
run re-reads every row to confirm a few, and its fresh setup finds new
failures, so the loop has no fixed point. The only bound is a sentence.*
(Method)

The same cause, a round limit held only by prose, led to nine rounds on
PR #193 ([nine-review-rounds-each-met-a-file-for-the-first-time](./nine-review-rounds-each-met-a-file-for-the-first-time.md)).
That entry's eradication is level 5.

## Detection failure causes

- **No counter:** no hook reads how many reports the feature already has.
- **Autonomy:** the overnight runs between 23:53 and 07:00 had no reader, and
  the session's own instruction is never to block on the operator.
- **Cost is read after the merge:** `cost.md` is written by this sweep.

## Countermeasure

None in code yet. This entry is in analysis mode, because the mechanism
changes what a session waits for, which is the operator's call
(`/after-task-kaizen`, *A mechanism that changes how the operator works*).

## Eradication

**Type:** knowledge (level 5), pending the operator's choice below.

The options, as he would see them day to day:

1. **A re-check covers only the rows that failed (recommended).** After a
   fix, the next visual run is briefed with the FAIL rows of the last report
   and checks only those. A hook refuses a full run when a report of the same
   revision exists. The one full run stays at the end. Sessions stop
   re-walking 80 rows to confirm one.
2. **Two full runs, then ask.** A hook refuses a third visual or technical
   run per revision. The session stops and asks him whether to continue, so
   an overnight run can end in a question waiting for him in the morning.
3. **Keep the prose.** Sessions keep looping as on this PR.

Whichever he picks ships as a PreToolUse check on `Agent` calls whose
`subagent_type` is `visual-validator` or `technical-validator`, counting the
reports under the brief's `validation/` folder.
