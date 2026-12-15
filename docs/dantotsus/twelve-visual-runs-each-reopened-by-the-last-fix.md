---
date: 2026-12-15
introduced-at: self-validation
detected-at: review
severity: medium
related-pr: '#493'
fix-commits: [self]
eradication-level: 2
eradication-paths: [scripts/hooks/checks/validation-runs-as-its-agent.core.ts, scripts/hooks/checks/validation-runs-as-its-agent.core.test.ts, scripts/hooks/hook-events.ts]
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

The operator chose on 2026-12-15, in his words, "rows that failed and what
could have been affected by the change. Never ask me".

The first visual run of a feature walks the whole spec. Every later run is a
recheck. Its brief carries `rows_to_check`, which lists each FAIL and
UNVERIFIABLE row of the latest report in the feature's `validation/` folder,
plus each spec row whose screen or behaviour the diff since that report
touched. The main session derives the list and never asks the operator.
`/visual-validation`, its brief template and the `visual-validator` agent say
so, and the validator names the report it continues.

## Eradication

Level 2, DevX check. `validation-runs-as-its-agent`, registered for
`PreToolUse` in `scripts/hooks/hook-events.ts`, already read every `Agent` and
`Task` brief. It now also reads one whose `subagent_type` is
`visual-validator`. It lists `visual-validation-*.md` in the folder of the
brief's `report_path`. When one exists and `rows_to_check` is `all` or
missing, it refuses the call and says to brief the failed rows plus the rows
the change could affect, without asking the operator. A first run, with no
report in the folder, passes. The technical review rounds of the same PR are
outside this check, because the operator's choice covered the visual runs.

**Proof it can fail** (measured, the real `scripts/hooks/hook.ts` fed with
`KAIZEN_LOG_REFUSALS=0`):

| Brief | Folder | Exit |
| --- | --- | --- |
| `rows_to_check: all` | `docs/features/borso-fr/12-travaux/validation`, holding 2 reports | 2, refused with the two lines its test pins |
| no `rows_to_check` | the same folder | 2, refused |
| `rows_to_check: 03, 07, 12` | the same folder | 0 |
| `rows_to_check: all` | `docs/features/meta/lessons-from-pr-493/validation`, holding no visual report | 0 |
