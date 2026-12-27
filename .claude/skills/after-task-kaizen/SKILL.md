---
name: after-task-kaizen
description: Use after a pull request has merged, to find the root causes behind what went wrong during the task, question how the codebase is organised, change its structure alone so the class of defect cannot return, and show the operator only the strategic ones. Triggered by "/after-task-kaizen" or "kaizen pass on PR #N".
allowed-tools: Bash(${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help)
---

# After-task kaizen

Goal: the codebase has a better shape than before the task, and the operator understands why. A kaizen that only adds a check, a hook or a page beside the cause is **tape**.

## When to invoke

After each merged pull request that changed an application, `packages/shared/` or `infra/`, always in a new session. A kaizen's own pull request and a dependency bump start none.

The shipping session first commits `operator-messages.md` on `claude/lessons-from-pr-<N>`, the branch the `kaizen-sweep-is-seeded` hook checks. That hook says what the file holds. Its prompt names the merged pull request and this skill, and never opens with `/`.

Stop when `gh api repos/hugoleborso/borso.fr/pulls/<N>` does not say `merged: true`.

## 1. Inventory

Write one row per moment of friction in `docs/features/meta/lessons-from-pr-<N>/inventory.md`, and look for no solution until the table is whole. A friction is any step not right first time, his or the agents'. The columns are #, When, Friction, Sources / evidence, Cause, Elsewhere and Decision.

Read whole: the friction log (`git diff <merge-sha>^ <merge-sha> -- docs/kaizen`), `operator-messages.md`, the spec's *Decided after the go*, the pull request's conversation and red CI runs, the validation reports, and the open pull requests.

A question or a decision after the go is always a row, and its cause is in the spec phase. A cause a log line states is a hypothesis.

## 2. Causal tree

Draw one indented tree. Each level answers "why?" to its parent, and rows that share a cause meet at it. Go past the first cause you could act on. Number the roots.

## 3. Read the structure

For each root, answer from the code, with paths:

- **Where does the rule live?** Every place that states, copies or checks it: types, tables, `INVARIANTS.md`, standards, hooks, skills, tests.
- **Who should own it?** The one module, type or table that would make the others unnecessary.
- **What has already been stuck on it?** The dantotsus, hooks, knowledge entries and earlier `lessons-from-pr-*/inventory.md` rows of the same zone.
- **What does the target look like?** The shape this part should have in a year, what it deletes, and the first step worth shipping alone.

## 4. Change the shape

Decide alone. Take the most upstream change that removes the root, in this order: the structure of the code or the data, then a type, then a tool, then a document, then a skill. For a root already treated, start at least one level above the countermeasure that failed.

- A deep change is a feature: run it through `/route` in this session, up to an open pull request. When it is too large for one, build its first step and put the rest on the page.
- A real defect gets a dantotsu, and a vendor surprise extends the knowledge entry on its tool.
- Look for a library before writing a check. If you build, name the library you rejected.
- A mechanism that adds a question, a wait or a CI or preview run is strategic.
- Prove each change: planted again, the friction is caught.

**Decision** is one per row: `refactor: <name>`, `dantotsu: <slug>`, `knowledge: <slug>`, `merge into <slug>`, `fixed: <commit>` or `no-op: <reason>`. A cause left in place is never a no-op.

## 5. Ship

Write the cost row `docs/quality/feature-cost.md` asks for, and set to `accepted` each ADR the merge added. Subtract before adding:

!`${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help`

Fill [`template.md`](./template.md) into the body, and title it `docs: lessons from PR #<N>`. `kaizen-merge.yml` merges that title once clean, unless it deploys an application. One that deploys waits for his go, then `/check-feature-success`.

## 6. Show him the strategic ones only

Most kaizens end in silence: ship, then archive this session with no message. A kaizen is strategic when it changes how several applications are organised, changes a rule he set or how he works, or treats a root that came back after a countermeasure. He accepts that one, so publish one private artifact, in plain French:

1. The causal diagram, drawn from section 2's tree. Mark each cause as proven, with its evidence, or as a hypothesis.
2. Where the rule lived, and in how many places.
3. The shape before and after, what was deleted, and what is already done.
4. What waits for his go, with what he would see change and your recommendation, or « Rien ».

The last message is the link, with no question. He challenges by commenting. Test his objection in the code, then correct the diagram and the change, or show him the evidence. Leave the session open: he archives it.
