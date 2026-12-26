---
description: Run the saved `feature-pipeline` workflow, which drives a ratified feature spec from plan → opened PR (`/specification` and the ADRs stay in chat; this command starts when those are done).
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

The workflow invokes no `/specification` and writes no ADR. Both need the
operator and stay in chat. Confirm:

- `docs/features/<app>/<slug>/spec/spec.md` exists, every perspective
  checkbox is ticked, the *Q.O.D.* table is filled, and the operator ratified
  it.
- Every ADR-trigger candidate from the spec has been ratified by the operator
  and written from `scripts/adr.sh new <slug>`, and the ADRs are committed
  under `docs/adr/` and named in the spec's *Architectural choices* section.
- The branch the workflow pushes to is checked out, and its working tree is
  clean.

If one is missing, do not run it. The runtime cannot pause for the operator,
so it would decide in his place (see
[ADR-2026-06-05T2337](../../docs/adr/2026-06-05T2337-dynamic-workflows-for-orchestration.md)).
The script's first agent checks the same and stops the run when one fails.

## After the run

The workflow returns one outcome. Act on it:

| Outcome | What the main session does |
| --- | --- |
| `pr-opened` (`url`) | Give the operator the URL. The last agent writes no run record, so nothing is left to commit. |
| `needs-human-input` (`question`, `options`) | Ask the operator that question, then run the workflow again with his answer appended to `directives`. |
| `needs-human-adr-ratification` (`trigger`) | Have the operator ratify the decision, write the ADR from `scripts/adr.sh new <slug>`, commit it, and run the workflow again. |
| `needs-operator` (`report`) | Blocking findings remain after the second run of a validator, or an agent could not go on. Give the operator the report path and its findings. He decides each one. |
| `spec-thin-on-tech-surface` | The spec is too thin to plan from. Deepen it with `/specification`, then run the workflow again. |

A second run resumes from `state.json` in the run folder, as long as `main`
does not hold that file as it is. It starts at the stage the last finished
agent recorded.

## Verdict front matter

Each agent of the run writes a verdict file under
`docs/features/<app>/<slug>/runs/<run-id>/agents/`, and the skills that are
piloted by the workflow write the same block. The script reads these fields
and nothing else of an agent's work. An agent that returns none counts as
`blocked` with `next.kind: escalate`.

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
