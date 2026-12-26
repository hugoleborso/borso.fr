---
date: 2026-12-26
introduced-at: conception
detected-at: review
severity: medium
related-pr: '#588'
fix-commits: [self]
eradication-level: 1
eradication-paths: [.claude/workflows/feature-pipeline.js, scripts/feature-pipeline-workflow.test.ts]
time-to-detect: 30 minutes
tags: [feature-pipeline, workflow, validation, pull-request, agents]
zone: .claude/workflows/feature-pipeline.js
recurs: none (plan-open-question-leaked-to-validator-fail is a question a plan left open; here every question had its answer in a commit, and the pipeline still printed it)
---

# The pull request that asked what a commit had already answered

## User impact

| | Seen | Expected |
| --- | --- | --- |
| PR #588 as the pipeline opened it, 04:32 UTC | A draft whose body carried 15 lines to read: four non-blocking findings of the technical review, three UNVERIFIABLE rows and eight questions (counted in the run's `state.json`) | A pull request ready for review, with the one row no run can observe before a preview exists |
| Seven of those lines | Rows 28 and 34 and five questions of visual run 1, each dismissed with its reason in commit `39e90c732`, 20 minutes earlier | Absent. The commit had closed them |
| Findings A35, B03, B04 and B05 | Printed as known and unfixed | Fixed, or dismissed with a reason, before the pull request opened |

The main session then spent a fix round and a body rewrite on a pull request the
operator could already see.

## Causal chain

- The body listed questions the branch had answered, and findings nobody had taken.
  - The ship brief printed every line of one `disclosures` list.
    - `validate()` ran `disclosures.push(...last.disclosures)` after each run, so run 1's lines stayed after the fix round that closed them.
    - The record brief asked for "each UNVERIFIABLE row and each non-blocking finding" in that one list, so a finding to fix and a row nobody can check had the same fate.
  - The technical review answered PASS with four non-blocking findings, and no fix round ran.
    - `if (runs === 1 && last.verdict !== 'FAIL') break;` started a fix round on a FAIL only.
  - The pull request opened as a draft.
    - `isDraft` was true on any `PASS_EXCEPT_UNVERIFIABLE`, and row 28 asks what a preview answers, which no run can see before the pull request exists.

## Root cause of occurrence

*Thought a line a validator wrote stays true until the pull request opens, actually the fix round between two runs exists to make it false.*

The pipeline kept one growing list for two different things. An UNVERIFIABLE row
is a fact about the last run. A finding or a question is work, and CLAUDE.md
already says what happens to it: "Triage every finding skeptically. Fix it,
dismiss it with a concrete reason, or ask."

## Detection failure causes

- **Workflow test:** `scripts/feature-pipeline-workflow.test.ts` asserted that the lines of both runs reached the ship brief, so it pinned the defect.
- **Ship agent:** it places what the brief hands it and has no way to know a commit answered a line.
- **Main session:** it read the body only after the pull request was open.

## Countermeasure

Each review's state now holds its own `disclosures` and `findings`, written by
the record of its last run, so a second run replaces the first one's lines. A
PASS that leaves a finding starts the fix round and the second run. Findings of
the second run get one closing fix round, and only a product call none of the
spec, the plan and the gates decides leaves the pipeline as a question. The ship
brief carries UNVERIFIABLE rows of the last runs only, and the draft branch is
gone.

Verified by `pnpm exec vitest run scripts/feature-pipeline-workflow`, 26 tests
passed (measured).

## Eradication

**Type:** structural impossibility (level 1). No list survives a run, so an
answered line has nowhere to stay.

**Reference:** the commit adding this file.

```diff
- disclosures.push(...last.disclosures);
- if (runs === 1 && last.verdict !== 'FAIL') break;
+ if (runs === 1 && !hasOpenWork(last)) break;
+ const disclosures = [...(reviews.technical.disclosures || []), ...(reviews.visual.disclosures || [])];
```

**Proof it can fail:** with the old `break` planted, the test "runs a fix round
and a second run on a PASS that leaves a finding, and keeps it out of the body"
fails on `expected [ …(4) ] to deeply equal [ …(7) ]`, 1 failed and 25 passed
(measured). Restored, 26 pass.

**Similar instances:** `grep -n "push(" .claude/workflows/*.js` finds nothing,
so no list grows across runs any more. The main session's own
`/technical-validation` and `/visual-validation` already triage each finding by
hand.
