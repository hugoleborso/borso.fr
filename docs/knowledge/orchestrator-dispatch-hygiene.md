---
summary: 'Subagent dispatch knobs: pin the model on implementation rounds, use worktree isolation and check it took, escalate on lack of progress rather than a retry count.'
triggers:
  paths:
    - 'docs/features/*/*/runs/**'
  commands:
    - '\bgit\b.*\badd (-N|--intent-to-add)\b'
---

# Orchestrator dispatch hygiene

Hard-won mechanics for how an orchestrating session should spawn its
implementation/validation sub-agents. None of these are defects that
shipped a bug — they're the operating knobs that, set wrong, cost time
across run `2026-05-19-1937-pragma`.

## Pin implementation sub-agents to `model: 'opus'` explicitly

`Agent({ subagent_type: 'claude' })` without a `model` parameter relies
on "inherits from parent". Whether that's actually Opus, and whether the
harness silently downgrades the catch-all agent for cost, is not
something to trust by assumption — implementation is the
highest-capability stage in the pipeline. **Always pass `model: 'opus'`
on implementation dispatches.** Validation sub-agents
(`technical-validator`, `visual-validator`) can ride their agent-def
default — they check against a written spec rather than generating new
code. Audit cheaply on session resume: spot-check one sub-agent
transcript and confirm the model.

## `isolation: "worktree"` for every dispatch that can write

The `agent-runs-in-worktree` hook refuses a dispatch without it. It
refuses the read-only types (`Explore`, `Plan`, `web-fetch`,
`claude-code-guide`) *with* it. A worktree starts on main, and on PR
#515's merge day an `Explore` probe declined the brief's `git reset` as a
state change and read main's `ddc41e74d` instead of the branch (measured,
the parent session's transcript at 2026-12-17 09:20).

A subagent file can also set `isolation: worktree` in its frontmatter
(<https://code.claude.com/docs/en/sub-agents.md>, read 2026-12-17). The
page does not say what a call that omits `isolation` then does, and the
agent registry is read at session start, so the hook still asks for the
field on the call. A round dispatched *without* worktree isolation edits
the main working tree. Symptoms: the stop hook fires every turn
flagging in-flight WIP as uncommitted, and the orchestrator can't safely
commit it (the sub-agent races on its own `git add`). Worktree-isolated
rounds stay quiet and commit/push their own branch.

Caveat observed: on some dispatches the `isolation: "worktree"`
parameter appeared to be **ignored** — `git worktree list` showed no new
entry and the edits landed in main. Diagnostic: immediately after
dispatch, run `git worktree list` and confirm a new entry exists. If it
doesn't, the harness dropped the flag — fall back to dispatching one
round at a time so the WIP-in-main only trips the stop hook once.

## Escalate on lack of progress, not on a retry count

A hard "cap of 3 retries" framing causes premature "this is the last
retry before escalation" surfacing. The real failure signal is *lack of
progress*: a round that closes 6 of 10 blockers is progress and should
chain into the next round. Escalate only on a stuck loop (a round closes
0 blockers), a net-negative regression (more new FAILs than closed), or
genuine product ambiguity. Track the retry counter for visibility; don't
let a small integer auto-escalate.

## Dispatch briefs must name every half of the gate, not the loudest one

A brief that names one half of a two-part gate lets the other half drift
one round at a time, invisibly, because each round passes the check its
brief told it to run.

Measured under Biome, where the two halves were sub-commands of one
command: twelve rounds whose briefs said `biome lint` (the lint sub-rule)
each passed individually, while the formatter drift the composite
`biome check` would have caught accumulated until 105 files crossed the
threshold together and a catch-up validation found 125 diagnostics.

[ADR-2026-08-08T1538](../adr/2026-08-08T1538-eslint-with-type-aware-rules-replaces-biome.md)
replaced Biome with ESLint, and
[ADR-2026-10-27T2320](../adr/2026-10-27T2320-oxlint-and-oxfmt-replace-eslint-and-prettier.md)
replaced ESLint and Prettier with oxlint and oxfmt. The two halves are two
commands: `pnpm exec oxlint --type-aware` and `node_modules/.bin/oxfmt --check`.
That makes the trap easier to fall into, not harder — a brief naming only the
linter reads complete. **Briefs and pre-flight gate lists name both.**

`--type-aware` is not decoration: without it the type-aware rules do not run,
so a brief that drops the flag is the same failure in a third disguise.

## Verdict claims about routing/auth must name the stage

"same-origin /api: YES" is ambiguous when the property differs by stage
(prod same-origin, preview cross-origin). A verdict that asserts a
routing or auth property must name *where* it holds — otherwise a later
validator inherits the bare yes/no and flags a FAIL that's actually
by-design. See [`preview-api-cross-origin.md`](./preview-api-cross-origin.md).


## A subagent starts where the main session stands

On PR #496 a fix subagent's environment named worktree `agent-a65c2b6c17b93ab16`
(branch `claude/talos-focus-libre`) as its primary working directory, while its
brief named `agent-aca7cf59e321509cb` (branch `claude/talos-semaine-rail`).
The main session had last moved into the first one (inferred from the
`hook:no-prettier` line logged with that path). Give a brief the absolute
checkout path and have its first command check `git branch --show-current`.

## A plain `git diff` in the worktree drops the files the agent deleted

On PR #582 the patch carried back from a worktree with `git add -N .` then
`git diff` lacked the deleted files, three times. `git diff` compares with the
index, and `git rm` has already removed the file from it. `git diff HEAD --binary`
compares with the commit and holds them.

## See also

- [`../dantotsus/orchestrator-skipped-validation-between-rounds.md`](../dantotsus/orchestrator-skipped-validation-between-rounds.md)
- [`../dantotsus/orchestrator-agency-overcorrected-on-product-decisions.md`](../dantotsus/orchestrator-agency-overcorrected-on-product-decisions.md)
