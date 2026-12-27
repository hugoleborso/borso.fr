---
date: 2026-12-25
introduced-at: implementation
detected-at: local
severity: low
related-pr: '#495'
fix-commits: [self]
eradication-level: 1
eradication-paths: [.claude/workflows/feature-pipeline.js]
time-to-detect: days
tags: [agents, workflow, validators, meta]
zone: .claude/workflows/feature-pipeline.js
recurs: [the-brief-that-named-two-branches]
---

# The brief that pointed at nothing

## User impact

A run of `/feature-pipeline` built the boards of PR #579, the second one recorded after PR #568's. The operator saw nothing.

| Brief | Seen | Expected |
| --- | --- | --- |
| Start agent | asked whether the spec has a section « What the user sees / does », which the spec template does not have | a question the spec can answer |
| Recorder of a technical review | « at the report_path above », with no path in the brief | the path |
| Each of the eight slices | tests with no coverage and no mutation | the gates that would refuse the work |

The start agent answered right by guessing. The recorder searched every worktree for the report. The slices' two unreachable branches refused the push after the eighth, and ended the run. The first review found 96 mutants alive, after a run of about 17 minutes (log, 05:19 and 05:44).

## Causal chain

- Three briefs asked for something their reader did not have.
  - Why? The script was written by hand from the contract, and each of its sentences reads right beside the code that holds the missing value.
    - The recorder's sentence was copied from the validator's brief, where the path is.

      ```js
      let found = `the report is in the validator's worktree, …, at the report_path above.`; // ❌ another agent's brief
      ```

    - The slices' test command came from before the pre-push measured coverage, and PR #576 added the mutation run to `/technical-validation`, which a session reads and the script does not.

## Root cause of occurrence

*Thought the briefs of one script share what the script knows, actually each agent reads its own prompt and nothing else.* (Method)

## Detection failure causes

- **Tests:** `scripts/feature-pipeline-workflow.test.ts` checked the validator's brief for the path, and never the recorder's.
- **Sweep of PR #576:** it looked for the rule in the skills, and not in the workflow that replaces them.

## Countermeasure

The start agent is asked whether the spec shows a user something on a screen.

## Eradication

**Type:** structural impossibility (level 1) for the path. One constant writes it in both briefs. Each slice now runs its changed tests with coverage, then `scripts/mutate-changed.sh` from the commit it started on, so a gap is met by the agent that wrote it. The mutation run has since moved out of the slices, into one step of the script before the first review, because a slice ran it again over files a later slice changed. The review still meets no surviving mutant. What is lost is that the agent that wrote the test kills its mutants.

**Reference:** the commit adding this file.

```diff
-  let found = `… names, at the report_path above. …`;
+  let found = `… names, at ${technicalReport}. …`;
```

**Proof it can fail:** `tells the recorder where the technical report is, and each slice to meet the gates` is red on the previous script.

**Similar instances:** `grep -n "above" .claude/workflows/*.js` finds no other brief that points outside itself.
