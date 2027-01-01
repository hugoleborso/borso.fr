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
how it is built.

## Launch

```text
> /feature-pipeline docs/features/<app>/<slug>/spec/spec.md
```

The command runs the saved workflow with the spec path. Nothing is generated.

## Before you run

- The spec is ratified, every perspective checkbox is ticked, its needs are
  proven, its success query has its baseline and its *Go* is dated.
- The ADRs the go ratified are written, committed under `docs/adr/` and named in the spec.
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
  only the UNVERIFIABLE rows of each validator's last run, and a line when
  nobody reviewed the last fix. A fix round has closed every finding and
  question before it opens.
- `spec-not-ready`. The start agent found the spec phase unfinished.
- `needs-decision`. An agent returned a question, with the two lines that
  disagree. The main session decides it.
- `needs-adr`. An implementer met a structural decision with no ADR, never a library, which it picks alone. Its trigger is in `state.json` as `pendingAdr`.
- `spec-thin-on-tech-surface`. `/technical-conception` could not plan from
  the spec.
- `needs-main-session`. Blocking findings remain after the second run of a
  validator, a validator showed two lines that disagree in the spec or the plan,
  a push was refused, or an agent returned nothing.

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

## Which hooks read a workflow's agents

The agents with no `isolation`, such as `start` and `integrate`, run in the
shared checkout, so `agent-runs-in-worktree` does not refuse an `agent()` call
of a workflow. The hooks on Bash do read those agents: `no-broad-kill` refused
a command of `implementation-05` in the run recorded under
`docs/features/mois-des-darons/custom-boards/runs/`. So a rule on how an agent
is dispatched belongs in the script itself, because no hook reads the dispatch.

## See also

- [ADR-2026-06-05T2337](../adr/2026-06-05T2337-dynamic-workflows-for-orchestration.md)
- [`docs/knowledge/orchestrator-dispatch-hygiene.md`](./orchestrator-dispatch-hygiene.md)
- [Anthropic, Orchestrate subagents at scale with dynamic workflows](https://code.claude.com/docs/en/workflows)
