---
name: after-task-kaizen
description: Use after a pull request has merged, to find the root causes behind what went wrong during the task, question how the codebase is organised, change its structure alone so the class of defect cannot return, and show the operator only the strategic ones. Triggered by "/after-task-kaizen" or "kaizen pass on PR #N".
allowed-tools: Bash(${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help)
---

# After-task kaizen

Goal: fewer bugs and faster features, because the codebase has a better shape.

## When to invoke

Every kaizen has a session of its own. In a session that did any other work, call `create_session` with this skill and its subject.

One starts after each merged pull request that changed an application, `packages/shared/` or `infra/`, a kaizen's own aside.

The shipping session first commits `operator-messages.md` on `claude/lessons-from-pr-<N>`, the branch the `kaizen-sweep-is-seeded` hook checks. Its prompt names the merged pull request and this skill, and never opens with `/`.

Stop when `gh api repos/hugoleborso/borso.fr/pulls/<N>` does not say `merged: true`.

## 1. Inventory

Write one row per friction in `docs/features/meta/lessons-from-pr-<N>/inventory.md`. Columns: #, When, Friction, Sources / evidence, Cause, Elsewhere, Decision.

Read whole: the friction log (`git diff <merge-sha>^ <merge-sha> -- docs/kaizen`), `operator-messages.md`, the spec's *Decided after the go*, the pull request, its red CI runs, the validation reports and the open pull requests.

A decision after the go is always a row, caused in the spec. A cause a log states is a hypothesis.

## 2. Causal tree

Draw one indented tree: each level answers "why?" to its parent, and rows sharing a cause meet at it. Number the roots. A defect a user saw or a red check named starts from the causal chain of [`standard.md`](../dantotsu/standard.md): replay it and measure each node.

« I did not check » is no cause, and a rule to check is tape. Ask what made the wrong line the easiest one to write.

Before any solution, hand the tree, alone in its file, to the `dantotsu-reviewer` agent. Done when it finds no deeper why and lists, per root, the ways that belief can show.

## 3. Read the structure

For each root, answer with paths:

- **Where does the rule live?** Every place that states, copies or checks it.
- **Who should own it?** The one place that makes the others unnecessary.
- **What has already been stuck on it?** The dantotsus, hooks, knowledge entries and earlier inventories of the same zone.
- **What does it look like in a year**, and what goes?

## 4. Compare the options

Never start from an idea of your own.

- Read, through `web-fetch`, how large products solve it: their engineering blogs, their published code, then the libraries. A search summary is no source.
- Build theirs, yours and leaving it as it is. Run them all on the defect and on harder cases, within the oldest browsers `browser-floor.config.ts` names.

Done when the dantotsu's *Options* table shows one that holds on every case, or names the case none holds.

## 5. Change the shape

Decide alone. Write the rule in the one place every application goes through, a theme, a type, a shared module, so the right line becomes the easiest one. When none can hold it, go down: the structure, a type, a lint, a document, a skill. A root already treated starts one level above the countermeasure that failed.

Change how the thing is made, never only how it is measured. If the application still holds the defect with every check deleted, the change is tape.

- A deep change is a feature: run it through `/route` here, up to an open pull request that fixes every application.
- A real defect gets a dantotsu, a vendor surprise a knowledge entry.
- Run the change on each way listed. A countermeasure and an eradication that follow two rules treat two causes.

**Decision** is one per row: `refactor: <name>`, `dantotsu: <slug>`, `knowledge: <slug>`, `merge into <slug>`, `fixed: <commit>` or `no-op: <reason>`. A cause left in place is never a no-op.

## 6. Ship

Write the cost row `docs/quality/feature-cost.md` asks for, and set to `accepted` each ADR the merge added. Subtract before adding:

!`${CLAUDE_PROJECT_DIR}/scripts/kaizen.sh help`

Fill [`template.md`](./template.md) into the body, and title it `docs: lessons from PR #<N>`. `kaizen-merge.yml` merges that title once clean and deploys what changed. Open a strategic one as a draft.

## 7. Show him the strategic ones only

The others ship, then archive this session with no message. A kaizen is strategic when it changes a screen, how several applications are organised, or a rule he set, can lose production data, treats a root that came back, or adds a question, a wait or a CI run. Publish that one as a private artifact, per [`page.md`](./page.md).

The last message is the link, with no question. Test each objection he makes in the code, then correct both, or show him the evidence. He archives the session.
