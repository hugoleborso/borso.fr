---
name: after-task-kaizen
description: Use after a pull request has merged, to find the root causes behind what went wrong during the task, question how the codebase is organised with the operator, and change its structure so the class of defect cannot return. Triggered by "/after-task-kaizen" or "kaizen pass on PR #N".
allowed-tools: Bash(${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help)
---

# After-task kaizen

Goal: the codebase has a better shape than before the task, and the operator understands why. A kaizen that only adds a check, a hook or a page beside the cause is **tape**.

## When to invoke

After each merged pull request that changed an application, `packages/shared/` or `infra/`, always in a new session. A kaizen's own pull request and a dependency bump start none.

The shipping session first commits `operator-messages.md` on `claude/lessons-from-pr-<N>`, the branch the `kaizen-sweep-is-seeded` hook checks. That hook says what the file holds. The new session's prompt names the merged pull request and this skill, and never opens with `/`.

Stop when `gh api repos/hugoleborso/borso.fr/pulls/<N>` does not say `merged: true`.

## 1. Inventory

Write one row per moment of friction in `docs/features/meta/lessons-from-pr-<N>/inventory.md`, and look for no solution until the table is whole. A friction is any step that was not right first time, on his side or the agents'. The columns are #, When, Friction, Sources / evidence, Cause, Elsewhere and Decision.

Read whole: the friction log (`git diff <merge-sha>^ <merge-sha> -- docs/kaizen`), `operator-messages.md`, the spec's *Decided after the go*, the pull request's conversation and red CI runs, the validation reports, and the open pull requests.

A question or a decision after the go is always a row, and its cause is in the spec phase. A cause a log line states is a hypothesis.

## 2. Causal tree

Draw one indented tree. Each level answers "why?" to its parent, and rows that share a cause meet at it. Go past the first cause you could act on, even outside the repository. Number the roots.

## 3. Read the structure

For each root, answer from the code, with paths:

- **Where does the rule live?** Every place that states, copies or checks it: types, tables, `INVARIANTS.md`, standards, hooks, skills, tests.
- **Who should own it?** The one module, type or table that would make the others unnecessary.
- **What has already been stuck on it?** The dantotsus, hooks, knowledge entries and earlier `lessons-from-pr-*/inventory.md` rows of the same zone.
- **What does the target look like?** The shape this part should have a year from now, what it deletes, and the first step worth shipping alone.

## 4. Dig with him

The analysis is where the operator learns, so hand him no finished verdict. Open the discussion in French, in one phone screen:

1. The deepest root, as a tree of three to five lines.
2. Where the rule lives today, and in how many places.
3. The target shape, what it deletes and what it touches.
4. One open question, on the cause you are least sure of.

Answer from the code, with a small drawing when it helps, and correct the tree as he digs. End on one closed question: the deep change, its first step alone, or leave it, with your recommendation.

Rows with no structural root ship now. A row under discussion gets no patch meanwhile, and its decision reads `refactor: <name>`.

## 5. Change the shape

Take the most upstream change that removes the root, in this order: the structure of the code or the data, then a type, then a tool, then a document, then a skill. For a root already treated, start at least one level above the countermeasure that failed.

- A deep change he chose is a feature. It starts at `/route` in this session, and his answer is its go when the question named the applications it deploys.
- A real defect gets a dantotsu, and a vendor surprise extends the knowledge entry on its tool.
- Look for a library before writing a check. If you build, name the library you rejected.
- A mechanism that adds a question, a wait or a CI or preview run is his call, asked in section 4. Removing a question toward a rule CLAUDE.md already holds is a fix.
- Prove each change: planted again, the friction is caught.

**Decision** is one per row: `refactor: <name>`, `dantotsu: <slug>`, `knowledge: <slug>`, `merge into <slug>`, `fixed: <commit>` or `no-op: <reason>`. A cause left in place is never a no-op.

## 6. Ship

Write the cost row `docs/quality/feature-cost.md` asks for, and set to `accepted` each ADR the merge added. Subtract before adding:

!`${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help`

Fill [`template.md`](./template.md) into the body, and title it `docs: lessons from PR #<N>`. `kaizen-merge.yml` merges that title once clean, unless it deploys an application. That one needs his go and `/land`.

Archive this session once its pull requests are merged and he has answered section 4's closed question, or at the merge when no root is structural.
