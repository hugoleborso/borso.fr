---
date: 2027-01-01
introduced-at: conception
detected-at: qa
severity: medium
related-pr: none (the workflow was pushed on the branch of the session that ran it, and the operator met it there)
fix-commits: [self]
eradication-kind: check
eradication-paths: [.claude/workflows/kaizen.js, .claude/workflows/feature-pipeline.js, scripts/workflow-judges.test.ts]
time-to-detect: hours
tags: [kaizen, workflow, review]
zone: .claude/workflows/kaizen.js
recurs: none (the earlier entry is a reminder that never fired, this one a judge whose word stopped the work)
---

# Kaizen: the challenge refused the facts three times and judged 0 causes instead of 1

## User impact

The operator asked for a strict challenge of his kaizens on 2026-12-30. He got
four remarks on dates and totals, and no cause.

| Moment | Seen | Expected |
| --- | --- | --- |
| Third review of the 503 of Pragma, 08:26 UTC | 11, then 8, then 4 remarks on facts. The run stops before the causes | The chain of causes, challenged « pourquoi ? » by « pourquoi ? » |

He answered « ça c'est des nitpicks sur des facts. C'est important mais non
bloquant. Moi je veux surtout un challenge de la chaîne causale ». The times and
the three counts were read on 2026-12-30 by the first author of this analysis.
The journal of that run stayed on another machine, so nobody can read them again.

## Causal chain

- The run stops at the station *Facts*, and *Causes* never starts.
  - because `passStation` leaves its loop by `PASS` alone, and the reviewer
    answers `REFUSED` three times.

    ```js
    if (review.verdict === 'PASS') return { isAccepted: true };
    ```

    - because its brief turns each broken rule into a refusal. This is the line
      of defect, line 117 of `kaizen.js` at `5e7d47dcb`:

      ```js
      `Judge it against the rules every station refuses and those of station ${index + 1}, strictly: one broken rule is REFUSED.`
      ```

      and because the file it judges may hold « no cause and no solution »
      (`stations.md`, line 18), so nothing there says which fact matters.

      - because its author believed that being strict means refusing every true
        remark.

**Trigger.** Run `kaizen.js` of `5e7d47dcb` with a reviewer that finds a wrong
figure each time. It stops on `Facts`, « refused three times », after six agents.

## Root cause of occurrence

*Thought being strict means refusing every true remark, facts first and causes
after, actually a true remark is always left to make, so a refusal is worth its
round only when something fails.* (Man)

On 2026-12-31, 21 challenges out of 21 found a broken checkpoint (counted in the
journal of the run `wf_4698f66e-8a5`). A piece that must carry none never passes.

The right rule was in front of the author. `dantotsu-reviewer.md`, line 11, says
« You are not a fact checker ». The first analysis read in the session that the
author opened it at 07:29 and wrote line 117 at 07:30. What weighed more is
inferred. The operator had written « très stricts » at 07:28, and line 17 of
`CLAUDE.md` says « A defect you see stops the line ». That line speaks of a
part that reaches production, and the author applied it to a remark on a draft.

## Detection failure causes

- **`scripts/kaizen-workflow.test.ts`:** its one refusal was « absence of a
  solution », a real fault of cause. It proved that a refusal sends the piece
  back, never that a wrong figure lets it through.
- **The schema of the reviewer's answer:** it offered `PASS` or `REFUSED`, with
  the rule broken and no field for what fails. A true and harmless remark had no
  other place.
- **The session that ran it:** it read the 11 first remarks at 07:56 and the run
  went on, because the operator had written « Laisse le tourner ».

## Options

Each version of `kaizen.js` was replayed with one checkpoint of 20 broken at a
time, by a judge that fills every field and shows no failing run.

| Option | Seen at | Result |
| --- | --- | --- |
| Take the facts out of what refuses | ours, `6d9507edc` | 18 checkpoints of 20 still set the piece aside |
| Ask the judge which solution changes | ours, `a120f471c` | 18 of 20. A zealous judge fills the field |
| No challenge can stop an analysis | ours, `8e97e77ce` | 4 of 20 at `fb37c15bb`, the tester's. 11 of 20 at `c9b5eacbf`, once a second challenge came |
| Mark each remark as blocking or not | [Conventional Comments](https://conventionalcomments.org/) | Not run. The judge picks the label as he picked `REFUSED` |
| A judge holds a piece back by a failing run alone | ours, this commit | 0 of 20 |

## Countermeasure

The facts became F1 and F2, which the next agent corrects on the way, and the
reviewer reads them with the chain they carry. `6d9507edc` did it, and this
commit keeps it.

## Eradication

A word of a judge no longer stops anything. In `kaizen.js`, a point sends a
built piece back only with `failingRuns`, each the command the judge ran on that
commit and what it printed. His other remarks come out beside the piece, in
`remarks`. `chainGrades` and `solutionThatChanges` are gone. `feature-pipeline.js`
follows the same rule. A finding on a `PASS` gets its fix, and can no longer end
the run on `needs-main-session` with no pull request.

`scripts/workflow-judges.test.ts` replays every workflow of the folder with
judges that say everything and show no failing run. It tries each choice their
schema allows and each word the script compares. A workflow that then ends
otherwise is refused, so a field nobody reads does not pass.

What it leaves: a judge can paste a command that shows nothing. Its author runs
it before he repairs, and answers in `disagreements`.

**Reference:** the commit adding this file.

```diff
-    broken = [
-      ...listBroken(verdict.checkpoints, TEST),
-      ...(secondReview ? listRefused(secondReview) : []),
-    ];
+    broken = judged.filter(isShownByARun);
```

| Way | Run | Result |
| --- | --- | --- |
| one broken rule is REFUSED | `scripts/workflow-judges.test.ts` | refused |
| a change field the judge fills and the script never reads | `scripts/workflow-judges.test.ts` | refused |
| a change field whose filling is enough to refuse | `scripts/workflow-judges.test.ts` | refused |
| a judge that answers isSound: false | `scripts/workflow-judges.test.ts` | refused |
| a verdict that is a free word | `scripts/workflow-judges.test.ts` | refused |
| a list of remarks that must be empty | `scripts/workflow-judges.test.ts` | refused |
