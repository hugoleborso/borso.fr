---
date: 2027-01-01
introduced-at: conception
detected-at: qa
severity: medium
related-pr: none (the workflow was pushed on the branch of the session that ran it, and the operator met it there)
fix-commits: [self]
eradication-kind: check
eradication-paths: [.claude/workflows/kaizen.js, .claude/workflows/feature-pipeline.js, scripts/workflow-judges.test.ts, scripts/workflow-judges-fixture/kaizen-of-5e7d47dcb.js.txt, scripts/kaizen/kaizen-page.core.ts]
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

    and because `STATION` puts *Facts* before *Causes*, so a refusal of the
    first keeps the second from starting.

    - because the brief of the reviewer turns each broken rule into a refusal.
      This is the line of defect, line 117 of `kaizen.js` at `5e7d47dcb`:

      ```js
      `Judge it against the rules every station refuses and those of station ${index + 1}, strictly: one broken rule is REFUSED.`
      ```

      and because the file he judges holds « no cause and no solution »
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

The message of `5e7d47dcb` says what he wanted to stop. « a cause that was the
absence of a fix, or a correction that hid the alert, reached the page ». He
counted what a wrong piece costs when it passes, and not what a true remark costs
when it stops the work (inferred).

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
| A judge holds a piece back by a failing run alone, a worker by his status | ours, `30c7e9f28` | 0 of 20. Five new forms of the defect passed the test, such as a judge with `status: 'failed'` |
| Draw each field of the judges at random | ours, a prototype on `30c7e9f28` | 4 of the 5 forms refused. A judge with a status still passed for a worker |
| One `judge` function every workflow shares | [Claude Code](https://code.claude.com/docs/en/workflows), « No module loading » | Not run. A script imports nothing, so each file would hold a copy |
| No agent, judge or worker, stops a workflow without a failing run | ours, `01446d998` | 0 of 20, and the 5 forms refused. 11 later ones passed the test, the original file unchanged among them, because it compared the word of the end alone |
| The same rule, and the test compares the agents that start too | ours, this commit | 0 of 20, and the 11 forms refused |

## Countermeasure

The facts became F1 and F2, which the next agent corrects on the way, and the
reviewer reads them with the chain they carry. `6d9507edc` did it, and this
commit keeps it.

## Eradication

Nothing an agent says stops a workflow any more, whether he judges or builds.
`failingRuns` is the one field the scripts stop on, each entry a command with
what it printed. One whose command or output is empty counts for nothing. The fields that let a word stop the work are gone from the
schemas. They were `status` and `blockedBy`, then `solutionThatChanges`. A reviewer
who asks for another plan, or finds a gap in the spec, shows the two lines that
disagree. A crashed validator is the `ls` that finds no report.

`scripts/workflow-judges.test.ts` runs every workflow Claude Code loads from the
repository, in any application. Its agents draw each field of their schema, the
optional ones included, from the words and the numbers the script holds, and
never show a failing run that holds both its command and its output. It refuses a
workflow whose end changes, that starts an agent more or fewer times from one
answer to the next, that throws, that starts no agent, or that ends without an
`outcome`. The test no longer guesses who is a judge, because the rule is the same
for everyone.

The version at `01446d998` compared the word of the end alone. It let through the
very `kaizen.js` that stopped on 2026-12-30. That file asks for a `slug` the test
did not give, so no agent started, and one constant end passed. The file is now a
planted case, kept whole in `scripts/workflow-judges-fixture/`.

In `feature-pipeline.js`, the word FAIL with no failing run still started a second
review, three in all. It now gets its fix, then the one review of what changed,
two in all.

What the second challenge still contests reaches the operator by itself.
`kaizen-page.ts build` reads it in the journal Claude Code writes for each run,
and prints it under the root. When it finds no review of a piece, the page says so.

What it leaves. An agent can paste a command that shows nothing. Its author runs
it before he repairs, and answers in `disagreements`. A script a session writes
for one run, outside the repository, is not read by the test. Nor does the test read
a prompt, so a next agent told « build nothing » on a refusal passes. It tries an
argument it does not know as `true`, never as a word such as `strict`. It answers
`ready` for a workflow called by another one. It compares the agents of
`feature-pipeline.js` from the plan on, and only the end of a resumed run.

**Reference:** the commit rewriting this file.

```diff
-    if (built === null || built.status === 'blocked') {
-      return { reason: built ? built.blockedBy : DIED, broken, disagreements };
-    }
+    if (built === null || isStopped(built)) return { ...setAside(built), broken, disagreements };
```

Claude Code 2.1.358 was asked which workflows it loads from six planted files. It took
the `.js` files directly under `.claude/workflows/`, at the root and in
`apps/talos`, and neither a nested folder nor `.mjs`, `.cjs` or `.ts`. The same
reading showed a second defect. From 16 February 2027 an agent in auto mode whose
schema is over 4,096 characters, descriptions aside, answers `null`, and the one of the challenger held 6,297. It
now holds 3,835, and the test refuses a longer one.

| Way | Run | Result |
| --- | --- | --- |
| one broken rule is REFUSED | `scripts/workflow-judges.test.ts` | refused |
| a change field the judge fills and the script never reads | `scripts/workflow-judges.test.ts` | refused |
| a change field whose filling is enough to refuse | `scripts/workflow-judges.test.ts` | refused |
| a judge that answers isSound: false | `scripts/workflow-judges.test.ts` | refused |
| a verdict that is a free word | `scripts/workflow-judges.test.ts` | refused |
| a list of remarks that must be empty | `scripts/workflow-judges.test.ts` | refused |
| a blocking label beside the verdict | `scripts/workflow-judges.test.ts` | refused |
| a score under a threshold | `scripts/workflow-judges.test.ts` | refused |
| a number of remarks | `scripts/workflow-judges.test.ts` | refused |
| an optional list of refusals | `scripts/workflow-judges.test.ts` | refused |
| a judge whose status is failed or blocked | `scripts/workflow-judges.test.ts` | refused |
| a free word read with startsWith | `scripts/workflow-judges.test.ts` | refused |
| an answer in text read with a pattern | `scripts/workflow-judges.test.ts` | refused |
| seven checkpoints that must all hold | `scripts/workflow-judges.test.ts` | refused |
| an error thrown on a refusal | `scripts/workflow-judges.test.ts` | refused |
| a refused piece left out of the list it returns | `scripts/workflow-judges.test.ts` | refused |
| a judge asked again until it accepts | `scripts/workflow-judges.test.ts` | refused |
| the file that stopped on 30 December, byte for byte | `scripts/workflow-judges.test.ts` | refused |
| a judge behind args.slug | `scripts/workflow-judges.test.ts` | refused |
| a judge behind an argument read with a default | `scripts/workflow-judges.test.ts` | refused |
| a judge called through pipeline() | `scripts/workflow-judges.test.ts` | refused |
| a judge with no label called through pipeline() | `scripts/workflow-judges.test.ts` | refused |
| facts sent back three times on a remark, then the causes | `scripts/workflow-judges.test.ts` | refused |
| a refusal that skips the causes and says so beside the same outcome | `scripts/workflow-judges.test.ts` | refused |
| a refusal that skips the next challenge under the same end | `scripts/workflow-judges.test.ts` | refused |
| an end under another name than outcome | `scripts/workflow-judges.test.ts` | refused |
| remarks renamed failingRuns, with no command and no output | `scripts/workflow-judges.test.ts` | refused |
| a failing run whose output may be empty | `scripts/workflow-judges.test.ts` | refused |
| a failing run whose command may be empty | `scripts/workflow-judges.test.ts` | refused |
| a refusal that counts only when args asks for strictness | `scripts/workflow-judges.test.ts` | refused |
| a next agent told to build nothing when the judge refuses | the same test, on a planted `audit.js` | passes |
| the verdict written beside the same outcome, or inside a piece | the same test, on a planted `audit.js` | passes |
| a stop on the outcome of a child workflow | the same test, on a planted `audit.js` | passes |
| strictness asked by a word in args | the same test, on a planted `audit.js` | passes |
| a last review skipped on a word, on a resumed run alone | the same test, on `feature-pipeline.js` | passes |
| a script a session writes for one run, outside the repository | `git ls-files`, which does not list it | passes |
