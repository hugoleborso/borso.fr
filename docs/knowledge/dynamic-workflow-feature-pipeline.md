---
summary: 'The operator runbook for the `/feature-pipeline` Dynamic Workflow.'
triggers:
  paths:
    - '.claude/workflows/**'
    - '.claude/commands/feature-pipeline.md'
---

# Running the feature-pipeline Dynamic Workflow

Operator runbook for `/feature-pipeline`, the Claude Code Dynamic Workflow
that drives a ratified feature spec from its plan to an opened pull request.
The substrate choice is in
[ADR-2026-06-05T2337](../adr/2026-06-05T2337-dynamic-workflows-for-orchestration.md).
The script is
[`.claude/workflows/feature-pipeline.js`](../../.claude/workflows/feature-pipeline.js),
and [`.claude/workflows/README.md`](../../.claude/workflows/README.md) says
how it is built. The ADR planned to save the script a first run generated.
Nobody did, so the script was written by hand from the contract on
2026-12-13.

## Launch

```text
> /feature-pipeline docs/features/<app>/<slug>/spec/spec.md
```

The command runs the saved workflow with the spec path. Nothing is generated.

## Before you run

- The spec is ratified and every perspective checkbox is ticked.
- The ADRs are ratified, committed under `docs/adr/` and named in the spec.
- The branch is checked out and its working tree is clean. The workflow
  pushes to it.
- Workflows are enabled in `/config`, or in the admin settings of the
  organisation.

If one is missing, do not launch. A workflow cannot pause for an answer. The
first agent of the script checks the same and stops the run.

## What you see while it runs

- The session stays responsive. The runtime executes the script apart from
  the chat.
- `/workflows` opens the progress view: each phase with its agents, their
  token usage and their elapsed time. Enter opens one agent's prompt, tool
  calls and result.
- A shell command or an MCP tool outside the allowlist still prompts
  mid-run, so add them first when stepping away.

## Outcomes

The workflow returns one outcome, and
[`.claude/commands/feature-pipeline.md`](../../.claude/commands/feature-pipeline.md)
says what the main session does with each.

- `pr-opened`. The pull request is ready for review, and its body carries
  only the UNVERIFIABLE rows of each validator's last run. A fix round has
  closed every finding and question before it opens.
- `needs-human-input`. An agent met a product call, or the spec is not ready.
- `needs-human-adr-ratification`. An implementer met a decision reserved for
  the operator. Its trigger is in `state.json` as `pendingAdr`.
- `spec-thin-on-tech-surface`. `/technical-conception` could not plan from
  the spec.
- `needs-operator`. Blocking findings remain after the second run of a
  validator, a push was refused, or an agent returned nothing.

## Recovery

- The run record is under `docs/features/<app>/<slug>/runs/<run-id>/`. Each
  agent that commits appends a line to `journal.md.jsonl` and writes its
  verdict under `agents/`. The agent that opens the pull request writes none.
- The agents commit in their own worktrees, and the `integrate` agent brings
  the branch onto their commits before each validator, before the pull
  request and before an exit. Commits of an agent that died before the next
  `integrate` stay on its worktree branch, which `git worktree list` names.
- In the same session, the runtime resumes a run from its cache. In a new
  session, launch again: the first agent reads `state.json` and the script
  starts at the stage it records.

## Cost and caps

- A workflow counts toward the plan's usage like any session.
- The runtime caps a run at 1000 agents. This script runs its agents one at a
  time.
- Run it on a small feature first to see what it costs.

## Which hooks read a workflow's agents

Settled by the run that built PR #579 on 2026-12-24, whose record is in
`docs/features/mois-des-darons/custom-boards/runs/`. The agents with no
`isolation`, such as `start` and `integrate`, ran in the shared checkout, so
`agent-runs-in-worktree` does not refuse an `agent()` call of a workflow. The
hooks on Bash do read those agents: `no-broad-kill` refused a command of
`implementation-05` and logged it. So a rule on how an agent is dispatched
belongs in the script itself, because no hook reads the dispatch.

## See also

- [ADR-2026-06-05T2337](../adr/2026-06-05T2337-dynamic-workflows-for-orchestration.md)
- [`docs/knowledge/orchestrator-dispatch-hygiene.md`](./orchestrator-dispatch-hygiene.md)
- [Anthropic, Orchestrate subagents at scale with dynamic workflows](https://code.claude.com/docs/en/workflows)
