---
description: Run the saved `feature-pipeline` workflow, which drives a ratified feature spec from plan → opened PR (`/specification` stays in chat; this command starts once the go is given and its ADRs are committed).
argument-hint: docs/features/<app>/<slug>/spec/spec.md
---

Run the saved workflow named `feature-pipeline` with the spec path `$ARGUMENTS`
as its `args`. The script is
[`.claude/workflows/feature-pipeline.js`](../workflows/feature-pipeline.js). It
holds the stages, every brief, the model and isolation of each agent, the two
validation runs at most and the exit outcomes. Do not rewrite it, and do not
generate another script from this page.

To pass what the operator said beyond the spec, give `args` as
`{ specPath, goal, directives }`. `goal` is his ask in his words, and
`directives` is what he said since, in order. Every brief carries both.

## Before the run

The workflow invokes no `/specification`, which needs the operator and stays in
chat. Confirm:

- `docs/features/<app>/<slug>/spec/spec.md` exists, every perspective
  checkbox is ticked, the *Q.O.D.* table is filled, and the operator ratified
  it. Its *Needs from the operator* are proven, its *Success* query has
  its baseline and its *Go* is dated.
- Every row of the spec's *Architectural choices*, which the go ratified, has its
  ADR, written from `scripts/adr.sh new <slug>`, committed under `docs/adr/` and
  named in that section.
- The branch the workflow pushes to is checked out, and its working tree is
  clean.

If one is missing, do not run it. After the go nobody asks the operator, so
a gap in the spec becomes a decision taken without him (see
[ADR-2026-06-05T2337](../../docs/adr/2026-06-05T2337-dynamic-workflows-for-orchestration.md)).
The script's first agent checks the same and stops the run when one fails.

## After the run

The workflow returns one outcome. Act on it. None of them goes to the operator,
because he gave the go and left. CLAUDE.md's *The go is the last thing you ask*
says how to decide and the two cases that bring him back.

| Outcome | What the main session does |
| --- | --- |
| `pr-opened` (`url`) | Subscribe to the pull request, then run `/check-feature-success`. The last agent writes no run record, so nothing is left to commit. |
| `spec-not-ready` (`reason`) | The spec phase is not finished. Finish it with `/specification`. |
| `needs-decision` (`question`, `options`) | Decide, write the row under *Decided after the go*, and run the workflow again with the decision appended to `directives`. |
| `needs-adr` (`trigger`) | An implementer met a new service, a new secret, a new obligation to a third party or a column such a service drives. A library never stops a run. Decide, write the ADR from `scripts/adr.sh new <slug>`, commit it, add the row under *Decided after the go*, and run the workflow again. |
| `needs-main-session` (`report`) | Blocking findings remain after the second run of a validator, or an agent could not go on. Read the report, write down and test the premise the failed fixes share, fix, and run the validator again on what changed. |
| `spec-thin-on-tech-surface` | The spec is too thin to plan from. Close each gap from the code, the mockup and the standards, write it under *Decided after the go*, then run the workflow again. |

A second run resumes from `state.json` in the run folder, as long as `main`
does not hold that file as it is. It starts at the stage the last finished
agent recorded.

## Verdict front matter

Each agent of the run writes a verdict file under
`docs/features/<app>/<slug>/runs/<run-id>/agents/`, and the skills that are
piloted by the workflow write the same block. It is the record for whoever
reads the run. The script stops on no field of it. What stops a run is the
`failingRuns` an agent returns, each a command with what it printed, or an
agent that returns nothing. `next` then picks the outcome. A question, a plan
flaw or a spec gap shows there the two lines that disagree.

```yaml
---
status: done | question | blocked | failed
summary: <one sentence>
artifacts:
  - <relative path of a file produced or modified>
next: # optional
  kind: validate | answer-needed | replan | escalate
  # answer-needed adds question and options, replan adds scope, escalate adds reason
---
```

What a run looks like while it runs is in the operator runbook,
[`docs/knowledge/dynamic-workflow-feature-pipeline.md`](../../docs/knowledge/dynamic-workflow-feature-pipeline.md).
