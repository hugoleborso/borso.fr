---
name: after-task-kaizen
description: Use after a pull request has merged, to sweep what happened during the task, write one dantotsu per real defect and one knowledge entry per vendor surprise and open a `kaizen` pull request. Triggered by "/after-task-kaizen" or "kaizen pass on PR #N".
allowed-tools: Bash(${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help)
---

# After-task kaizen sweep

Goal: every friction of the merged task has a row and a decision, each real defect is eradicated in code, and one `kaizen` pull request ships it.

## When to invoke

Run a sweep only when the task left something to learn: a friction log line, an operator message that corrected the session, a red CI run, or a FAIL or UNVERIFIABLE row in a validation report. With none, the merge reply says "No kaizen" with that evidence.

Where it runs depends on the shipping session's `get_session` `context_usage.used_tokens` after the merge, written in the inventory's header. Under 250,000 it runs the sweep itself, in the reply that reports the merge. From 250,000 it starts the sweep in a new session, in that reply, unasked, on a branch the `kaizen-sweep-is-seeded` hook checks. The operator's word wins.

The sweep first reads `gh api repos/hugoleborso/borso.fr/pulls/<N>`, and stops when `merged` is not `true`.

## 1. Build the inventory before any solution

Naming three lessons is the failure this skill prevents. Write one row per moment of friction in `docs/features/meta/lessons-from-pr-<N>/inventory.md`, and classify nothing until the table is whole. Under ten rows on a non-trivial task, you are skimming.

Its columns are #, When, Friction, Sources / evidence, Cause, Elsewhere and Decision.

Read each source whole:

- The friction log, which is what `git diff <merge-sha>^ <merge-sha> -- docs/kaizen` adds. Every line is a row, and an empty log is a row too.
- Every operator message of the shipping session, which `scripts/kaizen/operator-messages.ts` prints there, or here given its id, once more before you ship. A hosted hand-off commits them as `operator-messages.md` on `claude/lessons-from-pr-<N>`, the branch to use. Each is a request the first brief could have carried, a correction, a question the session should have asked, or direction.
- The shipping session's own turns when the sweep runs there, hook refusals included. One that read only its log lines missed 17 rows of 29.
- The inventory of each open `kaizen` pull request. A row one already eradicates is `merge into PR #<n>`.
- The pull request's conversation, commits, red CI runs, validation reports and tooling surprises.

**Start from the bare observation.** A line is what its writer saw and where. The writer already held a guess about the cause, so go to the place, look again, and ask why from there. A cause a line states is a hypothesis. Several writers at one wall call for a change to what they all read.

**Cause** names what makes the friction possible at all, such as a step done by hand or two places that hold one rule. The decision removes it. A message or a script that works around it leaves the cause and adds a thing to maintain.

**Elsewhere** names the other place this friction is a symptom of, or `none` with why. A validator's miss may reveal a spec that never named the case. The decision then targets that place.

**Decision** is one per row: `dantotsu: <slug>`, `knowledge: <slug>`, `merge into <slug>`, `fixed: <commit>` or `no-op: <reason>`. A reason that names a change is a fix, so make it here. "A rule allows it", "the hook worked" and "the session got it another way" are never no-ops, because each leaves the cause in place. Before any no-op, grep the earlier `lessons-from-pr-*/inventory.md`. A friction an earlier sweep saw is a defect of its decision.

## 2. Classify, then write the entries

Three rows of "assumed X without asking" are one change to what all three read.

- A real defect or a design pivot gets a dantotsu whose eradication ships as code in this pull request, never as a follow-up.
- Look for a library before writing a check. Name the role of the code hosting the bug, and look in `node_modules/.modules.yaml`, then on npm. If you build, name the library you rejected.
- A mechanism that adds a question, a wait or a CI or preview run is his call. Ask one closed question and build only his pick, never a task per pull request. Removing a question toward a rule CLAUDE.md already holds is a fix.
- A vendor surprise extends the knowledge entry on the same tool.
- Write the cost row `docs/quality/feature-cost.md` asks for, and set to `accepted` each ADR the merge added.

## 3. Ship it

Subtract before adding. The sweep's tool says why and how:

!`${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help`

Fill [`template.md`](./template.md) into the body, title it `docs: lessons from PR #<N>`, and add the `kaizen` label with `gh api repos/hugoleborso/borso.fr/issues/<PR>/labels -f 'labels[]=kaizen'`. `kaizen-merge.yml` merges it, so label only one that leaves him no decision.
